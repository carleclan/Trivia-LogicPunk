import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { HostPersona } from '../types';
import { Volume2, VolumeX, RotateCcw, Loader2, Sparkles } from 'lucide-react';
import { soundEngine } from '../lib/audio';

interface HostDialogueProps {
  host: HostPersona;
  message: string;
  isAudioLoading?: boolean;
  audioWav?: string | null;
  onReplayAudio?: () => void;
  isSpeaking?: boolean;
}

export const HostDialogue: React.FC<HostDialogueProps> = ({
  host,
  message,
  isAudioLoading = false,
  audioWav,
  onReplayAudio,
  isSpeaking = false,
}) => {
  const [isPlayingLocal, setIsPlayingLocal] = useState(false);

  const handlePlayAudio = () => {
    if (audioWav) {
      soundEngine.playWavBase64(
        audioWav,
        () => setIsPlayingLocal(true),
        () => setIsPlayingLocal(false)
      );
    } else if (onReplayAudio) {
      onReplayAudio();
    }
  };

  const currentlyTalking = isSpeaking || isPlayingLocal;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      className="relative w-full max-w-2xl mx-auto"
      id="host-dialogue-bubble"
    >
      <div className="relative bg-zinc-900/90 backdrop-blur-md border border-zinc-700/70 rounded-2xl p-4 md:p-5 shadow-xl">
        {/* Decorative corner accent */}
        <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl from-cyan-500/10 to-transparent rounded-tr-2xl pointer-events-none" />

        {/* Host Name Header & Controls */}
        <div className="flex items-center justify-between gap-3 mb-2.5 pb-2 border-b border-zinc-800/80">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-cyan-400">
              {host.name}
            </span>
            <span className="text-[11px] text-zinc-400 hidden sm:inline-block">
              • {host.tagline}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {isAudioLoading ? (
              <div className="flex items-center gap-1.5 text-xs text-amber-400 bg-amber-950/40 px-2.5 py-1 rounded-full border border-amber-500/30">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Generating Voice...</span>
              </div>
            ) : (
              <button
                type="button"
                id="btn-replay-voice"
                onClick={handlePlayAudio}
                className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full transition-all border ${
                  currentlyTalking
                    ? 'bg-cyan-500/20 text-cyan-300 border-cyan-400/50 shadow-sm shadow-cyan-500/20'
                    : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border-zinc-600 hover:border-zinc-500'
                }`}
                title="Play Host Speech"
              >
                {currentlyTalking ? (
                  <>
                    <Volume2 className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
                    <span>Speaking</span>
                  </>
                ) : (
                  <>
                    <RotateCcw className="w-3 h-3 text-zinc-400" />
                    <span>Replay Voice</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Spoken Text */}
        <div className="relative">
          <p className="text-base sm:text-lg text-zinc-100 font-medium leading-relaxed italic">
            "{message}"
          </p>

          {/* Voice Waveform visualizer */}
          {currentlyTalking && (
            <div className="mt-3 flex items-center gap-1">
              {[40, 75, 100, 60, 90, 45, 80, 50, 95, 70, 30].map((h, i) => (
                <motion.div
                  key={i}
                  animate={{ height: ['4px', `${h * 0.22}px`, '4px'] }}
                  transition={{
                    repeat: Infinity,
                    duration: 0.4 + (i % 3) * 0.1,
                    delay: i * 0.04,
                  }}
                  className="w-1 bg-gradient-to-t from-cyan-500 to-cyan-300 rounded-full"
                />
              ))}
              <span className="text-[10px] text-cyan-400/80 uppercase tracking-wider ml-2 font-mono">
                TTS: {host.voice} Voice
              </span>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
};
