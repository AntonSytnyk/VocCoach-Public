import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { allowSuggest, parseLevel, parseTopic, rankPicks, suggestWords } from "../src/suggest.js";
import type { SuggestedWord } from "../src/suggest.js";

function pickWord(partial: Partial<SuggestedWord> & Pick<SuggestedWord, "word">): SuggestedWord {
  return {
    translation: "",
    topic: "travel",
    alreadyKnown: false,
    definition: "",
    example: "",
    why: "",
    recommended: false,
    ...partial,
  };
}

function aiResponse(words: { word: string; translation: string; topic: string }[]) {
  return {
    ok: true,
    json: async () => ({
      choices: [{ message: { content: JSON.stringify({ words }) } }],
    }),
  };
}

describe("parseLevel / parseTopic", () => {
  it("accepts CEFR and known topics only", () => {
    expect(parseLevel("A1")).toBe("A1");
    expect(parseLevel("z9", "B1")).toBe("B1");
    expect(parseTopic("Travel")).toBe("travel");
    expect(parseTopic("random")).toBe("");
  });
});

describe("allowSuggest", () => {
  it("rate-limits a profile inside the window", () => {
    const id = 81_001;
    for (let i = 0; i < 8; i += 1) expect(allowSuggest(id, 8, 60_000)).toBe(true);
    expect(allowSuggest(id, 8, 60_000)).toBe(false);
  });
});

describe("suggestWords", () => {
  beforeEach(() => {
    delete process.env.GROQ_API_KEY;
    delete process.env.GEMINI_API_KEY;
    delete process.env.GOOGLE_API_KEY;
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("falls back to same-topic bank words, not C2 news junk", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    const result = await suggestWords({
      courseCode: "pl",
      level: "C2",
      topic: "travel",
      knownWords: [],
      profileId: 81_101,
    });
    expect(result.source).toBe("bank");
    expect(result.topic).toBe("travel");
    expect(result.words.length).toBeGreaterThan(0);
    expect(result.words.every((item) => item.topic === "travel")).toBe(true);
    expect(result.words.map((item) => item.word)).not.toContain("niedostatek");
    expect(result.words.map((item) => item.word)).not.toContain("nieubłagany");
  });

  it("drops off-topic AI rows and uses the bank when too few travel words remain", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        aiResponse([
          { word: "niedostatek", translation: "brak", topic: "news" },
          { word: "nieubłagany", translation: "inexorable", topic: "news" },
          { word: "lotnisko", translation: "airport", topic: "travel" },
        ]),
      ),
    );
    const result = await suggestWords({
      courseCode: "pl",
      level: "A2",
      topic: "travel",
      knownWords: [],
      profileId: 81_102,
    });
    expect(result.source).toBe("bank");
    expect(result.words.every((item) => item.topic === "travel")).toBe(true);
  });

  it("keeps an on-topic AI list", async () => {
    const travel = ["bilet", "bagaż", "lotnisko", "pociąg", "hotel", "mapa", "peron", "dworzec"];
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        aiResponse(travel.map((word) => ({ word, translation: word, topic: "travel" }))),
      ),
    );
    const result = await suggestWords({
      courseCode: "pl",
      level: "A2",
      topic: "travel",
      knownWords: [],
      profileId: 81_103,
    });
    expect(result.source).toBe("ai");
    expect(result.words.map((item) => item.word).sort()).toEqual([...travel].sort());
  });

  it("marks known words but prefers unseen ones first", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    const result = await suggestWords({
      courseCode: "en",
      level: "A1",
      topic: "travel",
      knownWords: ["bus", "train"],
      profileId: 81_104,
    });
    const known = result.words.filter((item) => item.alreadyKnown).map((item) => item.word);
    const fresh = result.words.filter((item) => !item.alreadyKnown);
    expect(known.every((word) => ["bus", "train"].includes(word))).toBe(true);
    expect(fresh[0]?.alreadyKnown).not.toBe(true);
    expect(result.words.filter((item) => item.recommended).length).toBeLessThanOrEqual(5);
    expect(result.words.filter((item) => item.recommended).every((item) => !item.alreadyKnown)).toBe(true);
  });
});

describe("rankPicks", () => {
  it("skips known words and prefers ones with why + translation", () => {
    const picks = rankPicks([
      pickWord({ word: "bus", alreadyKnown: true, translation: "автобус", why: "already" }),
      pickWord({ word: "hotel", translation: "отель", why: "нужен в поездке", definition: "a place to stay" }),
      pickWord({ word: "map" }),
      pickWord({ word: "very long phrase here", translation: "фраза" }),
      pickWord({ word: "ticket", translation: "билет", why: "на вокзале" }),
      pickWord({ word: "train", translation: "поезд" }),
      pickWord({ word: "taxi", translation: "такси", why: "по городу" }),
      pickWord({ word: "luggage", translation: "багаж", why: "в аэропорту" }),
    ]);
    expect(picks.map((item) => item.word)).not.toContain("bus");
    expect(picks).toHaveLength(5);
    expect(picks[0]?.word).toBe("hotel");
    expect(picks.some((item) => item.word === "map")).toBe(false);
  });
});
