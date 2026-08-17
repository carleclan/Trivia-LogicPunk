import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  HostPersona,
  TriviaQuestion,
  GameSettings,
  GameState,
  GroundingSource,
} from './types';
import { PRESET_HOSTS, DEFAULT_HOST, CATEGORIES } from './data/hosts';
import { soundEngine } from './lib/audio';
import { Navbar } from './components/Navbar';
import { HostAvatar } from './components/HostAvatar';
import { HostSelector } from './components/HostSelector';
import { HostDialogue } from './components/HostDialogue';
import { QuestionCard } from './components/QuestionCard';
import { GameOverScreen } from './components/GameOverScreen';
import { LiveVoiceModal } from './components/LiveVoiceModal';
import {
  Play,
  Sparkles,
  Loader2,
  HelpCircle,
  Radio,
  Flame,
  Zap,
  Globe,
  Settings2,
  ShieldAlert,
  Layers,
} from 'lucide-react';

export default function App() {
  // Settings & Host Selection
  const [selectedHost, setSelectedHost] = useState<HostPersona>(DEFAULT_HOST);
  const [selectedCategory, setSelectedCategory] = useState<string>(CATEGORIES[0].id);
  const [customTopic, setCustomTopic] = useState<string>('');
  const [questionCount, setQuestionCount] = useState<number>(5);
  const [timePerQuestion, setTimePerQuestion] = useState<number>(20);
  const [gameMode, setGameMode] = useState<'standard' | 'survival'>('standard');
  const [useSearchGrounding, setUseSearchGrounding] = useState<boolean>(true);
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard' | 'mixed'>('mixed');

  // Game Runtime State
  const [gameState, setGameState] = useState<GameState>({
    status: 'menu',
    questions: [],
    currentQuestionIndex: 0,
    score: 0,
    streak: 0,
    maxStreak: 0,
    strikes: 0,
    maxStrikes: 3,
    answers: [],
    selectedOption: null,
    isAnswerSubmitted: false,
    eliminatedOptions: [],
    hintUsed: false,
    currentHint: null,
    searchClueUsed: false,
    currentSearchClue: null,
    currentSearchSources: [],
    hostMessage: DEFAULT_HOST.catchphrases.welcome[0],
    hostEmotion: 'neutral',
    timeLeft: 20,
    isTimerActive: false,
    isLiveVoiceOpen: false,
  });

  // Audio / Speech State
  const [hostAudioWav, setHostAudioWav] = useState<string | null>(null);
  const [isAudioLoading, setIsAudioLoading] = useState(false);
  const [isHostSpeaking, setIsHostSpeaking] = useState(false);
  const [isHintLoading, setIsHintLoading] = useState(false);
  const [isLoadingQuestions, setIsLoadingQuestions] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Update initial host greeting when changing hosts in menu
  const handleSelectHost = (host: HostPersona) => {
    setSelectedHost(host);
    setGameState((prev) => ({
      ...prev,
      hostMessage: host.catchphrases.welcome[0] || `Welcome! I am ${host.name}.`,
    }));
    setHostAudioWav(null);
  };

  // --------------------------------------------------------------------------
  // TTS Helper - Request speech from gemini-3.1-flash-tts-preview
  // --------------------------------------------------------------------------
  const speakHostMessage = async (text: string, stylePrompt?: string) => {
    try {
      setIsAudioLoading(true);
      const res = await fetch('/api/host/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          voice: selectedHost.voice,
          stylePrompt: stylePrompt || `Speak enthusiastically as ${selectedHost.name}`,
        }),
      });

      if (!res.ok) throw new Error('Failed to generate speech');
      const data = await res.json();

      if (data.audioWav) {
        setHostAudioWav(data.audioWav);
        soundEngine.playWavBase64(
          data.audioWav,
          () => setIsHostSpeaking(true),
          () => setIsHostSpeaking(false)
        );
      }
    } catch (err) {
      console.warn('TTS error:', err);
    } finally {
      setIsAudioLoading(false);
    }
  };

  // --------------------------------------------------------------------------
  // Start Game Show
  // --------------------------------------------------------------------------
  const handleStartGame = async () => {
    try {
      soundEngine.playSound('click');
      setIsLoadingQuestions(true);
      setLoadError(null);

      // Fetch questions from backend with Gemini (and Google Search grounding if enabled)
      const res = await fetch('/api/trivia/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: selectedCategory === 'custom_topic' ? customTopic : selectedCategory,
          customTopic: selectedCategory === 'custom_topic' ? customTopic : undefined,
          count: questionCount,
          difficulty: difficulty,
          useSearchGrounding: useSearchGrounding,
          hostName: selectedHost.name,
          hostStyle: selectedHost.tagline,
        }),
      });

      if (!res.ok) {
        throw new Error('Failed to generate questions. Please try again.');
      }

      const data = await res.json();
      const questions: TriviaQuestion[] = data.questions;

      if (!questions || questions.length === 0) {
        throw new Error('No trivia questions received.');
      }

      // Initial question setup
      const firstQ = questions[0];
      const introMessage = `Round 1! ${selectedHost.catchphrases.welcome[1] || "Here is your first question:"}`;

      setGameState({
        status: 'playing',
        questions,
        currentQuestionIndex: 0,
        score: 0,
        streak: 0,
        maxStreak: 0,
        strikes: 0,
        maxStrikes: 3,
        answers: [],
        selectedOption: null,
        isAnswerSubmitted: false,
        eliminatedOptions: [],
        hintUsed: false,
        currentHint: null,
        searchClueUsed: false,
        currentSearchClue: null,
        currentSearchSources: [],
        hostMessage: introMessage,
        hostEmotion: 'neutral',
        timeLeft: timePerQuestion,
        isTimerActive: true,
        isLiveVoiceOpen: false,
      });

      // Play host TTS voice for round 1
      speakHostMessage(introMessage);
    } catch (err: any) {
      console.error('Error starting game:', err);
      setLoadError(err?.message || 'Error generating trivia questions. Please try again.');
    } finally {
      setIsLoadingQuestions(false);
    }
  };

  // --------------------------------------------------------------------------
  // Timer Tick Handling
  // --------------------------------------------------------------------------
  useEffect(() => {
    if (gameState.status !== 'playing' || !gameState.isTimerActive || gameState.isAnswerSubmitted) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    timerRef.current = setInterval(() => {
      setGameState((prev) => {
        if (prev.timeLeft <= 1) {
          // Time expired! Handle automatic timeout submission
          clearInterval(timerRef.current!);
          handleAnswerOption(-1, true); // -1 signifies timeout
          return { ...prev, timeLeft: 0, isTimerActive: false };
        }

        if (prev.timeLeft <= 5) {
          soundEngine.playSound('tick');
        }

        return { ...prev, timeLeft: prev.timeLeft - 1 };
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [gameState.status, gameState.isTimerActive, gameState.isAnswerSubmitted, gameState.currentQuestionIndex]);

  // --------------------------------------------------------------------------
  // Handle Option Selection & Answer Processing
  // --------------------------------------------------------------------------
  const handleAnswerOption = async (optionIndex: number, isTimeout: boolean = false) => {
    if (gameState.isAnswerSubmitted) return;

    soundEngine.stopCurrentVoice();
    if (timerRef.current) clearInterval(timerRef.current);

    const currentQ = gameState.questions[gameState.currentQuestionIndex];
    const isCorrect = !isTimeout && optionIndex === currentQ.correctAnswerIndex;
    const timeSpent = timePerQuestion - gameState.timeLeft;

    // Calculate score points (Speed bonus + streak multiplier)
    const basePoints = 100;
    const speedBonus = isCorrect ? Math.round((gameState.timeLeft / timePerQuestion) * 50) : 0;
    const streakMultiplier = isCorrect ? Math.min(3, 1 + (gameState.streak * 0.25)) : 1;
    const pointsAwarded = isCorrect ? Math.round((basePoints + speedBonus) * streakMultiplier) : 0;

    const newStreak = isCorrect ? gameState.streak + 1 : 0;
    const newMaxStreak = Math.max(gameState.maxStreak, newStreak);
    const newScore = gameState.score + pointsAwarded;
    const newStrikes = !isCorrect && gameMode === 'survival' ? gameState.strikes + 1 : gameState.strikes;

    soundEngine.playSound(isCorrect ? (newStreak >= 3 ? 'streak' : 'correct') : 'wrong');

    // Default fast local catchphrase while commentary loads
    let quickReaction = '';
    if (isCorrect) {
      quickReaction = newStreak >= 3
        ? selectedHost.catchphrases.streak[0]
        : selectedHost.catchphrases.correct[0];
    } else {
      quickReaction = selectedHost.catchphrases.wrong[0];
    }

    setGameState((prev) => ({
      ...prev,
      selectedOption: optionIndex >= 0 ? optionIndex : null,
      isAnswerSubmitted: true,
      isTimerActive: false,
      score: newScore,
      streak: newStreak,
      maxStreak: newMaxStreak,
      strikes: newStrikes,
      hostEmotion: isCorrect ? (newStreak >= 3 ? 'celebrating' : 'happy') : 'smug',
      hostMessage: quickReaction,
      answers: [
        ...prev.answers,
        {
          questionId: currentQ.id,
          selectedOptionIndex: optionIndex,
          correctOptionIndex: currentQ.correctAnswerIndex,
          isCorrect,
          timeSpentSeconds: timeSpent,
          pointsAwarded,
        },
      ],
    }));

    // Fetch dynamic AI commentary + TTS from backend
    try {
      setIsAudioLoading(true);
      const res = await fetch('/api/host/commentary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hostName: selectedHost.name,
          hostSystemPrompt: selectedHost.systemPrompt,
          hostVoice: selectedHost.voice,
          question: currentQ.question,
          userAnswer: isTimeout ? 'Time Ran Out' : currentQ.options[optionIndex],
          correctAnswer: currentQ.options[currentQ.correctAnswerIndex],
          isCorrect,
          streak: newStreak,
          score: newScore,
          withAudio: true,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.commentary) {
          setGameState((prev) => ({
            ...prev,
            hostMessage: data.commentary,
          }));
        }
        if (data.audioWav) {
          setHostAudioWav(data.audioWav);
          soundEngine.playWavBase64(
            data.audioWav,
            () => setIsHostSpeaking(true),
            () => setIsHostSpeaking(false)
          );
        }
      }
    } catch (err) {
      console.warn('Commentary error:', err);
    } finally {
      setIsAudioLoading(false);
    }
  };

  // --------------------------------------------------------------------------
  // Lifeline: 50:50 (Eliminate Two Options)
  // --------------------------------------------------------------------------
  const handleUseFiftyFifty = () => {
    if (gameState.fiftyFiftyUsed || gameState.isAnswerSubmitted) return;

    soundEngine.playSound('lifeline');
    const currentQ = gameState.questions[gameState.currentQuestionIndex];
    const correctIdx = currentQ.correctAnswerIndex;

    const wrongIndices = [0, 1, 2, 3].filter((i) => i !== correctIdx);
    // Shuffle and pick 2
    const toEliminate = wrongIndices.sort(() => 0.5 - Math.random()).slice(0, 2);

    setGameState((prev) => ({
      ...prev,
      fiftyFiftyUsed: true,
      eliminatedOptions: toEliminate,
      hostMessage: `${selectedHost.name}: Two faulty choices have been obliterated from the board! Choose wisely!`,
    }));
  };

  // --------------------------------------------------------------------------
  // Lifeline: Ask Host for Clue
  // --------------------------------------------------------------------------
  const handleUseHint = async () => {
    if (gameState.hintUsed || gameState.isAnswerSubmitted || isHintLoading) return;

    try {
      soundEngine.playSound('lifeline');
      setIsHintLoading(true);

      const currentQ = gameState.questions[gameState.currentQuestionIndex];

      const res = await fetch('/api/host/hint', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hostName: selectedHost.name,
          hostSystemPrompt: selectedHost.systemPrompt,
          hostVoice: selectedHost.voice,
          question: currentQ.question,
          options: currentQ.options,
          correctAnswer: currentQ.options[currentQ.correctAnswerIndex],
          withAudio: true,
        }),
      });

      if (!res.ok) throw new Error('Failed to generate hint');
      const data = await res.json();

      setGameState((prev) => ({
        ...prev,
        hintUsed: true,
        currentHint: data.hint || selectedHost.catchphrases.hint[0],
        hostEmotion: 'thinking',
        hostMessage: `Here is a hint: "${data.hint || selectedHost.catchphrases.hint[0]}"`,
      }));

      if (data.audioWav) {
        setHostAudioWav(data.audioWav);
        soundEngine.playWavBase64(
          data.audioWav,
          () => setIsHostSpeaking(true),
          () => setIsHostSpeaking(false)
        );
      }
    } catch (err) {
      console.warn('Hint error:', err);
      setGameState((prev) => ({
        ...prev,
        hintUsed: true,
        currentHint: selectedHost.catchphrases.hint[0] || 'Focus on the most logical answer.',
      }));
    } finally {
      setIsHintLoading(false);
    }
  };

  // --------------------------------------------------------------------------
  // Lifeline: Search Grounding Clue
  // --------------------------------------------------------------------------
  const handleUseSearchClue = () => {
    if (gameState.searchClueUsed || gameState.isAnswerSubmitted) return;

    soundEngine.playSound('lifeline');
    const currentQ = gameState.questions[gameState.currentQuestionIndex];

    const clue = `Google Fact Check: ${currentQ.explanation.split('.')[0]}.`;
    const sources = currentQ.groundingSources || [];

    setGameState((prev) => ({
      ...prev,
      searchClueUsed: true,
      currentSearchClue: clue,
      currentSearchSources: sources,
      hostMessage: `${selectedHost.name}: Search Grounding data revealed! Take a look at the verified context!`,
    }));
  };

  // --------------------------------------------------------------------------
  // Advance to Next Question or End Game
  // --------------------------------------------------------------------------
  const handleNextQuestion = () => {
    soundEngine.stopCurrentVoice();
    soundEngine.playSound('click');

    const nextIndex = gameState.currentQuestionIndex + 1;
    const isGameOver =
      nextIndex >= gameState.questions.length ||
      (gameMode === 'survival' && gameState.strikes >= gameState.maxStrikes);

    if (isGameOver) {
      const correctCount = gameState.answers.filter((a) => a.isCorrect).length;
      const isWinner = correctCount >= Math.ceil(gameState.questions.length * 0.7);

      const finalCommentary = isWinner
        ? selectedHost.catchphrases.victory[0]
        : selectedHost.catchphrases.defeat[0];

      setGameState((prev) => ({
        ...prev,
        status: 'gameover',
        isTimerActive: false,
        hostMessage: finalCommentary,
      }));

      speakHostMessage(finalCommentary, `Deliver grand final game show conclusion as ${selectedHost.name}`);
    } else {
      const nextQ = gameState.questions[nextIndex];
      const roundMessage = `Round ${nextIndex + 1}! Let's keep moving!`;

      setGameState((prev) => ({
        ...prev,
        currentQuestionIndex: nextIndex,
        selectedOption: null,
        isAnswerSubmitted: false,
        eliminatedOptions: [],
        hintUsed: false,
        currentHint: null,
        searchClueUsed: false,
        currentSearchClue: null,
        currentSearchSources: [],
        hostMessage: roundMessage,
        hostEmotion: 'neutral',
        timeLeft: timePerQuestion,
        isTimerActive: true,
      }));

      speakHostMessage(roundMessage);
    }
  };

  const handleReturnToMenu = () => {
    soundEngine.stopCurrentVoice();
    soundEngine.playSound('click');
    setGameState((prev) => ({
      ...prev,
      status: 'menu',
      isTimerActive: false,
      answers: [],
      score: 0,
      streak: 0,
      hostMessage: selectedHost.catchphrases.welcome[0],
    }));
  };

  const currentQ = gameState.questions[gameState.currentQuestionIndex];

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col selection:bg-cyan-500 selection:text-black">
      {/* Top Navigation */}
      <Navbar
        host={selectedHost}
        score={gameState.score}
        streak={gameState.streak}
        isGameActive={gameState.status === 'playing'}
        onOpenLiveVoice={() => setGameState((prev) => ({ ...prev, isLiveVoiceOpen: true }))}
        onChangeHost={() => {
          if (gameState.status === 'menu') {
            const nextIdx = (PRESET_HOSTS.findIndex((h) => h.id === selectedHost.id) + 1) % PRESET_HOSTS.length;
            handleSelectHost(PRESET_HOSTS[nextIdx]);
          } else {
            setGameState((prev) => ({ ...prev, isLiveVoiceOpen: true }));
          }
        }}
      />

      {/* Main Container */}
      <main className="flex-1 max-w-5xl w-full mx-auto p-4 sm:p-6 flex flex-col justify-center">
        <AnimatePresence mode="wait">
          {/* ========================================================================= */}
          {/* 1. SETUP / MENU VIEW */}
          {/* ========================================================================= */}
          {gameState.status === 'menu' && (
            <motion.div
              key="menu-view"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="space-y-6"
            >
              {/* Host Dialogue greeting */}
              <div className="flex flex-col items-center gap-3">
                <HostAvatar
                  host={selectedHost}
                  isSpeaking={isHostSpeaking}
                  size="xl"
                  emotion="happy"
                />
                <HostDialogue
                  host={selectedHost}
                  message={gameState.hostMessage}
                  audioWav={hostAudioWav}
                  isAudioLoading={isAudioLoading}
                  onReplayAudio={() => speakHostMessage(gameState.hostMessage)}
                  isSpeaking={isHostSpeaking}
                />
              </div>

              {/* Host Selector */}
              <div className="bg-zinc-900/90 border border-zinc-800/90 rounded-2xl p-4 sm:p-6 shadow-xl">
                <HostSelector
                  selectedHost={selectedHost}
                  onSelectHost={handleSelectHost}
                  onCustomHostCreated={(h) => {
                    handleSelectHost(h);
                  }}
                />
              </div>

              {/* Game Settings Box */}
              <div className="bg-zinc-900/90 border border-zinc-800/90 rounded-2xl p-4 sm:p-6 shadow-xl space-y-5 text-left">
                <div className="flex items-center justify-between pb-2 border-b border-zinc-800">
                  <h3 className="text-sm font-bold text-zinc-100 flex items-center gap-2 uppercase tracking-wider">
                    <Settings2 className="w-4 h-4 text-cyan-400" />
                    Configure Your Trivia Game Show
                  </h3>
                  <span className="text-xs text-cyan-400 font-mono">
                    Google Search Grounded
                  </span>
                </div>

                {/* Category Selection */}
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-2">
                    Select Trivia Category
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        id={`btn-cat-${cat.id}`}
                        onClick={() => {
                          soundEngine.playSound('click');
                          setSelectedCategory(cat.id);
                        }}
                        className={`p-3 rounded-xl border text-left transition-all ${
                          selectedCategory === cat.id
                            ? 'bg-cyan-950/60 border-cyan-400 text-cyan-200 ring-2 ring-cyan-500/20'
                            : 'bg-zinc-950/70 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                        }`}
                      >
                        <div className="font-bold text-xs text-zinc-200 truncate">
                          {cat.label}
                        </div>
                        <div className="text-[11px] text-zinc-500 mt-0.5 line-clamp-1">
                          {cat.description}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Custom Topic Input (when custom selected) */}
                {selectedCategory === 'custom_topic' && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="p-3 bg-zinc-950 border border-cyan-500/40 rounded-xl space-y-1.5"
                  >
                    <label className="block text-xs font-bold text-cyan-300">
                      Enter Your Custom Niche Topic
                    </label>
                    <input
                      type="text"
                      id="input-custom-topic"
                      value={customTopic}
                      onChange={(e) => setCustomTopic(e.target.value)}
                      placeholder="e.g. 90s PlayStation JRPGs, Nobel Prize chemistry, Renaissance art scandals..."
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-xs text-zinc-100 focus:outline-none focus:border-cyan-400"
                    />
                  </motion.div>
                )}

                {/* Rounds, Timer & Mode Row */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                      Question Count
                    </label>
                    <div className="flex gap-2">
                      {[5, 10].map((count) => (
                        <button
                          key={count}
                          type="button"
                          onClick={() => setQuestionCount(count)}
                          className={`flex-1 py-1.5 rounded-lg border text-xs font-bold transition ${
                            questionCount === count
                              ? 'bg-cyan-400 text-zinc-950 border-cyan-400 shadow-sm'
                              : 'bg-zinc-950 text-zinc-300 border-zinc-700 hover:border-zinc-600'
                          }`}
                        >
                          {count} Questions
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                      Timer Per Question
                    </label>
                    <div className="flex gap-2">
                      {[15, 25].map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => setTimePerQuestion(sec)}
                          className={`flex-1 py-1.5 rounded-lg border text-xs font-bold transition ${
                            timePerQuestion === sec
                              ? 'bg-cyan-400 text-zinc-950 border-cyan-400 shadow-sm'
                              : 'bg-zinc-950 text-zinc-300 border-zinc-700 hover:border-zinc-600'
                          }`}
                        >
                          {sec} Seconds
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                      Game Mode
                    </label>
                    <div className="flex gap-2">
                      {[
                        { id: 'standard', label: 'Standard' },
                        { id: 'survival', label: 'Survival (3 Strikes)' },
                      ].map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setGameMode(m.id as any)}
                          className={`flex-1 py-1.5 rounded-lg border text-xs font-bold transition ${
                            gameMode === m.id
                              ? 'bg-cyan-400 text-zinc-950 border-cyan-400 shadow-sm'
                              : 'bg-zinc-950 text-zinc-300 border-zinc-700 hover:border-zinc-600'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Error Banner */}
                {loadError && (
                  <div className="p-3 bg-red-950/80 border border-red-800 rounded-xl text-xs text-red-300 flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 shrink-0 text-red-400" />
                    <span>{loadError}</span>
                  </div>
                )}

                {/* Launch Button */}
                <div className="pt-3 border-t border-zinc-800 flex justify-center">
                  <button
                    type="button"
                    id="btn-start-trivia"
                    disabled={isLoadingQuestions || (selectedCategory === 'custom_topic' && !customTopic.trim())}
                    onClick={handleStartGame}
                    className="w-full sm:w-auto px-10 py-3.5 rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-500 hover:from-cyan-300 hover:to-indigo-400 text-zinc-950 font-extrabold text-sm sm:text-base transition-all shadow-lg shadow-cyan-500/25 flex items-center justify-center gap-2.5 disabled:opacity-50 disabled:pointer-events-none"
                  >
                    {isLoadingQuestions ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        <span>Generating Grounded Questions with {selectedHost.name}...</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-5 h-5 fill-current" />
                        <span>Start Game Show with {selectedHost.name}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {/* ========================================================================= */}
          {/* 2. ACTIVE PLAYING VIEW */}
          {/* ========================================================================= */}
          {gameState.status === 'playing' && currentQ && (
            <motion.div
              key="playing-view"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="space-y-5"
            >
              {/* Host Stage Bar */}
              <div className="flex flex-col sm:flex-row items-center gap-3 justify-center">
                <HostAvatar
                  host={selectedHost}
                  isSpeaking={isHostSpeaking}
                  emotion={gameState.hostEmotion}
                  size="md"
                />
                <div className="flex-1 w-full max-w-xl">
                  <HostDialogue
                    host={selectedHost}
                    message={gameState.hostMessage}
                    audioWav={hostAudioWav}
                    isAudioLoading={isAudioLoading}
                    onReplayAudio={() => speakHostMessage(gameState.hostMessage)}
                    isSpeaking={isHostSpeaking}
                  />
                </div>
              </div>

              {/* Active Question Card */}
              <QuestionCard
                question={currentQ}
                questionIndex={gameState.currentQuestionIndex}
                totalQuestions={gameState.questions.length}
                selectedOption={gameState.selectedOption}
                isAnswerSubmitted={gameState.isAnswerSubmitted}
                timeLeft={gameState.timeLeft}
                maxTime={timePerQuestion}
                eliminatedOptions={gameState.eliminatedOptions}
                hintUsed={gameState.hintUsed}
                searchClueUsed={gameState.searchClueUsed}
                fiftyFiftyUsed={gameState.fiftyFiftyUsed}
                currentHint={gameState.currentHint}
                currentSearchClue={gameState.currentSearchClue}
                currentSearchSources={gameState.currentSearchSources}
                isHintLoading={isHintLoading}
                onSelectOption={handleAnswerOption}
                onUseFiftyFifty={handleUseFiftyFifty}
                onUseHint={handleUseHint}
                onUseSearchClue={handleUseSearchClue}
                onNextQuestion={handleNextQuestion}
              />
            </motion.div>
          )}

          {/* ========================================================================= */}
          {/* 3. GAME OVER / SHOWDOWN RECAP VIEW */}
          {/* ========================================================================= */}
          {gameState.status === 'gameover' && (
            <motion.div
              key="gameover-view"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
            >
              <GameOverScreen
                host={selectedHost}
                score={gameState.score}
                maxStreak={gameState.maxStreak}
                questions={gameState.questions}
                answers={gameState.answers}
                hostCommentary={gameState.hostMessage}
                hostAudioWav={hostAudioWav}
                isAudioLoading={isAudioLoading}
                onPlayAgain={handleStartGame}
                onReturnToMenu={handleReturnToMenu}
                onReplayAudio={() => speakHostMessage(gameState.hostMessage)}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Live Voice API Two-Way Conversation Modal */}
      <LiveVoiceModal
        isOpen={gameState.isLiveVoiceOpen}
        onClose={() => setGameState((prev) => ({ ...prev, isLiveVoiceOpen: false }))}
        host={selectedHost}
        currentQuestionText={currentQ?.question}
      />
    </div>
  );
}
