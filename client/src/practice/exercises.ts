import type { Word } from "../types";

export type ExerciseType = "flashcard" | "choice" | "translation" | "gap" | "listen";
export type PracticeMode = ExerciseType | "mixed" | "weak";

export type Exercise = {
  word: Word;
  type: ExerciseType;
  prompt: string;
  promptLabel: string;
  choices?: string[];
  audio?: string;
};

export const PRIMARY_PRACTICE_MODE: PracticeMode = "gap";

/** Shown below the main gap-fill entry on the practice picker. */
export const SECONDARY_PRACTICE_MODES: PracticeMode[] = [
  "flashcard",
  "choice",
  "translation",
  "listen",
  "mixed",
];

export const PRACTICE_MODES: { id: PracticeMode; title: string; blurb: string }[] = [
  { id: "gap", title: "Gap fill", blurb: "Restore the missing word in a natural sentence." },
  ...SECONDARY_PRACTICE_MODES.map((id) => {
    const meta: Record<PracticeMode, { title: string; blurb: string }> = {
      gap: { title: "", blurb: "" },
      flashcard: { title: "Flashcard", blurb: "See the word, recall the meaning, then reveal." },
      choice: { title: "Multiple choice", blurb: "Pick the word that matches the definition." },
      translation: { title: "Translation", blurb: "Read the translation and type the word." },
      listen: { title: "Listening", blurb: "Hear the word or sentence, then type what you heard." },
      mixed: { title: "Mixed", blurb: "Mostly gap fill, with other drills mixed in." },
      weak: { title: "Weak words", blurb: "" },
    };
    return { id, ...meta[id] };
  }),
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

const MIX_ORDER: ExerciseType[] = ["gap", "gap", "translation", "choice", "gap", "listen", "flashcard"];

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

/** First letters of a course word. Short words keep at least one letter hidden. */
export function wordHintPrefix(word: string) {
  const letters = [...word.trim()];
  if (letters.length < 2) return "";
  return letters.slice(0, Math.min(3, letters.length - 1)).join("");
}

export function formatWordHint(word: string) {
  const prefix = wordHintPrefix(word);
  return prefix ? `${prefix}…` : "";
}

export function buildSession(mode: PracticeMode, due: Word[], library: Word[]): Exercise[] {
  return due
    .map((word, index) => {
      if (mode === "mixed" || mode === "weak") {
        return firstAvailable(word, library, rotate(MIX_ORDER, index));
      }
      if (mode === "gap" || mode === "translation" || mode === "listen" || mode === "choice") {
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
      promptLabel: "practice.flashPrompt",
    };
  }

  if (type === "choice") {
    const prompt = choicePrompt(word);
    if (!prompt) return null;
    return {
      word,
      type,
      prompt,
      promptLabel: choicePromptLabel(word),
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
      promptLabel: word.translation ? "practice.typeCourseWord" : "practice.typeFromDef",
    };
  }

  if (type === "listen") {
    const lemma = word.word.trim();
    if (!lemma) return null;
    const sentence = word.example.trim();
    const inSentence = Boolean(sentence && blankExample(sentence, lemma));
    return {
      word,
      type,
      prompt: inSentence ? blankExample(sentence, lemma) || "" : "",
      promptLabel: inSentence ? "practice.listenSentence" : "practice.listenWord",
      audio: inSentence ? sentence : lemma,
    };
  }

  const prompt = blankExample(word.example, word.word);
  if (!prompt) return null;
  return {
    word,
    type,
    prompt,
    promptLabel: "practice.gapPrompt",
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

function choicePrompt(word: Word) {
  const definition = word.definition.trim();
  const translation = word.translation.trim();
  const example = word.example.trim();
  return definition || translation || example || "";
}

function choicePromptLabel(word: Word) {
  if (word.definition.trim()) return "practice.choiceFromDef";
  if (word.translation.trim()) return "practice.choiceCourseWord";
  return "practice.choiceFromExample";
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
