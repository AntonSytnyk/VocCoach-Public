export const CEFR_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export type CefrLevel = (typeof CEFR_LEVELS)[number];
export type WordStatus = "New" | "Learning" | "Familiar" | "Mastered";
export type Rating = "Again" | "Hard" | "Good" | "Easy";

export type Word = {
  id: number;
  word: string;
  translation: string;
  definition: string;
  example: string;
  level: CefrLevel;
  topic: string;
  source: string;
  notes: string;
  status: WordStatus;
  courseCode: string;
  ipa: string;
  dueAt: string;
  createdAt: string;
  updatedAt: string;
};

export type WordInput = {
  word: string;
  translation: string;
  definition: string;
  example: string;
  level: CefrLevel;
  topic: string;
  source: string;
  notes: string;
  ipa: string;
};

export type WordContext = {
  word: string;
  translation: string;
  definition: string;
  example: string;
  level: CefrLevel;
  topic: string;
  notes: string;
  source: string;
  provider: "groq" | "gemini" | "pollinations" | "dictionary";
  ipa: string;
};

export type AiStatus = {
  provider: "groq" | "gemini" | "pollinations" | "dictionary";
  ready: boolean;
  label: string;
};

export type Coverage = {
  key: string;
  total: number;
  mastered: number;
  due: number;
  newWords: number;
  hole: boolean;
};

export type Stats = {
  total: number;
  due: number;
  mastered: number;
  learning: number;
  familiar: number;
  newWords: number;
  masteryPercent: number;
  weak: number;
  levels: Coverage[];
  topics: Coverage[];
  focus: { level: CefrLevel; topic: string };
};

export type SharedWord = {
  word: string;
  translation: string;
  definition: string;
  example: string;
  level: CefrLevel;
  topic: string;
  ipa: string;
  alreadyKnown: boolean;
};

export type ShareDeck = {
  token: string;
  ownerName: string;
  ownerLevel: CefrLevel;
  mine: boolean;
  courseCode: string;
  courseName: string;
  wordCount: number;
  words: SharedWord[];
};

export type LessonResult = {
  added: number;
  words: Word[];
  level: CefrLevel;
  topic: string;
  source: "ai" | "bank";
};

export type Profile = {
  id: number;
  name: string;
  level: CefrLevel;
  avatar: string;
  courseCode: string;
  courseName: string;
  courseFlag: string;
  nativeLang: string;
  nativeLangName: string;
  streak: number;
  practiceToday: number;
  dailyGoal: number;
  wordCount: number;
  createdAt: string;
};

export type Course = {
  code: string;
  name: string;
  nativeName: string;
  flag: string;
  tagline: string;
  enrolled: boolean;
  current: boolean;
  wordCount: number;
  mastered: number;
  masteryPercent: number;
};

export type MistakeAttempt = {
  id: number;
  givenAnswer: string;
  expected: string;
  exerciseType: "flashcard" | "choice" | "translation" | "gap" | "listen";
  prompt: string;
  rating: string;
  createdAt: string;
};

export type WeakWord = Word & {
  missCount: number;
  lastMissedAt: string;
  attempts: MistakeAttempt[];
};

export type MistakeList = {
  words: WeakWord[];
  totalMistakes: number;
  thisWeek: number;
};

export type ExtractedWord = {
  word: string;
  excerpt: string;
  translation: string;
  alreadyKnown: boolean;
};

export type ExtractResult = {
  words: ExtractedWord[];
  source: "ai" | "text";
};

export type ImportResult = {
  added: number;
  skipped: number;
  words: Word[];
};

export type SuggestedWord = {
  word: string;
  translation: string;
  topic: string;
  alreadyKnown: boolean;
};

export type SuggestResult = {
  words: SuggestedWord[];
  level: CefrLevel;
  topic: string;
  source: "ai" | "bank";
};

export type AuthUser = {
  id: number;
  email: string;
  name: string;
  createdAt: string;
};

