import { describe, expect, it } from "vitest";
import { mapContextRow, contextsMastered } from "../src/wordContexts.js";

describe("wordContexts", () => {
  it("maps DB rows to API shape", () => {
    const mapped = mapContextRow({
      id: 3,
      word_id: 9,
      sentence: "She felt overwhelmed.",
      target_form: "overwhelmed",
      translation: "перегружена",
      source: "ai",
      last_shown_at: null,
      recalled_at: null,
      created_at: new Date("2026-01-01"),
    });
    expect(mapped.targetForm).toBe("overwhelmed");
    expect(mapped.source).toBe("ai");
  });

  it("counts recalled contexts", () => {
    const n = contextsMastered([
      {
        id: 1,
        sentence: "a",
        targetForm: "a",
        translation: "",
        source: "user",
        lastShownAt: null,
        recalledAt: "2026-01-02T00:00:00.000Z",
      },
      {
        id: 2,
        sentence: "b",
        targetForm: "b",
        translation: "",
        source: "user",
        lastShownAt: null,
        recalledAt: null,
      },
    ]);
    expect(n).toBe(1);
  });
});
