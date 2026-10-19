import { describe, expect, it } from "vitest";
import {
  answersMatch,
  autoRatingForCheckedAnswer,
  blankExample,
  buildSession,
  classifyAnswer,
  formatWordHint,
  isPracticeMode,
  remainingDailyQuota,
  wordHintPrefix,
} from "../src/practice/exercises";
import type { Word } from "../src/types";

function word(partial: Partial<Word> & Pick<Word, "word">): Word {
  return {
    id: 1,
    translation: "перевод",
    definition: "a definition",
    example: `I felt completely ${partial.word} at work.`,
    level: "B2",
    topic: "feelings",
    source: "test",
    notes: "",
    status: "Learning",
    courseCode: "en",
    ipa: "",
    dueAt: "2026-01-01T00:00:00.000Z",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...partial,
  };
}

describe("wordHintPrefix", () => {
  it("reveals one more letter per level", () => {
    expect(wordHintPrefix("przytłoczony", 1)).toBe("p");
    expect(wordHintPrefix("przytłoczony", 3)).toBe("prz");
    expect(formatWordHint("przytłoczony", 3)).toBe("prz…");
  });

  it("keeps at least one letter hidden on short words", () => {
    expect(wordHintPrefix("ab", 1)).toBe("a");
    expect(wordHintPrefix("cat", 1)).toBe("c");
    expect(wordHintPrefix("cat", 2)).toBe("ca");
    expect(wordHintPrefix("a", 1)).toBe("");
    expect(formatWordHint("a", 1)).toBe("");
  });

  it("counts unicode letters, not bytes", () => {
    expect(wordHintPrefix("żółć", 2)).toBe("żó");
  });
});

describe("answersMatch", () => {
  it("ignores case, extra spaces and articles", () => {
    expect(answersMatch("  Overwhelmed ", "overwhelmed")).toBe(true);
    expect(answersMatch("house", "the house")).toBe(true);
    expect(answersMatch("hotel", "a hotel")).toBe(true);
    expect(answersMatch("wrong", "overwhelmed")).toBe(false);
    expect(answersMatch("", "word")).toBe(false);
  });

  it("accepts a single-letter typo on longer words", () => {
    expect(classifyAnswer("reliabel", "reliable")).toBe("typo");
    expect(autoRatingForCheckedAnswer("typo", 0, false)).toBe("Hard");
  });
});

describe("blankExample", () => {
  it("blanks a Polish lemma without eating neighbouring letters", () => {
    expect(blankExample("Czułem się całkowicie przytłoczony ilością pracy.", "przytłoczony")).toBe(
      "Czułem się całkowicie _____ ilością pracy.",
    );
  });

  it("blanks inflected target forms", () => {
    expect(blankExample("They decided to leave early.", "decided")).toBe("They _____ to leave early.");
  });

  it("does not blank a prefix inside another word", () => {
    expect(blankExample("The workplace was quiet.", "work")).toBeNull();
  });

  it("returns null when the example does not contain the word", () => {
    expect(blankExample("Nothing here.", "przytłoczony")).toBeNull();
  });
});

describe("isPracticeMode", () => {
  it("accepts current modes and rejects the removed lesson mode", () => {
    expect(isPracticeMode("gap")).toBe(true);
    expect(isPracticeMode("lesson")).toBe(true);
    expect(isPracticeMode("weak")).toBe(true);
    expect(isPracticeMode("removed-mode")).toBe(false);
    expect(isPracticeMode(null)).toBe(false);
  });
});

describe("buildSession", () => {
  const overwhelmed = word({ word: "overwhelmed" });
  const deadline = word({
    id: 2,
    word: "deadline",
    translation: "срок",
    definition: "the time when work must be finished",
    example: "The deadline is Friday.",
    topic: "work",
  });
  const library = [overwhelmed, deadline];

  it("builds a gap from the example sentence", () => {
    const [exercise] = buildSession("gap", [overwhelmed], library);
    expect(exercise?.type).toBe("gap");
    expect(exercise?.prompt).toBe("I felt completely _____ at work.");
  });

  it("drops a gap when the example does not contain the word", () => {
    const orphan = word({ word: "itinerary", example: "No match in this sentence." });
    expect(buildSession("gap", [orphan], [orphan])).toEqual([]);
  });

  it("builds a translation prompt from the native gloss", () => {
    const [exercise] = buildSession("translation", [overwhelmed], library);
    expect(exercise?.type).toBe("translation");
    expect(exercise?.prompt).toBe("перевод");
    expect(exercise?.promptLabel).toBe("practice.typeCourseWord");
  });

  it("uses the sentence as listen audio when the lemma is in the example", () => {
    const [exercise] = buildSession("listen", [overwhelmed], library);
    expect(exercise?.type).toBe("listen");
    expect(exercise?.audio).toBe("I felt completely overwhelmed at work.");
    expect(exercise?.prompt).toContain("_____");
  });

  it("puts the answer among unique multiple-choice options", () => {
    const [exercise] = buildSession("choice", [overwhelmed], library);
    expect(exercise?.choices).toHaveLength(4);
    expect(exercise?.choices).toContain("overwhelmed");
    expect(new Set(exercise?.choices).size).toBe(4);
  });

  it("skips choice when there is no prompt text", () => {
    const bare = word({ word: "bare", translation: "", definition: "", example: "" });
    expect(buildSession("choice", [bare], [bare])).toEqual([]);
  });

  it("uses the example sentence as a choice prompt when gloss is missing", () => {
    const bare = word({
      word: "feasible",
      translation: "",
      definition: "",
      example: "The plan looks feasible on paper.",
    });
    const [exercise] = buildSession("choice", [bare], [bare]);
    expect(exercise?.type).toBe("choice");
    expect(exercise?.prompt).toBe("The plan looks feasible on paper.");
    expect(exercise?.promptLabel).toBe("practice.choiceFromExample");
  });

  it("builds lesson sessions as gap-fill only", () => {
    const session = buildSession("lesson", [overwhelmed, deadline], library);
    expect(session.length).toBe(2);
    expect(session.every((item) => item.type === "gap")).toBe(true);
  });

  it("caps the session to the remaining daily quota", () => {
    expect(buildSession("lesson", [overwhelmed, deadline], library, { limit: 1 })).toHaveLength(1);
    expect(remainingDailyQuota(11, 10)).toBe(0);
    expect(remainingDailyQuota(7, 10)).toBe(3);
  });
});
