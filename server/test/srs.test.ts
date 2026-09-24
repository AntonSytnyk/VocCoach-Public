import { describe, expect, it } from "vitest";
import { RATINGS, scheduleReview } from "../src/srs.js";

describe("scheduleReview", () => {
  const from = new Date("2026-09-24T12:00:00.000Z");

  it("maps each rating to status and interval", () => {
    expect(scheduleReview("Again", from)).toEqual({
      status: "Learning",
      dueAt: new Date("2026-09-24T12:00:00.000Z"),
    });
    expect(scheduleReview("Hard", from)).toEqual({
      status: "Learning",
      dueAt: new Date("2026-09-26T12:00:00.000Z"),
    });
    expect(scheduleReview("Good", from)).toEqual({
      status: "Familiar",
      dueAt: new Date("2026-09-29T12:00:00.000Z"),
    });
    expect(scheduleReview("Easy", from)).toEqual({
      status: "Mastered",
      dueAt: new Date("2026-10-08T12:00:00.000Z"),
    });
  });

  it("exposes the four ratings the UI sends", () => {
    expect(RATINGS).toEqual(["Again", "Hard", "Good", "Easy"]);
  });
});
