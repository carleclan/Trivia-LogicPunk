import React, { useEffect } from 'react';
import { motion } from 'motion/react';
import confetti from 'canvas-confetti';
import { HostPersona, TriviaQuestion, AnswerRecord } from '../types';
import { HostAvatar } from './HostAvatar';
import { HostDialogue } from './HostDialogue';
import {
  Trophy,
  Award,
  Flame,
  CheckCircle,
  XCircle,
  RotateCcw,
  Sliders,
  ExternalLink,
  ChevronDown,
  Globe,
  Sparkles,
} from 'lucide-react';
import { soundEngine } from '../lib/audio';

interface GameOverScreenProps {
  host: HostPersona;
  score: number;
  maxStreak: number;
  questions: TriviaQuestion[];
  answers: AnswerRecord[];
  hostCommentary: string;
  hostAudioWav: string | null;
  isAudioLoading: boolean;
  onPlayAgain: () => void;
  onReturnToMenu: () => void;
  onReplayAudio: () => void;
}

export const GameOverScreen: React.FC<GameOverScreenProps> = ({
  host,
  score,
  maxStreak,
  questions,
  answers,
  hostCommentary,
  hostAudioWav,
  isAudioLoading,
  onPlayAgain,
  onReturnToMenu,
  onReplayAudio,
}) => {
  const correctCount = answers.filter((a) => a.isCorrect).length;
  const totalCount = questions.length;
  const accuracy = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
  const isHighScorer = accuracy >= 70;

  useEffect(() => {
    soundEngine.playSound(isHighScorer ? 'fanfare' : 'gameover');

    if (isHighScorer) {
      try {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#22d3ee', '#a855f7', '#fbbf24', '#34d399'],
        });
      } catch {}
    }
  }, [isHighScorer]);

  const getRankBadge = () => {
    if (accuracy === 100) return { title: 'Grandmaster Intellectual', color: 'text-amber-400 bg-amber-950/70 border-amber-500/50' };
    if (accuracy >= 80) return { title: 'Trivia Champion', color: 'text-cyan-400 bg-cyan-950/70 border-cyan-500/50' };
    if (accuracy >= 60) return { title: 'Honorable Scholar', color: 'text-purple-400 bg-purple-950/70 border-purple-500/50' };
    if (accuracy >= 40) return { title: 'Apprentice Guesser', color: 'text-zinc-300 bg-zinc-800 border-zinc-600' };
    return { title: 'Needs More Practice', color: 'text-rose-400 bg-rose-950/70 border-rose-500/50' };
  };

  const rank = getRankBadge();

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      className="w-full max-w-2xl mx-auto space-y-5 text-center"
      id="game-over-screen"
    >
      {/* Top Banner / Trophy */}
      <div className="relative bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-2xl overflow-hidden">
        <div className="absolute -top-12 -right-12 w-40 h-40 bg-cyan-500/10 rounded-full blur-2xl" />

        <div className="flex flex-col items-center">
          <div className="w-16 h-16 rounded-2xl bg-zinc-800/80 border border-zinc-700 flex items-center justify-center mb-3 shadow-inner">
            {isHighScorer ? (
              <Trophy className="w-9 h-9 text-amber-400 animate-bounce" />
            ) : (
              <Award className="w-9 h-9 text-zinc-400" />
            )}
          </div>

          <h2 className="text-2xl sm:text-3xl font-extrabold text-zinc-100">
            Showdown Concluded!
          </h2>

          <div className={`mt-2 text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full border ${rank.color}`}>
            {rank.title}
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-3 gap-3 w-full max-w-md mt-5 pt-4 border-t border-zinc-800">
            <div className="bg-zinc-950/60 p-3 rounded-xl border border-zinc-800/80">
              <div className="text-xl sm:text-2xl font-black text-cyan-400">{score}</div>
              <div className="text-[11px] font-semibold text-zinc-400 uppercase">Score</div>
            </div>

            <div className="bg-zinc-950/60 p-3 rounded-xl border border-zinc-800/80">
              <div className="text-xl sm:text-2xl font-black text-emerald-400">{accuracy}%</div>
              <div className="text-[11px] font-semibold text-zinc-400 uppercase">{correctCount}/{totalCount} Right</div>
            </div>

            <div className="bg-zinc-950/60 p-3 rounded-xl border border-zinc-800/80">
              <div className="text-xl sm:text-2xl font-black text-amber-400 flex items-center justify-center gap-1">
                <Flame className="w-5 h-5 text-amber-400" />
                {maxStreak}
              </div>
              <div className="text-[11px] font-semibold text-zinc-400 uppercase">Best Streak</div>
            </div>
          </div>
        </div>
      </div>

      {/* Host Dialogue & Speech Reaction */}
      <div className="flex flex-col items-center gap-3">
        <HostAvatar
          host={host}
          isSpeaking={false}
          size="lg"
          emotion={isHighScorer ? 'celebrating' : 'smug'}
        />

        <HostDialogue
          host={host}
          message={hostCommentary || (isHighScorer ? host.catchphrases.victory[0] : host.catchphrases.defeat[0])}
          audioWav={hostAudioWav}
          isAudioLoading={isAudioLoading}
          onReplayAudio={onReplayAudio}
        />
      </div>

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
        <button
          type="button"
          id="btn-play-again"
          onClick={() => {
            soundEngine.playSound('click');
            onPlayAgain();
          }}
          className="w-full sm:w-auto px-7 py-3 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-zinc-950 font-bold text-sm transition shadow-lg shadow-cyan-400/20 flex items-center justify-center gap-2"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Play Again</span>
        </button>

        <button
          type="button"
          id="btn-return-menu"
          onClick={() => {
            soundEngine.playSound('click');
            onReturnToMenu();
          }}
          className="w-full sm:w-auto px-6 py-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-semibold text-sm transition border border-zinc-700 flex items-center justify-center gap-2"
        >
          <Sliders className="w-4 h-4" />
          <span>Change Host / Category</span>
        </button>
      </div>

      {/* Detailed Question Review Accordion */}
      <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4 sm:p-5 text-left space-y-3">
        <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-300 flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-cyan-400" />
          Round Review & Verified Sources
        </h3>

        <div className="space-y-2.5">
          {questions.map((q, idx) => {
            const ans = answers[idx];
            const isCorrect = ans?.isCorrect;

            return (
              <div
                key={q.id || idx}
                className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
                  isCorrect
                    ? 'bg-emerald-950/20 border-emerald-800/40'
                    : 'bg-rose-950/20 border-rose-800/40'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 font-medium text-zinc-100">
                    <span className="shrink-0 font-bold text-zinc-400">#{idx + 1}</span>
                    <span>{q.question}</span>
                  </div>
                  {isCorrect ? (
                    <span className="flex items-center gap-1 text-emerald-400 font-bold shrink-0">
                      <CheckCircle className="w-3.5 h-3.5" /> Correct
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-rose-400 font-bold shrink-0">
                      <XCircle className="w-3.5 h-3.5" /> Missed
                    </span>
                  )}
                </div>

                <div className="text-zinc-400 pl-5">
                  <span className="text-zinc-300 font-semibold">Answer: </span>
                  <span className="text-emerald-400 font-medium">{q.options[q.correctAnswerIndex]}</span>
                  {!isCorrect && ans && (
                    <span className="text-rose-400 ml-2">
                      (You picked: {q.options[ans.selectedOptionIndex] || 'Timed out'})
                    </span>
                  )}
                </div>

                <p className="text-[11px] text-zinc-400 pl-5 leading-relaxed">
                  {q.explanation}
                </p>

                {/* Grounding web links */}
                {q.groundingSources && q.groundingSources.length > 0 && (
                  <div className="flex flex-wrap gap-2 pl-5 pt-1">
                    {q.groundingSources.map((src, sIdx) => (
                      <a
                        key={sIdx}
                        href={src.uri}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="inline-flex items-center gap-1 text-[11px] text-cyan-400 hover:text-cyan-200 underline"
                      >
                        <Globe className="w-2.5 h-2.5" />
                        <span>{src.title}</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
};
