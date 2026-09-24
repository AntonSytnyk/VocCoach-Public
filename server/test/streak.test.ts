import { describe, expect, it } from "vitest";
import { dateOnly, utcToday, utcYesterday } from "../src/streak.js";

describe("streak dates", () => {
  it("normalizes Date and ISO strings to UTC YYYY-MM-DD", () => {
    expect(dateOnly(new Date("2026-09-24T23:15:00.000Z"))).toBe("2026-09-24");
    expect(dateOnly("2026-09-24T08:00:00.000Z")).toBe("2026-09-24");
    expect(dateOnly(null)).toBe("");
  });

  it("keeps today and yesterday one calendar day apart", () => {
    const today = utcToday();
    const yesterday = utcYesterday();
    expect(today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const next = new Date(`${yesterday}T00:00:00.000Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    expect(next.toISOString().slice(0, 10)).toBe(today);
  });
});
