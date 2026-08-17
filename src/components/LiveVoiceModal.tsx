import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { HostPersona } from '../types';
import { LiveVoiceClient, LiveTranscript } from '../lib/liveClient';
import { HostAvatar } from './HostAvatar';
import {
  Mic,
  MicOff,
  PhoneOff,
  Volume2,
  Sparkles,
  Send,
  Radio,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { soundEngine } from '../lib/audio';

interface LiveVoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  host: HostPersona;
  currentQuestionText?: string;
}

export const LiveVoiceModal: React.FC<LiveVoiceModalProps> = ({
  isOpen,
  onClose,
  host,
  currentQuestionText,
}) => {
  const [client, setClient] = useState<LiveVoiceClient | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<
    'disconnected' | 'connecting' | 'connected' | 'error'
  >('disconnected');
  const [transcripts, setTranscripts] = useState<LiveTranscript[]>([]);
  const [isHostSpeaking, setIsHostSpeaking] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [textInput, setTextInput] = useState('');
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      if (client) {
        client.disconnect();
        setClient(null);
      }
      setConnectionStatus('disconnected');
      return;
    }

    const liveClient = new LiveVoiceClient();
    setClient(liveClient);

    liveClient.onStatusChange = (status) => {
      setConnectionStatus(status);
    };

    liveClient.onTranscript = (transcript) => {
      setTranscripts((prev) => [...prev, transcript]);
    };

    liveClient.onHostSpeakingChange = (speaking) => {
      setIsHostSpeaking(speaking);
    };

    liveClient.onError = (err) => {
      setErrorMessage(err);
    };

    // System instruction for live voice host
    const liveSystemPrompt = `You are ${host.name}, the live AI host of this trivia show!
${host.systemPrompt}

Current Trivia Context:
${currentQuestionText ? `The active question on screen is: "${currentQuestionText}"` : 'The player is hanging out in the host green room.'}

Guidelines:
- Keep spoken responses short, natural, conversational, and energetic (1 to 3 sentences max).
- React dynamically to the player's voice.
- Give clever banter, hints, or jokes in character if they ask.`;

    liveClient.connect(host.voice, liveSystemPrompt);

    return () => {
      liveClient.disconnect();
    };
  }, [isOpen, host]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcripts]);

  const handleSendTextMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim() || !client) return;

    client.sendTextMessage(textInput.trim());
    setTranscripts((prev) => [
      ...prev,
      {
        id: `usr_${Date.now()}`,
        role: 'user',
        text: textInput.trim(),
        timestamp: new Date(),
      },
    ]);
    setTextInput('');
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="relative w-full max-w-lg bg-zinc-900 border border-zinc-700/80 rounded-2xl p-5 shadow-2xl flex flex-col h-[85vh] max-h-[640px]"
        id="live-voice-modal"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
          <div className="flex items-center gap-3">
            <div className="relative">
              <HostAvatar
                host={host}
                isSpeaking={isHostSpeaking}
                size="sm"
                showBadge={false}
              />
              <span
                className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full ring-2 ring-zinc-900 ${
                  connectionStatus === 'connected'
                    ? 'bg-emerald-400 animate-pulse'
                    : connectionStatus === 'connecting'
                    ? 'bg-amber-400 animate-ping'
                    : 'bg-red-400'
                }`}
              />
            </div>
            <div>
              <h3 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
                <span>{host.name}</span>
                <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-red-950/80 text-red-400 border border-red-800/50 flex items-center gap-1">
                  <Radio className="w-2.5 h-2.5 animate-pulse text-red-400" />
                  LIVE Voice API
                </span>
              </h3>
              <p className="text-xs text-zinc-400">
                {connectionStatus === 'connecting'
                  ? 'Connecting to Gemini Live Voice...'
                  : connectionStatus === 'connected'
                  ? 'Live 2-Way Audio (Speak into your mic)'
                  : 'Disconnected'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            id="btn-close-live-voice"
            className="flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-lg bg-red-900/50 hover:bg-red-900/80 text-red-200 border border-red-700/60 transition"
          >
            <PhoneOff className="w-3.5 h-3.5" />
            <span>End Call</span>
          </button>
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div className="mt-2 p-2 bg-red-950/60 border border-red-800 rounded-lg text-xs text-red-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Active Stage & Host Visualizer */}
        <div className="py-4 flex flex-col items-center justify-center bg-zinc-950/70 border border-zinc-800/80 rounded-xl my-3 relative overflow-hidden">
          <div className="relative z-10 flex flex-col items-center">
            <HostAvatar
              host={host}
              isSpeaking={isHostSpeaking}
              size="lg"
              emotion={isHostSpeaking ? 'happy' : 'neutral'}
            />

            <div className="mt-3 flex items-center gap-2">
              <span className="text-xs font-semibold text-zinc-300">
                {isHostSpeaking ? `${host.name} is speaking...` : 'Listening for your voice...'}
              </span>
            </div>

            {/* Audio Waveform visualization */}
            <div className="flex items-center gap-1 mt-2">
              {[30, 60, 90, 45, 80, 100, 70, 40, 85, 55, 30].map((h, i) => (
                <motion.div
                  key={i}
                  animate={
                    isHostSpeaking
                      ? { height: ['4px', `${h * 0.3}px`, '4px'] }
                      : { height: ['4px', '8px', '4px'] }
                  }
                  transition={{
                    repeat: Infinity,
                    duration: 0.3 + (i % 4) * 0.08,
                    delay: i * 0.03,
                  }}
                  className={`w-1 rounded-full ${
                    isHostSpeaking
                      ? 'bg-cyan-400'
                      : connectionStatus === 'connected'
                      ? 'bg-emerald-400/60'
                      : 'bg-zinc-700'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Live Conversation Transcript Feed */}
        <div className="flex-1 overflow-y-auto space-y-2.5 p-3 bg-zinc-950/40 rounded-xl border border-zinc-800/60 text-xs text-left">
          {transcripts.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-zinc-500 text-center p-4">
              <Mic className="w-8 h-8 text-zinc-600 mb-2 animate-pulse" />
              <p className="font-medium text-zinc-400">Say anything to {host.name}!</p>
              <p className="text-[11px] text-zinc-500 mt-1 max-w-xs">
                Ask for trivia tips, argue your score, or hear a hilarious in-character monologue.
              </p>
            </div>
          ) : (
            transcripts.map((t) => (
              <div
                key={t.id}
                className={`flex gap-2 ${
                  t.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                <div
                  className={`max-w-[85%] p-2.5 rounded-xl ${
                    t.role === 'user'
                      ? 'bg-cyan-950/90 border border-cyan-700/50 text-cyan-100 rounded-tr-none'
                      : 'bg-zinc-800/90 border border-zinc-700/60 text-zinc-200 rounded-tl-none'
                  }`}
                >
                  <div className="text-[10px] font-bold uppercase tracking-wider mb-0.5 opacity-75">
                    {t.role === 'user' ? 'You' : host.name}
                  </div>
                  <p className="leading-relaxed">{t.text}</p>
                </div>
              </div>
            ))
          )}
          <div ref={transcriptEndRef} />
        </div>

        {/* Text input fallback for quiet environments */}
        <form
          onSubmit={handleSendTextMessage}
          className="mt-3 pt-2 flex items-center gap-2 border-t border-zinc-800"
        >
          <input
            type="text"
            id="input-live-text-fallback"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder={`Type a message to ${host.name}...`}
            disabled={connectionStatus !== 'connected'}
            className="flex-1 bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-cyan-400 disabled:opacity-50"
          />
          <button
            type="submit"
            id="btn-send-live-text"
            disabled={!textInput.trim() || connectionStatus !== 'connected'}
            className="p-2 bg-cyan-400 hover:bg-cyan-300 text-zinc-950 rounded-xl disabled:opacity-50 transition font-bold"
            title="Send Text to Host"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </motion.div>
    </div>
  );
};
