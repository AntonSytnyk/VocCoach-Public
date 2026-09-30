import { describe, expect, it } from "vitest";
import { pickWordsHeuristic, resolveTopicKey } from "../src/topicPick.js";
import type { Word } from "../src/types.js";

function word(partial: Partial<Word> & Pick<Word, "word">): Word {
  return {
    id: partial.id ?? 1,
    translation: "",
    definition: "",
    example: "",
    level: "B2",
    topic: "",
    source: "",
    notes: "",
    status: "New",
    courseCode: "en",
    ipa: "",
    dueAt: "",
    createdAt: "",
    updatedAt: "",
    ...partial,
  };
}

describe("resolveTopicKey", () => {
  it("maps localized labels to canonical topics", () => {
    expect(resolveTopicKey("Путешествия")).toBe("travel");
    expect(resolveTopicKey("Работа")).toBe("work");
  });
});

describe("pickWordsHeuristic", () => {
  it("keeps words tagged or related to the topic", () => {
    const library = [
      word({ id: 1, word: "delegation", topic: "work" }),
      word({ id: 2, word: "apple", topic: "everyday" }),
      word({ id: 3, word: "hotel", topic: "travel" }),
    ];
    expect(pickWordsHeuristic(library, "work")).toEqual([1]);
    expect(pickWordsHeuristic(library, "Путешествия")).toEqual([3]);
  });
});
