import React, { useState } from 'react';
import { HostPersona } from '../types';
import { HostAvatar } from './HostAvatar';
import {
  Sparkles,
  Volume2,
  VolumeX,
  Radio,
  Flame,
  Trophy,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../lib/audio';

interface NavbarProps {
  host: HostPersona;
  score: number;
  streak: number;
  isGameActive: boolean;
  onOpenLiveVoice: () => void;
  onChangeHost?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  host,
  score,
  streak,
  isGameActive,
  onOpenLiveVoice,
  onChangeHost,
}) => {
  const [isMuted, setIsMuted] = useState(soundEngine.getIsMuted());

  const toggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    soundEngine.setMuted(next);
  };

  return (
    <header className="w-full border-b border-zinc-800/80 bg-zinc-950/80 backdrop-blur-md sticky top-0 z-40">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
        {/* Brand Logo */}
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-400 to-indigo-600 flex items-center justify-center text-zinc-950 font-black shadow-md shadow-cyan-500/20">
            <Zap className="w-5 h-5 fill-current" />
          </div>
          <div>
            <h1 className="text-sm sm:text-base font-extrabold tracking-tight text-zinc-100 flex items-center gap-1.5">
              <span>Showdown AI</span>
              <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-cyan-950 text-cyan-400 border border-cyan-800/50">
                Trivia
              </span>
            </h1>
            <p className="text-[11px] text-zinc-400 hidden sm:block">
              Featuring Dynamic AI Personalities
            </p>
          </div>
        </div>

        {/* Right Section: Active Host, Live Voice trigger, Score, Audio */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Active Host Badge */}
          <button
            type="button"
            id="btn-active-host-badge"
            onClick={onChangeHost}
            className="flex items-center gap-2 bg-zinc-900 hover:bg-zinc-850 px-2.5 py-1 rounded-xl border border-zinc-800 text-left transition"
            title="Active AI Host"
          >
            <HostAvatar host={host} isSpeaking={false} size="sm" showBadge={false} />
            <div className="hidden md:block">
              <div className="text-[11px] font-bold text-zinc-200 truncate max-w-[110px]">
                {host.name}
              </div>
              <div className="text-[10px] text-cyan-400 font-mono">
                {host.voice} Voice
              </div>
            </div>
          </button>

          {/* Game Stats (Visible during active game) */}
          {isGameActive && (
            <div className="flex items-center gap-2 px-3 py-1 bg-zinc-900/90 rounded-xl border border-zinc-800 text-xs">
              <div className="flex items-center gap-1 text-cyan-400 font-bold">
                <Trophy className="w-3.5 h-3.5" />
                <span>{score}</span>
              </div>

              {streak > 1 && (
                <div className="flex items-center gap-0.5 text-amber-400 font-bold border-l border-zinc-800 pl-2">
                  <Flame className="w-3.5 h-3.5 fill-amber-400 animate-bounce" />
                  <span>x{streak}</span>
                </div>
              )}
            </div>
          )}

          {/* Live Voice API Button */}
          <button
            type="button"
            id="btn-open-live-voice-nav"
            onClick={() => {
              soundEngine.playSound('click');
              onOpenLiveVoice();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-bold text-xs shadow-md shadow-red-600/20 transition"
            title="Open 2-Way Real-time Live Voice Conversation"
          >
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            <span className="hidden sm:inline">Live Voice</span>
            <span className="sm:hidden">Live</span>
          </button>

          {/* Audio Mute Toggle */}
          <button
            type="button"
            id="btn-toggle-sound"
            onClick={toggleMute}
            className="p-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 transition"
            title={isMuted ? 'Unmute Game Sounds & Voice' : 'Mute Sounds & Voice'}
          >
            {isMuted ? (
              <VolumeX className="w-4 h-4 text-rose-400" />
            ) : (
              <Volume2 className="w-4 h-4 text-cyan-400" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
