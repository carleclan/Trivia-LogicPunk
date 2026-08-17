import React from 'react';
import { motion } from 'motion/react';
import { TriviaQuestion, GroundingSource } from '../types';
import {
  Clock,
  HelpCircle,
  Scissors,
  Globe,
  Sparkles,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Flame,
  Lightbulb,
} from 'lucide-react';
import { soundEngine } from '../lib/audio';

interface QuestionCardProps {
  question: TriviaQuestion;
  questionIndex: number;
  totalQuestions: number;
  selectedOption: number | null;
  isAnswerSubmitted: boolean;
  timeLeft: number;
  maxTime: number;
  eliminatedOptions: number[];
  hintUsed: boolean;
  searchClueUsed: boolean;
  fiftyFiftyUsed: boolean;
  currentHint: string | null;
  currentSearchClue: string | null;
  currentSearchSources: GroundingSource[];
  isHintLoading: boolean;
  onSelectOption: (index: number) => void;
  onUseFiftyFifty: () => void;
  onUseHint: () => void;
  onUseSearchClue: () => void;
  onNextQuestion: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

export const QuestionCard: React.FC<QuestionCardProps> = ({
  question,
  questionIndex,
  totalQuestions,
  selectedOption,
  isAnswerSubmitted,
  timeLeft,
  maxTime,
  eliminatedOptions,
  hintUsed,
  searchClueUsed,
  fiftyFiftyUsed,
  currentHint,
  currentSearchClue,
  currentSearchSources,
  isHintLoading,
  onSelectOption,
  onUseFiftyFifty,
  onUseHint,
  onUseSearchClue,
  onNextQuestion,
}) => {
  const isTimeCritical = timeLeft <= 5 && !isAnswerSubmitted;
  const timePercent = Math.max(0, (timeLeft / maxTime) * 100);

  return (
    <div className="w-full max-w-2xl mx-auto space-y-4" id="question-card-container">
      {/* Top Status Bar: Category, Round Counter, Timer */}
      <div className="flex items-center justify-between text-xs text-zinc-400 bg-zinc-900/80 px-4 py-2.5 rounded-xl border border-zinc-800 backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 font-semibold border border-zinc-700">
            Round {questionIndex + 1} / {totalQuestions}
          </span>
          <span className="text-zinc-400 capitalize hidden sm:inline-block">
            {question.category}
          </span>
        </div>

        {/* Timer Bar */}
        <div className="flex items-center gap-2">
          <Clock className={`w-3.5 h-3.5 ${isTimeCritical ? 'text-red-400 animate-spin' : 'text-cyan-400'}`} />
          <div className="w-20 sm:w-28 h-2 bg-zinc-800 rounded-full overflow-hidden border border-zinc-700">
            <motion.div
              className={`h-full ${
                isTimeCritical
                  ? 'bg-red-500'
                  : timeLeft <= 10
                  ? 'bg-amber-400'
                  : 'bg-cyan-400'
              }`}
              style={{ width: `${timePercent}%` }}
              transition={{ ease: 'linear' }}
            />
          </div>
          <span
            className={`font-mono font-bold text-xs ${
              isTimeCritical ? 'text-red-400 animate-pulse text-sm' : 'text-zinc-200'
            }`}
          >
            {timeLeft}s
          </span>
        </div>
      </div>

      {/* Main Question Box */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative bg-zinc-900 border border-zinc-700/80 rounded-2xl p-5 md:p-6 shadow-xl text-left space-y-4"
      >
        {/* Difficulty Badge */}
        <div className="flex items-center justify-between">
          <span
            className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${
              question.difficulty === 'hard'
                ? 'bg-red-950/60 text-red-400 border-red-800/50'
                : question.difficulty === 'medium'
                ? 'bg-amber-950/60 text-amber-400 border-amber-800/50'
                : 'bg-emerald-950/60 text-emerald-400 border-emerald-800/50'
            }`}
          >
            {question.difficulty || 'Medium'} Difficulty
          </span>

          {question.groundingSources && question.groundingSources.length > 0 && (
            <span className="flex items-center gap-1 text-[11px] text-cyan-400 font-medium bg-cyan-950/50 px-2 py-0.5 rounded border border-cyan-800/40">
              <Globe className="w-3 h-3" />
              <span>Search Grounded</span>
            </span>
          )}
        </div>

        {/* Question Text */}
        <h2 className="text-lg sm:text-xl font-bold text-zinc-100 leading-snug">
          {question.question}
        </h2>

        {/* Lifelines Bar (Active before answer submission) */}
        {!isAnswerSubmitted && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-zinc-800/80">
            <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider mr-1">
              Lifelines:
            </span>

            {/* 50:50 Lifeline */}
            <button
              type="button"
              id="btn-lifeline-fifty"
              onClick={onUseFiftyFifty}
              disabled={fiftyFiftyUsed}
              className={`flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg border transition-all ${
                fiftyFiftyUsed
                  ? 'bg-zinc-950 text-zinc-600 border-zinc-800 cursor-not-allowed'
                  : 'bg-zinc-800 hover:bg-zinc-700 text-amber-300 border-amber-500/40 hover:border-amber-400 shadow-sm'
              }`}
              title="Eliminate two wrong answers"
            >
              <Scissors className="w-3 h-3" />
              <span>50:50</span>
            </button>

            {/* Ask Host Hint */}
            <button
              type="button"
              id="btn-lifeline-hint"
              onClick={onUseHint}
              disabled={hintUsed || isHintLoading}
              className={`flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg border transition-all ${
                hintUsed
                  ? 'bg-zinc-950 text-zinc-600 border-zinc-800 cursor-not-allowed'
                  : 'bg-zinc-800 hover:bg-zinc-700 text-purple-300 border-purple-500/40 hover:border-purple-400 shadow-sm'
              }`}
              title="Ask the AI Host for an in-character clue"
            >
              <Lightbulb className="w-3 h-3" />
              <span>{isHintLoading ? 'Consulting...' : 'Ask Host'}</span>
            </button>

            {/* Search Grounding Clue */}
            <button
              type="button"
              id="btn-lifeline-search"
              onClick={onUseSearchClue}
              disabled={searchClueUsed}
              className={`flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg border transition-all ${
                searchClueUsed
                  ? 'bg-zinc-950 text-zinc-600 border-zinc-800 cursor-not-allowed'
                  : 'bg-zinc-800 hover:bg-zinc-700 text-cyan-300 border-cyan-500/40 hover:border-cyan-400 shadow-sm'
              }`}
              title="View search-grounded context"
            >
              <Globe className="w-3 h-3" />
              <span>Search Clue</span>
            </button>
          </div>
        )}

        {/* Revealed Hint Message */}
        {currentHint && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="p-3 bg-purple-950/40 border border-purple-800/60 rounded-xl text-xs text-purple-200 flex items-start gap-2"
          >
            <Sparkles className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-purple-300 mr-1">Host's Secret Clue:</span>
              <span>{currentHint}</span>
            </div>
          </motion.div>
        )}

        {/* Revealed Search Clue */}
        {currentSearchClue && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="p-3 bg-cyan-950/40 border border-cyan-800/60 rounded-xl text-xs text-cyan-200 space-y-1.5"
          >
            <div className="flex items-start gap-2">
              <Globe className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-cyan-300 mr-1">Google Grounded Context:</span>
                <span>{currentSearchClue}</span>
              </div>
            </div>

            {currentSearchSources.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1 border-t border-cyan-900/60">
                {currentSearchSources.map((s, idx) => (
                  <a
                    key={idx}
                    href={s.uri}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="flex items-center gap-1 text-[11px] text-cyan-400 hover:text-cyan-200 underline"
                  >
                    <span>{s.title}</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                ))}
              </div>
            )}
          </motion.div>
        )}

        {/* 4 Option Buttons Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          {question.options.map((optionText, index) => {
            const isEliminated = eliminatedOptions.includes(index);
            const isSelected = selectedOption === index;
            const isCorrect = question.correctAnswerIndex === index;

            let buttonStyle = 'bg-zinc-800/90 hover:bg-zinc-700/90 border-zinc-700 text-zinc-100';

            if (isEliminated) {
              buttonStyle = 'bg-zinc-950/60 border-zinc-800/50 text-zinc-600 line-through opacity-35 cursor-not-allowed';
            } else if (isAnswerSubmitted) {
              if (isCorrect) {
                buttonStyle = 'bg-emerald-950/90 border-emerald-500 text-emerald-100 ring-2 ring-emerald-500/40';
              } else if (isSelected && !isCorrect) {
                buttonStyle = 'bg-rose-950/90 border-rose-500 text-rose-100 ring-2 ring-rose-500/40';
              } else {
                buttonStyle = 'bg-zinc-950/60 border-zinc-800 text-zinc-500 opacity-60';
              }
            } else if (isSelected) {
              buttonStyle = 'bg-cyan-950 border-cyan-400 text-cyan-100 ring-2 ring-cyan-500/30';
            }

            return (
              <motion.button
                key={index}
                type="button"
                id={`btn-option-${index}`}
                disabled={isAnswerSubmitted || isEliminated}
                onClick={() => {
                  if (!isAnswerSubmitted && !isEliminated) {
                    onSelectOption(index);
                  }
                }}
                whileHover={!isAnswerSubmitted && !isEliminated ? { scale: 1.01 } : {}}
                whileTap={!isAnswerSubmitted && !isEliminated ? { scale: 0.99 } : {}}
                className={`w-full text-left p-3.5 rounded-xl border font-medium text-sm transition-all flex items-center justify-between ${buttonStyle}`}
              >
                <div className="flex items-center gap-3 min-w-0 pr-2">
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${
                      isSelected
                        ? 'bg-cyan-400 text-zinc-950'
                        : isAnswerSubmitted && isCorrect
                        ? 'bg-emerald-400 text-zinc-950'
                        : isAnswerSubmitted && isSelected && !isCorrect
                        ? 'bg-rose-400 text-zinc-950'
                        : 'bg-zinc-900 text-zinc-300 border border-zinc-700'
                    }`}
                  >
                    {OPTION_LETTERS[index]}
                  </span>
                  <span className="truncate sm:whitespace-normal">{optionText}</span>
                </div>

                {/* State Icons */}
                {isAnswerSubmitted && isCorrect && (
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                )}
                {isAnswerSubmitted && isSelected && !isCorrect && (
                  <XCircle className="w-5 h-5 text-rose-400 shrink-0" />
                )}
              </motion.button>
            );
          })}
        </div>

        {/* Post-Answer Explanation Box */}
        {isAnswerSubmitted && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="pt-3 border-t border-zinc-800 space-y-3"
          >
            <div className="p-3.5 bg-zinc-950/80 border border-zinc-800 rounded-xl space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                  Explanation & Fun Fact
                </span>
                {question.groundingSources && question.groundingSources.length > 0 && (
                  <span className="text-[11px] text-cyan-400 font-mono">
                    Google Verified
                  </span>
                )}
              </div>

              <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                {question.explanation}
              </p>

              {question.funFact && (
                <p className="text-xs text-amber-300/90 italic">
                  💡 {question.funFact}
                </p>
              )}

              {/* Source citations */}
              {question.groundingSources && question.groundingSources.length > 0 && (
                <div className="pt-2 border-t border-zinc-900 flex flex-wrap items-center gap-2">
                  <span className="text-[10px] text-zinc-500 uppercase tracking-wider">
                    Sources:
                  </span>
                  {question.groundingSources.map((src, i) => (
                    <a
                      key={i}
                      href={src.uri}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex items-center gap-1 text-[11px] text-cyan-400 hover:text-cyan-200 underline"
                    >
                      <span>{src.title}</span>
                      <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  ))}
                </div>
              )}
            </div>

            {/* Next Question Button */}
            <div className="flex justify-end pt-1">
              <button
                type="button"
                id="btn-next-question"
                onClick={onNextQuestion}
                className="w-full sm:w-auto px-6 py-3 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-zinc-950 font-bold text-sm transition-all shadow-lg shadow-cyan-400/20"
              >
                {questionIndex + 1 >= totalQuestions ? 'View Final Results 🏆' : 'Next Question ➡️'}
              </button>
            </div>
          </motion.div>
        )}
      </motion.div>
    </div>
  );
};
