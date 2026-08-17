import React from 'react';
import { motion } from 'motion/react';
import { HostPersona } from '../types';
import { Sparkles, Mic, Volume2 } from 'lucide-react';

interface HostAvatarProps {
  host: HostPersona;
  isSpeaking: boolean;
  emotion?: 'neutral' | 'happy' | 'smug' | 'shocked' | 'thinking' | 'celebrating';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showBadge?: boolean;
}

export const HostAvatar: React.FC<HostAvatarProps> = ({
  host,
  isSpeaking,
  emotion = 'neutral',
  size = 'md',
  showBadge = true,
}) => {
  const sizeClasses = {
    sm: 'w-12 h-12 text-lg',
    md: 'w-20 h-20 text-2xl',
    lg: 'w-28 h-28 text-4xl',
    xl: 'w-36 h-36 text-5xl',
  }[size];

  // Visual character avatars with distinct SVGs/styling
  const getAvatarVisual = () => {
    switch (host.id) {
      case 'reginald':
        return (
          <div className="relative w-full h-full flex items-center justify-center bg-gradient-to-br from-amber-800 to-amber-950 text-amber-100 font-serif">
            <span className="text-3xl filter drop-shadow">🧐</span>
            <div className="absolute top-1 right-2 text-xs opacity-75">☕</div>
          </div>
        );
      case 'nova':
        return (
          <div className="relative w-full h-full flex items-center justify-center bg-gradient-to-br from-fuchsia-600 via-purple-700 to-cyan-500 text-white">
            <span className="text-3xl filter drop-shadow">⚡</span>
            <div className="absolute inset-0 bg-cyan-400/20 mix-blend-overlay animate-pulse" />
          </div>
        );
      case 'barnaby':
        return (
          <div className="relative w-full h-full flex items-center justify-center bg-gradient-to-br from-emerald-600 to-teal-950 text-emerald-100">
            <span className="text-3xl filter drop-shadow">🧪</span>
            <div className="absolute top-1 right-1 text-xs">⚗️</div>
          </div>
        );
      case 'coach':
        return (
          <div className="relative w-full h-full flex items-center justify-center bg-gradient-to-br from-red-600 to-orange-950 text-white">
            <span className="text-3xl filter drop-shadow">📣</span>
            <div className="absolute bottom-1 right-1 text-xs">🏈</div>
          </div>
        );
      case 'sassbot':
        return (
          <div className="relative w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-800 via-purple-950 to-zinc-900 text-purple-300">
            <span className="text-3xl filter drop-shadow">🤖</span>
            <div className="absolute top-1 left-2 text-[10px] text-cyan-400 font-mono">01</div>
          </div>
        );
      default:
        return (
          <div className="relative w-full h-full flex items-center justify-center bg-gradient-to-br from-indigo-600 to-violet-900 text-white">
            <Sparkles className="w-1/2 h-1/2 text-amber-300" />
          </div>
        );
    }
  };

  const getEmotionEmoji = () => {
    switch (emotion) {
      case 'happy':
      case 'celebrating':
        return '🎉';
      case 'smug':
        return '😏';
      case 'shocked':
        return '😲';
      case 'thinking':
        return '🤔';
      default:
        return null;
    }
  };

  const emotionEmoji = getEmotionEmoji();

  return (
    <div className="relative flex flex-col items-center select-none" id={`host-avatar-${host.id}`}>
      {/* Outer audio pulse ring when speaking */}
      {isSpeaking && (
        <motion.div
          animate={{ scale: [1, 1.25, 1], opacity: [0.6, 0.1, 0.6] }}
          transition={{ repeat: Infinity, duration: 1.2, ease: 'easeInOut' }}
          className="absolute -inset-2 rounded-full bg-cyan-400/40 blur-md pointer-events-none"
        />
      )}

      {/* Main Avatar Container */}
      <motion.div
        animate={
          isSpeaking
            ? { y: [0, -3, 0], scale: [1, 1.04, 1] }
            : emotion === 'celebrating'
            ? { rotate: [-5, 5, -5] }
            : {}
        }
        transition={{ repeat: isSpeaking ? Infinity : 0, duration: 0.4 }}
        className={`relative rounded-full overflow-hidden border-2 shadow-lg ${
          isSpeaking ? 'border-cyan-400 shadow-cyan-500/30' : 'border-zinc-700 shadow-black/40'
        } ${sizeClasses}`}
      >
        {getAvatarVisual()}

        {/* Mouth speech animation overlay */}
        {isSpeaking && (
          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-0.5 bg-black/60 px-1.5 py-0.5 rounded-full border border-cyan-400/50">
            <motion.div
              animate={{ height: ['4px', '12px', '4px'] }}
              transition={{ repeat: Infinity, duration: 0.3 }}
              className="w-0.5 bg-cyan-300 rounded-full"
            />
            <motion.div
              animate={{ height: ['8px', '16px', '6px'] }}
              transition={{ repeat: Infinity, duration: 0.35, delay: 0.1 }}
              className="w-0.5 bg-cyan-300 rounded-full"
            />
            <motion.div
              animate={{ height: ['4px', '14px', '5px'] }}
              transition={{ repeat: Infinity, duration: 0.28, delay: 0.05 }}
              className="w-0.5 bg-cyan-300 rounded-full"
            />
          </div>
        )}
      </motion.div>

      {/* Floating Emotion Badge */}
      {emotionEmoji && (
        <motion.div
          initial={{ scale: 0, y: 10 }}
          animate={{ scale: 1, y: 0 }}
          className="absolute -top-1 -right-1 text-sm bg-zinc-900/90 border border-zinc-700 rounded-full w-6 h-6 flex items-center justify-center shadow"
        >
          {emotionEmoji}
        </motion.div>
      )}

      {/* Voice Status Pill */}
      {showBadge && isSpeaking && (
        <motion.div
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-1 flex items-center gap-1 text-[11px] font-medium text-cyan-400 bg-cyan-950/80 px-2 py-0.5 rounded-full border border-cyan-500/40"
        >
          <Volume2 className="w-3 h-3 animate-pulse" />
          <span>Speaking</span>
        </motion.div>
      )}
    </div>
  );
};
