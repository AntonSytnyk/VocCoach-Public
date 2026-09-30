import { describe, expect, it } from "vitest";
import {
  filterVocab,
  filterVocabByTopic,
  highlightParts,
  normalizeSearch,
  unknownLemmas,
} from "../src/vocabSearch";
import type { Word } from "../src/types";

function word(partial: Partial<Word> & Pick<Word, "word">): Word {
  return {
    id: 1,
    translation: "",
    definition: "",
    example: "",
    level: "B2",
    topic: "",
    source: "",
    notes: "",
    status: "New",
    courseCode: "pl",
    ipa: "",
    dueAt: "",
    createdAt: "",
    updatedAt: "",
    ...partial,
  };
}

describe("normalizeSearch", () => {
  it("ignores case and Polish diacritics", () => {
    expect(normalizeSearch("  Przytłoczony ")).toBe("przytloczony");
  });
});

describe("filterVocab", () => {
  const library = [
    word({ id: 1, word: "przytłoczony", translation: "перегруженный", topic: "feelings" }),
    word({ id: 2, word: "deadline", translation: "срок", level: "B1", topic: "work" }),
  ];

  it("filters as the query is typed", () => {
    expect(filterVocab(library, "prz").map((item) => item.word)).toEqual(["przytłoczony"]);
    expect(filterVocab(library, "перег").map((item) => item.word)).toEqual(["przytłoczony"]);
    expect(filterVocab(library, "przytlocz").map((item) => item.word)).toEqual(["przytłoczony"]);
  });

  it("keeps the level filter", () => {
    expect(filterVocab(library, "", "B1")).toHaveLength(1);
    expect(filterVocab(library, "prz", "B1")).toHaveLength(0);
  });
});

describe("unknownLemmas", () => {
  const library = [word({ word: "przytłoczony" }), word({ id: 2, word: "deadline" })];

  it("keeps only lemmas missing from the deck", () => {
    expect(unknownLemmas(["przytłoczony", "aparat", "DEADLINE", "aparat"], library)).toEqual(["aparat"]);
  });
});

describe("filterVocabByTopic", () => {
  const library = [
    word({ id: 1, word: "delegation", translation: "делегирование", topic: "work" }),
    word({ id: 2, word: "overwhelmed", translation: "перегруженный", topic: "feelings" }),
    word({ id: 3, word: "apple", translation: "яблоко", topic: "everyday" }),
  ];

  it("matches tagged words and loose hints", () => {
    expect(filterVocabByTopic(library, "work").map((item) => item.word)).toEqual(["delegation"]);
    expect(filterVocabByTopic(library, "feelings").map((item) => item.word)).toEqual(["overwhelmed"]);
  });
});

describe("highlightParts", () => {
  it("marks the typed slice", () => {
    expect(highlightParts("przytłoczony", "tło")).toEqual([
      { text: "przy", hit: false },
      { text: "tło", hit: true },
      { text: "czony", hit: false },
    ]);
  });
});
