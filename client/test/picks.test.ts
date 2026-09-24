import { describe, expect, it } from "vitest";
import { markPicks, rankFreshPicks } from "../src/picks";

describe("rankFreshPicks", () => {
  it("skips known words and prefers a short useful lemma", () => {
    const picks = rankFreshPicks([
      { word: "the", alreadyKnown: true, translation: "артикль", excerpt: "the team" },
      { word: "resilient", translation: "устойчивый", excerpt: "remained resilient" },
      { word: "ok" },
      { word: "careful delegation", translation: "делегирование" },
      { word: "deadline", translation: "срок", excerpt: "made the deadline" },
      { word: "pragmatic", translation: "практичный", excerpt: "pragmatic" },
      { word: "workload", translation: "нагрузка", excerpt: "The workload" },
      { word: "ambiguous", translation: "неоднозначный" },
    ]);
    expect(picks.map((item) => item.word)).not.toContain("the");
    expect(picks).toHaveLength(5);
    expect(picks[0]?.word).toBe("resilient");
    expect(picks.some((item) => item.word === "ok")).toBe(false);
  });
});

describe("markPicks", () => {
  it("flags only the chosen lemmas", () => {
    const marked = markPicks(
      [{ word: "hotel" }, { word: "map" }],
      [{ word: "Hotel" }],
    );
    expect(marked[0]?.recommended).toBe(true);
    expect(marked[1]?.recommended).toBe(false);
  });
});
