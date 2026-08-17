import express from 'express';
import http from 'http';
import path from 'path';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, Modality, Type } from '@google/genai';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';

dotenv.config();

// Helper to convert 16-bit 24kHz raw PCM to WAV format with header
function pcmToWav(pcmBase64: string, sampleRate = 24000, numChannels = 1, bitsPerSample = 16): string {
  const pcmBuffer = Buffer.from(pcmBase64, 'base64');
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = pcmBuffer.length;
  const header = Buffer.alloc(44);

  // RIFF identifier
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8);

  // fmt chunk
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // Subchunk1Size (16 for PCM)
  header.writeUInt16LE(1, 20); // AudioFormat (1 = PCM)
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);

  // data chunk
  header.write('data', 36);
  header.writeUInt32LE(dataSize, 40);

  const wavBuffer = Buffer.concat([header, pcmBuffer]);
  return wavBuffer.toString('base64');
}

// Initialize Gemini Client
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '10mb' }));

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/live' });

  // ----------------------------------------------------
  // WebSocket Handler for Real-Time Live API Voice
  // ----------------------------------------------------
  wss.on('connection', async (clientWs: WebSocket) => {
    let session: any = null;

    clientWs.on('message', async (data: Buffer) => {
      try {
        const msg = JSON.parse(data.toString());

        // Setup session message
        if (msg.type === 'setup') {
          const hostVoice = msg.voice || 'Charon';
          const systemInstruction = msg.systemInstruction || 
            'You are an entertaining, dynamic AI trivia game show host. Speak conversationally in real-time, react to the player, deliver banter, and answer any questions with charm.';

          try {
            session = await ai.live.connect({
              model: 'gemini-3.1-flash-live-preview',
              config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: { voiceName: hostVoice },
                  },
                },
                systemInstruction,
                outputAudioTranscription: {},
                inputAudioTranscription: {},
              },
              callbacks: {
                onmessage: (serverMsg: any) => {
                  // Audio data
                  const audioPart = serverMsg.serverContent?.modelTurn?.parts?.find(
                    (p: any) => p.inlineData && p.inlineData.data
                  );
                  if (audioPart) {
                    clientWs.send(
                      JSON.stringify({
                        type: 'audio',
                        audio: audioPart.inlineData.data,
                      })
                    );
                  }

                  // Output transcription
                  const textPart = serverMsg.serverContent?.modelTurn?.parts?.find((p: any) => p.text);
                  if (textPart) {
                    clientWs.send(
                      JSON.stringify({
                        type: 'transcript',
                        text: textPart.text,
                        role: 'host',
                      })
                    );
                  }

                  if (serverMsg.serverContent?.outputAudioTranscription?.text) {
                    clientWs.send(
                      JSON.stringify({
                        type: 'transcript',
                        text: serverMsg.serverContent.outputAudioTranscription.text,
                        role: 'host',
                      })
                    );
                  }

                  if (serverMsg.serverContent?.inputAudioTranscription?.text) {
                    clientWs.send(
                      JSON.stringify({
                        type: 'transcript',
                        text: serverMsg.serverContent.inputAudioTranscription.text,
                        role: 'user',
                      })
                    );
                  }

                  // Interruption
                  if (serverMsg.serverContent?.interrupted) {
                    clientWs.send(JSON.stringify({ type: 'interrupted' }));
                  }
                },
                onclose: () => {
                  if (clientWs.readyState === WebSocket.OPEN) {
                    clientWs.send(JSON.stringify({ type: 'session_closed' }));
                  }
                },
                onerror: (err: any) => {
                  console.error('Live API Session error:', err);
                  if (clientWs.readyState === WebSocket.OPEN) {
                    clientWs.send(
                      JSON.stringify({
                        type: 'error',
                        error: err?.message || 'Live session error',
                      })
                    );
                  }
                },
              },
            });

            clientWs.send(JSON.stringify({ type: 'ready' }));
          } catch (err: any) {
            console.error('Failed to initialize Live API session:', err);
            clientWs.send(
              JSON.stringify({
                type: 'error',
                error: err?.message || 'Failed to start Live API session',
              })
            );
          }
          return;
        }

        // Realtime audio streaming from microphone
        if (msg.type === 'audio' && session && msg.audio) {
          session.sendRealtimeInput({
            audio: {
              data: msg.audio,
              mimeType: 'audio/pcm;rate=16000',
            },
          });
        }

        // Text input sent to live session
        if (msg.type === 'text' && session && msg.text) {
          session.sendRealtimeInput({
            text: msg.text,
          });
        }
      } catch (err) {
        console.error('Error handling WebSocket message:', err);
      }
    });

    clientWs.on('close', () => {
      if (session) {
        try {
          session.close();
        } catch {
          // ignore cleanup errors
        }
      }
    });
  });

  // ----------------------------------------------------
  // Health Check
  // ----------------------------------------------------
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', time: new Date().toISOString() });
  });

  // ----------------------------------------------------
  // POST /api/trivia/generate - Generate Grounded Trivia Questions
  // ----------------------------------------------------
  app.post('/api/trivia/generate', async (req, res) => {
    try {
      const {
        category,
        customTopic,
        count = 5,
        difficulty = 'medium',
        useSearchGrounding = true,
        hostName,
        hostStyle,
      } = req.body;

      const topicDescription = customTopic
        ? `Custom Niche Topic: "${customTopic}"`
        : `Category: "${category}"`;

      const prompt = `Generate exactly ${count} engaging, factually verified, creative multiple-choice trivia questions for a game show hosted by "${hostName || 'The AI Host'}" (${hostStyle || 'witty & energetic'}).
Topic: ${topicDescription}
Difficulty: ${difficulty} (mix of fun accessible and clever questions)

Requirements:
- Each question MUST have exactly 4 distinct options.
- The correct answer index (0 to 3) MUST match the options array.
- Include a concise 1-2 sentence fascinating explanation / fun fact for after the contestant answers.
- Questions should feel authentic, fresh, and accurate.
${useSearchGrounding ? '- Use search grounding where relevant to verify the latest facts and real details.' : ''}

Respond with valid JSON matching this schema:
{
  "questions": [
    {
      "id": "q1",
      "question": "Question text here?",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctAnswerIndex": 0,
      "explanation": "Clear factual explanation why this option is correct.",
      "funFact": "Extra fascinating tidbit.",
      "category": "${category || 'General'}",
      "difficulty": "${difficulty}"
    }
  ]
}`;

      // Use gemini-3.5-flash with search grounding if requested
      const config: any = {
        responseMimeType: 'application/json',
      };

      if (useSearchGrounding) {
        config.tools = [{ googleSearch: {} }];
      }

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: prompt,
        config,
      });

      let jsonText = response.text || '{}';
      // Clean possible code fence tags if present
      if (jsonText.startsWith('```json')) {
        jsonText = jsonText.replace(/^```json\n?/, '').replace(/\n?```$/, '');
      } else if (jsonText.startsWith('```')) {
        jsonText = jsonText.replace(/^```\n?/, '').replace(/\n?```$/, '');
      }

      let parsed: any;
      try {
        parsed = JSON.parse(jsonText);
      } catch {
        // Fallback simple parsing
        const match = jsonText.match(/\{[\s\S]*\}/);
        if (match) {
          parsed = JSON.parse(match[0]);
        } else {
          throw new Error('Failed to parse generated trivia JSON');
        }
      }

      // Extract Grounding Sources if available
      const groundingChunks =
        response.candidates?.[0]?.groundingMetadata?.groundingChunks;
      const groundingSources: { title: string; uri: string }[] = [];

      if (groundingChunks && Array.isArray(groundingChunks)) {
        for (const chunk of groundingChunks) {
          if (chunk.web && chunk.web.uri) {
            groundingSources.push({
              title: chunk.web.title || new URL(chunk.web.uri).hostname,
              uri: chunk.web.uri,
            });
          }
        }
      }

      // Attach grounding sources to questions
      const questions = (parsed.questions || parsed).map(
        (q: any, idx: number) => ({
          ...q,
          id: q.id || `q_${Date.now()}_${idx}`,
          groundingSources: groundingSources.slice(0, 4),
        })
      );

      res.json({ questions, groundingSources });
    } catch (err: any) {
      console.error('Error generating trivia:', err);
      res.status(500).json({
        error: err?.message || 'Failed to generate trivia questions',
      });
    }
  });

  // ----------------------------------------------------
  // POST /api/host/tts - Text-To-Speech with gemini-3.1-flash-tts-preview
  // ----------------------------------------------------
  app.post('/api/host/tts', async (req, res) => {
    try {
      const { text, voice = 'Charon', stylePrompt } = req.body;

      if (!text || typeof text !== 'string') {
        return res.status(400).json({ error: 'Text prompt is required' });
      }

      // Prepare text prompt for TTS model
      const spokenContent = stylePrompt
        ? `${stylePrompt}: ${text}`
        : text;

      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-tts-preview',
        contents: [{ parts: [{ text: spokenContent }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: voice },
            },
          },
        },
      });

      const pcmBase64 =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

      if (!pcmBase64) {
        return res.status(502).json({ error: 'No audio data returned from TTS model' });
      }

      // Convert raw 24kHz PCM to valid WAV for seamless client playback
      const wavBase64 = pcmToWav(pcmBase64, 24000, 1, 16);

      res.json({
        audioWav: wavBase64,
        audioPcm: pcmBase64,
        mimeType: 'audio/wav',
      });
    } catch (err: any) {
      console.error('Error in TTS generation:', err);
      res.status(500).json({
        error: err?.message || 'Failed to generate host speech',
      });
    }
  });

  // ----------------------------------------------------
  // POST /api/host/commentary - Generate dynamic in-character host commentary + optional TTS
  // ----------------------------------------------------
  app.post('/api/host/commentary', async (req, res) => {
    try {
      const {
        hostSystemPrompt,
        hostVoice = 'Charon',
        hostName,
        question,
        userAnswer,
        correctAnswer,
        isCorrect,
        streak,
        score,
        withAudio = true,
      } = req.body;

      const prompt = `You are ${hostName || 'the AI Host'}. 
${hostSystemPrompt || 'You are an entertaining game show host.'}

The contestant just answered a trivia question:
Question: "${question}"
User's Answer: "${userAnswer}"
Correct Answer: "${correctAnswer}"
Result: ${isCorrect ? 'CORRECT!' : 'WRONG!'}
Current Streak: ${streak}
Total Score: ${score}

Give a quick, punchy, hilarious 1 to 2 sentence live reaction in your unique character voice to the contestant right now. Be direct and dramatic! Do not include meta tags or emojis in the speech text.`;

      const textResponse = await ai.models.generateContent({
        model: 'gemini-3.7-flash',
        contents: prompt,
      });

      const commentary = (textResponse.text || '').trim();

      let wavBase64: string | null = null;
      if (withAudio && commentary) {
        try {
          const ttsResponse = await ai.models.generateContent({
            model: 'gemini-3.1-flash-tts-preview',
            contents: [{ parts: [{ text: commentary }] }],
            config: {
              responseModalities: [Modality.AUDIO],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: hostVoice },
                },
              },
            },
          });

          const pcm =
            ttsResponse.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
          if (pcm) {
            wavBase64 = pcmToWav(pcm, 24000, 1, 16);
          }
        } catch (ttsErr) {
          console.warn('TTS commentary audio failed, returning text only:', ttsErr);
        }
      }

      res.json({
        commentary,
        audioWav: wavBase64,
      });
    } catch (err: any) {
      console.error('Error generating commentary:', err);
      res.status(500).json({
        error: err?.message || 'Failed to generate commentary',
      });
    }
  });

  // ----------------------------------------------------
  // POST /api/host/hint - In-character lifeline hint using Gemini
  // ----------------------------------------------------
  app.post('/api/host/hint', async (req, res) => {
    try {
      const {
        hostSystemPrompt,
        hostName,
        hostVoice = 'Charon',
        question,
        options,
        correctAnswer,
        withAudio = true,
      } = req.body;

      const prompt = `You are ${hostName || 'the AI Host'}. 
${hostSystemPrompt || 'You are an entertaining game show host.'}

The contestant used a LIFELINE: "Ask the Host for a Clue".
Question: "${question}"
Options: ${JSON.stringify(options)}
Correct Answer: "${correctAnswer}"

Give a clever, subtle, in-character clue or hint (1-2 sentences) that steers them toward the right answer without giving away the exact option word-for-word.`;

      const textResponse = await ai.models.generateContent({
        model: 'gemini-3.7-flash',
        contents: prompt,
      });

      const hintText = (textResponse.text || '').trim();

      let wavBase64: string | null = null;
      if (withAudio && hintText) {
        try {
          const ttsResponse = await ai.models.generateContent({
            model: 'gemini-3.1-flash-tts-preview',
            contents: [{ parts: [{ text: hintText }] }],
            config: {
              responseModalities: [Modality.AUDIO],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: hostVoice },
                },
              },
            },
          });

          const pcm =
            ttsResponse.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
          if (pcm) {
            wavBase64 = pcmToWav(pcm, 24000, 1, 16);
          }
        } catch (ttsErr) {
          console.warn('TTS hint audio failed:', ttsErr);
        }
      }

      res.json({
        hint: hintText,
        audioWav: wavBase64,
      });
    } catch (err: any) {
      console.error('Error generating hint:', err);
      res.status(500).json({
        error: err?.message || 'Failed to generate hint',
      });
    }
  });

  // ----------------------------------------------------
  // Vite Middleware / Static Serving
  // ----------------------------------------------------
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Trivia Game Show server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
});
