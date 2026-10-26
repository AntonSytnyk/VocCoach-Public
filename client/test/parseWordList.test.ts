import { describe, expect, it } from "vitest";
import { parseWordList } from "../src/parseWordList";

describe("parseWordList", () => {
  it("keeps a single phrase intact", () => {
    expect(parseWordList("take into account")).toEqual(["take into account"]);
  });

  it("splits a comma list on one line", () => {
    expect(parseWordList("commute, resilient, deadline")).toEqual([
      "commute",
      "resilient",
      "deadline",
    ]);
  });

  it("uses one item per line and dedupes", () => {
    expect(parseWordList("zagadnienie\ncommute\nzagadnienie")).toEqual(["zagadnienie", "commute"]);
  });

  it("strips bullets and quotes", () => {
    expect(parseWordList('- "resilient"\n• pragmatic')).toEqual(["resilient", "pragmatic"]);
  });

  it("respects the limit", () => {
    expect(parseWordList("a, b, c, d", 2)).toEqual(["a", "b"]);
  });
});
