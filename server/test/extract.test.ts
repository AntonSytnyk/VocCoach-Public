import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { allowExtract, extractWords } from "../src/extract.js";

const ENGLISH = `
The traveller waited at the airport after a long delay. The itinerary changed,
so the reservation and the luggage went to another destination overnight.
`.repeat(1);

const POLISH = `
Podczas podróży na lotnisko turysta zgubił bilet i ciężki bagaż. Na dworcu
czekał na peronie, bo opóźnienie pociągu było naprawdę ogromne tego ranka.
`;

describe("allowExtract", () => {
  it("rate-limits a profile inside the window", () => {
    const id = 82_001;
    for (let i = 0; i < 8; i += 1) expect(allowExtract(id, 8, 60_000)).toBe(true);
    expect(allowExtract(id, 8, 60_000)).toBe(false);
  });
});

describe("extractWords", () => {
  beforeEach(() => {
    delete process.env.GROQ_API_KEY;
    delete process.env.GEMINI_API_KEY;
    delete process.env.GOOGLE_API_KEY;
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("rejects short pastes", async () => {
    await expect(
      extractWords({ text: "too short", courseCode: "en", knownWords: [] }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it("falls back to heuristic English lemmas from the paste", async () => {
    const result = await extractWords({
      text: ENGLISH,
      courseCode: "en",
      knownWords: ["airport"],
    });
    expect(result.source).toBe("text");
    expect(result.words.length).toBeGreaterThan(0);
    expect(result.words.some((item) => item.word.toLowerCase() === "airport" && item.alreadyKnown)).toBe(
      true,
    );
    expect(result.words.some((item) => /itinerary|luggage|reservation|destination/i.test(item.word))).toBe(
      true,
    );
    expect(result.words.every((item) => ENGLISH.toLowerCase().includes(item.word.toLowerCase()))).toBe(
      true,
    );
  });

  it("extracts longer Polish content words and skips stop words", async () => {
    const result = await extractWords({ text: POLISH, courseCode: "pl", knownWords: [] });
    expect(result.source).toBe("text");
    const lemmas = result.words.map((item) => item.word.toLowerCase());
    expect(lemmas.some((word) => word.includes("lotnisk") || word.includes("bagaz") || word.includes("baga"))).toBe(
      true,
    );
    expect(lemmas).not.toContain("jest");
    expect(lemmas).not.toContain("się");
  });
});
