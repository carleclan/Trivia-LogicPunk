export type HostVoice = 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface TriviaQuestion {
  id: string;
  question: string;
  options: string[];
  correctAnswerIndex: number;
  explanation: string;
  category: string;
  difficulty: 'easy' | 'medium' | 'hard';
  funFact?: string;
  groundingSources?: GroundingSource[];
}

export interface HostPersona {
  id: string;
  name: string;
  tagline: string;
  description: string;
  voice: HostVoice;
  avatarSeed: string;
  themeColor: string; // Tailwind color class or hex
  accentBg: string;
  personalityTraits: string[];
  catchphrases: {
    welcome: string[];
    correct: string[];
    wrong: string[];
    streak: string[];
    victory: string[];
    defeat: string[];
    hint: string[];
  };
  systemPrompt: string;
}

export type GameMode = 'standard' | 'survival' | 'speedrun';

export interface GameSettings {
  hostId: string;
  customHost?: HostPersona;
  category: string;
  customTopic?: string;
  questionCount: number;
  timePerQuestion: number;
  gameMode: GameMode;
  autoTTS: boolean;
  useSearchGrounding: boolean;
  difficulty: 'easy' | 'medium' | 'hard' | 'mixed';
}

export interface AnswerRecord {
  questionId: string;
  selectedOptionIndex: number;
  correctOptionIndex: number;
  isCorrect: boolean;
  timeSpentSeconds: number;
  pointsAwarded: number;
  hostCommentary?: string;
}

export interface GameState {
  status: 'menu' | 'loading' | 'playing' | 'review' | 'gameover';
  questions: TriviaQuestion[];
  currentQuestionIndex: number;
  score: number;
  streak: number;
  maxStreak: number;
  strikes: number; // for survival
  maxStrikes: number;
  answers: AnswerRecord[];
  selectedOption: number | null;
  isAnswerSubmitted: boolean;
  eliminatedOptions: number[]; // For 50:50
  hintUsed: boolean;
  currentHint: string | null;
  searchClueUsed: boolean;
  currentSearchClue: string | null;
  currentSearchSources: GroundingSource[];
  hostMessage: string;
  hostEmotion: 'neutral' | 'happy' | 'smug' | 'shocked' | 'thinking' | 'celebrating';
  timeLeft: number;
  isTimerActive: boolean;
  isLiveVoiceOpen: boolean;
}

export interface TTSRequestPayload {
  text: string;
  voice: HostVoice;
  hostName?: string;
  personalityStyle?: string;
}

export interface CommentaryRequestPayload {
  hostId: string;
  customHost?: HostPersona;
  question: string;
  userAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  streak: number;
  score: number;
}
