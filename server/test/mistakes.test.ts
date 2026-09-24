import { describe, expect, it } from "vitest";
import { shouldRecordMistake } from "../src/mistakes.js";

describe("shouldRecordMistake", () => {
  it("records Again even when the typed answer was accepted", () => {
    expect(
      shouldRecordMistake({
        rating: "Again",
        correct: true,
        answer: "almost",
        exerciseType: "gap",
        prompt: "___",
      }),
    ).toBe(true);
  });

  it("records a wrong answer on any rating", () => {
    expect(
      shouldRecordMistake({
        rating: "Good",
        correct: false,
        answer: "wrong",
        exerciseType: "choice",
        prompt: "pick",
      }),
    ).toBe(true);
  });

  it("skips a correct Good/Easy/Hard review", () => {
    expect(
      shouldRecordMistake({
        rating: "Easy",
        correct: true,
        answer: "overwhelmed",
        exerciseType: "translation",
        prompt: "перевод",
      }),
    ).toBe(false);
  });
});
