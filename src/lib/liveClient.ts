import { HostVoice } from '../types';
import { pcmFloat32ToBase64 } from './audio';

export interface LiveTranscript {
  id: string;
  role: 'user' | 'host';
  text: string;
  timestamp: Date;
}

export class LiveVoiceClient {
  private ws: WebSocket | null = null;
  private inputAudioCtx: AudioContext | null = null;
  private outputAudioCtx: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private scriptProcessor: ScriptProcessorNode | null = null;
  private nextStartTime: number = 0;
  private isConnected: boolean = false;
  private isTalking: boolean = false;
  private activeSources: AudioBufferSourceNode[] = [];

  public onStatusChange?: (status: 'disconnected' | 'connecting' | 'connected' | 'error') => void;
  public onTranscript?: (transcript: LiveTranscript) => void;
  public onHostSpeakingChange?: (speaking: boolean) => void;
  public onError?: (err: string) => void;

  public async connect(voice: HostVoice, systemInstruction: string) {
    try {
      this.onStatusChange?.('connecting');
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/live`;

      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = () => {
        // Send initial setup payload
        this.ws?.send(
          JSON.stringify({
            type: 'setup',
            voice,
            systemInstruction,
          })
        );
      };

      this.ws.onmessage = async (event) => {
        try {
          const data = JSON.parse(event.data);

          if (data.type === 'ready') {
            this.isConnected = true;
            this.onStatusChange?.('connected');
            await this.startMicrophone();
          } else if (data.type === 'audio' && data.audio) {
            this.playAudioChunk(data.audio);
          } else if (data.type === 'transcript') {
            this.onTranscript?.({
              id: `tr_${Date.now()}_${Math.random()}`,
              role: data.role || 'host',
              text: data.text,
              timestamp: new Date(),
            });
          } else if (data.type === 'interrupted') {
            this.stopPlayback();
          } else if (data.type === 'error') {
            this.onError?.(data.error || 'Live API error');
          }
        } catch (e) {
          console.warn('Error parsing live WS message:', e);
        }
      };

      this.ws.onerror = (e) => {
        console.error('Live WS error:', e);
        this.onStatusChange?.('error');
        this.onError?.('Failed to connect to Live Voice session');
      };

      this.ws.onclose = () => {
        this.isConnected = false;
        this.onStatusChange?.('disconnected');
        this.cleanup();
      };
    } catch (err: any) {
      this.onStatusChange?.('error');
      this.onError?.(err?.message || 'Failed to start Live Voice');
    }
  }

  private async startMicrophone() {
    try {
      // 16kHz context for input mic
      const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
      this.inputAudioCtx = new AudioCtxClass({ sampleRate: 16000 });
      if (this.inputAudioCtx.state === 'suspended') {
        await this.inputAudioCtx.resume();
      }

      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      const source = this.inputAudioCtx.createMediaStreamSource(this.mediaStream);
      this.scriptProcessor = this.inputAudioCtx.createScriptProcessor(4096, 1, 1);

      this.scriptProcessor.onaudioprocess = (e) => {
        if (!this.isConnected || this.ws?.readyState !== WebSocket.OPEN) return;
        const channelData = e.inputBuffer.getChannelData(0);
        const base64Audio = pcmFloat32ToBase64(channelData);
        this.ws?.send(
          JSON.stringify({
            type: 'audio',
            audio: base64Audio,
          })
        );
      };

      source.connect(this.scriptProcessor);
      this.scriptProcessor.connect(this.inputAudioCtx.destination);
    } catch (err: any) {
      console.error('Error accessing microphone:', err);
      this.onError?.('Microphone access denied or unavailable: ' + (err.message || ''));
    }
  }

  private playAudioChunk(pcmBase64: string) {
    try {
      if (!this.outputAudioCtx) {
        const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
        this.outputAudioCtx = new AudioCtxClass({ sampleRate: 24000 });
      }
      if (this.outputAudioCtx.state === 'suspended') {
        this.outputAudioCtx.resume();
      }

      // Convert Base64 PCM (16-bit signed integer little endian, 24000Hz) to Float32 AudioBuffer
      const binaryString = atob(pcmBase64);
      const len = binaryString.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }

      const int16Array = new Int16Array(bytes.buffer);
      const float32Array = new Float32Array(int16Array.length);
      for (let i = 0; i < int16Array.length; i++) {
        float32Array[i] = int16Array[i] / 32768.0;
      }

      const buffer = this.outputAudioCtx.createBuffer(1, float32Array.length, 24000);
      buffer.copyToChannel(float32Array, 0);

      const source = this.outputAudioCtx.createBufferSource();
      source.buffer = buffer;
      source.connect(this.outputAudioCtx.destination);

      const now = this.outputAudioCtx.currentTime;
      if (this.nextStartTime < now) {
        this.nextStartTime = now + 0.05; // tiny buffer
      }

      source.start(this.nextStartTime);
      this.nextStartTime += buffer.duration;

      this.activeSources.push(source);
      this.isTalking = true;
      this.onHostSpeakingChange?.(true);

      source.onended = () => {
        const idx = this.activeSources.indexOf(source);
        if (idx > -1) this.activeSources.splice(idx, 1);
        if (this.activeSources.length === 0) {
          this.isTalking = false;
          this.onHostSpeakingChange?.(false);
        }
      };
    } catch (e) {
      console.warn('Error playing Live audio chunk:', e);
    }
  }

  public sendTextMessage(text: string) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'text', text }));
    }
  }

  public stopPlayback() {
    this.activeSources.forEach((src) => {
      try {
        src.stop();
      } catch {}
    });
    this.activeSources = [];
    if (this.outputAudioCtx) {
      this.nextStartTime = this.outputAudioCtx.currentTime;
    }
    this.isTalking = false;
    this.onHostSpeakingChange?.(false);
  }

  public disconnect() {
    this.cleanup();
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.isConnected = false;
    this.onStatusChange?.('disconnected');
  }

  private cleanup() {
    this.stopPlayback();
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((track) => track.stop());
      this.mediaStream = null;
    }
    if (this.scriptProcessor) {
      this.scriptProcessor.disconnect();
      this.scriptProcessor = null;
    }
    if (this.inputAudioCtx) {
      this.inputAudioCtx.close();
      this.inputAudioCtx = null;
    }
    if (this.outputAudioCtx) {
      this.outputAudioCtx.close();
      this.outputAudioCtx = null;
    }
  }
}
