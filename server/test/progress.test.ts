import { describe, expect, it } from "vitest";
import { pickFocus } from "../src/progress.js";

function cell(level: string, topic: string, total: number) {
  return { level, topic, total, mastered: 0, due: 0, new_words: 0 };
}

describe("pickFocus", () => {
  it("picks the thinnest topic at the profile level", () => {
    expect(
      pickFocus(
        [
          cell("B2", "work", 10),
          cell("B2", "travel", 1),
          cell("B2", "feelings", 8),
          cell("B2", "everyday", 6),
          cell("B2", "study", 4),
          cell("B2", "news", 5),
          cell("A1", "travel", 0),
        ],
        "B2",
      ),
    ).toEqual({ level: "B2", topic: "travel" });
  });

  it("honours an explicit level and topic", () => {
    expect(pickFocus([], "B2", "A1", "news")).toEqual({ level: "A1", topic: "news" });
  });

  it("ignores an unknown topic and uses the hole instead", () => {
    expect(
      pickFocus(
        [
          cell("C1", "work", 8),
          cell("C1", "travel", 8),
          cell("C1", "feelings", 0),
          cell("C1", "everyday", 8),
          cell("C1", "study", 8),
          cell("C1", "news", 8),
        ],
        "C1",
        undefined,
        "nope",
      ),
    ).toEqual({
      level: "C1",
      topic: "feelings",
    });
  });
});
