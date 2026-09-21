export type CefrLevel = "B1" | "B2" | "C1" | "C2";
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
  translation?: string;
  definition?: string;
  example?: string;
  level?: CefrLevel;
  topic?: string;
  source?: string;
  notes?: string;
  ipa?: string;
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
};
