import type { Word } from "../types";
import { courseLanguage } from "../courses";

export type ExerciseType = "flashcard" | "choice" | "translation" | "gap";
export type PracticeMode = ExerciseType | "mixed" | "weak";

export type Exercise = {
  word: Word;
  type: ExerciseType;
  prompt: string;
  promptLabel: string;
  choices?: string[];
};

export const PRACTICE_MODES: { id: PracticeMode; title: string; blurb: string }[] = [
  { id: "flashcard", title: "Flashcard", blurb: "See the word, recall the meaning, then reveal." },
  { id: "choice", title: "Multiple choice", blurb: "Pick the word that matches the definition." },
  { id: "translation", title: "Translation", blurb: "Read the translation and type the word." },
  { id: "gap", title: "Gap fill", blurb: "Restore the missing word in a natural sentence." },
  { id: "mixed", title: "Mixed", blurb: "Rotate choice, translation, gap fill and flashcards." },
];

const FALLBACK_DISTRACTORS: Record<string, string[]> = {
  en: [
    "resilient",
    "pragmatic",
    "ambiguous",
    "tentative",
    "feasible",
    "scarce",
    "inevitable",
    "subtle",
    "coherent",
    "obsolete",
    "compelling",
    "straightforward",
    "reluctant",
    "overwhelmed",
    "workload",
    "delegation",
  ],
  pl: [
    "odpowiedzialność",
    "niezależny",
    "doświadczenie",
    "możliwość",
    "środowisko",
    "wymagający",
    "przyjazny",
    "skuteczny",
    "oczywisty",
    "świadomy",
    "przytłoczony",
    "niechętny",
    "obciążenie",
    "delegowanie",
  ],
};

const MIX_ORDER: ExerciseType[] = ["choice", "translation", "gap", "flashcard"];

export function isPracticeMode(value: string | null): value is PracticeMode {
  return PRACTICE_MODES.some((mode) => mode.id === value) || value === "weak";
}

export function answersMatch(input: string, expected: string) {
  const actual = normalize(input);
  const gold = normalize(expected);
  if (!actual || !gold) return false;
  if (actual === gold) return true;
  return actual === gold.replace(/^(a|an|the)\s+/, "");
}

export function buildSession(mode: PracticeMode, due: Word[], library: Word[]): Exercise[] {
  return due
    .map((word, index) => {
      if (mode === "mixed" || mode === "weak") {
        return firstAvailable(word, library, rotate(MIX_ORDER, index));
      }
      if (mode === "gap" || mode === "translation") {
        return buildExercise(mode, word, library);
      }
      return buildExercise(mode, word, library) ?? buildExercise("flashcard", word, library);
    })
    .filter((item): item is Exercise => Boolean(item));
}

function firstAvailable(word: Word, library: Word[], preferred: ExerciseType[]) {
  for (const type of preferred) {
    const exercise = buildExercise(type, word, library);
    if (exercise) return exercise;
  }
  return buildExercise("flashcard", word, library);
}

function rotate(types: ExerciseType[], index: number) {
  return [...types.slice(index % types.length), ...types.slice(0, index % types.length)];
}

function buildExercise(type: ExerciseType, word: Word, library: Word[]): Exercise | null {
  if (type === "flashcard") {
    return {
      word,
      type,
      prompt: word.word,
      promptLabel: "Can you recall the meaning and use it in a sentence?",
    };
  }

  if (type === "choice") {
    const prompt = word.definition || word.translation;
    if (!prompt) return null;
    return {
      word,
      type,
      prompt,
      promptLabel: word.definition
        ? "Choose the word for this definition"
        : `Choose the ${courseLanguage(word.courseCode)} word`,
      choices: shuffle([word.word, ...distractors(word, library)]),
    };
  }

  if (type === "translation") {
    const prompt = word.translation || word.definition;
    if (!prompt) return null;
    return {
      word,
      type,
      prompt,
      promptLabel: word.translation
        ? `Type the ${courseLanguage(word.courseCode)} word`
        : "Type the word that matches this definition",
    };
  }

  const prompt = blankExample(word.example, word.word);
  if (!prompt) return null;
  return {
    word,
    type,
    prompt,
    promptLabel: "Fill in the missing word",
  };
}

export function blankExample(example: string, word: string) {
  const source = example.trim();
  if (!source || !word.trim()) return null;
  const escaped = word.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, "iu");
  if (!pattern.test(source)) return null;
  return source.replace(pattern, "_____");
}

function distractors(word: Word, library: Word[], count = 3) {
  const answer = normalize(word.word);
  const fromLibrary = shuffle(
    library
      .filter((item) => normalize(item.word) !== answer)
      .map((item) => item.word),
  );
  const extras = (FALLBACK_DISTRACTORS[word.courseCode] ?? FALLBACK_DISTRACTORS.en).filter(
    (item) => normalize(item) !== answer,
  );
  return uniqueKeepOrder([...fromLibrary, ...extras]).slice(0, count);
}

function uniqueKeepOrder(values: string[]) {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const key = normalize(value);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(value);
  }
  return result;
}

function shuffle<T>(items: T[]) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function normalize(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s'-]/gu, "")
    .replace(/\s+/g, " ");
}
