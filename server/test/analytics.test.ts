import { describe, expect, it } from "vitest";
import { parseAttribution } from "../src/analytics.js";

describe("parseAttribution", () => {
  it("reads utm fields", () => {
    expect(
      parseAttribution({
        utm_source: "meetup",
        utm_medium: "qr",
        utm_campaign: "startup-2026",
      }),
    ).toEqual({
      source: "meetup",
      medium: "qr",
      campaign: "startup-2026",
    });
  });

  it("returns null when empty", () => {
    expect(parseAttribution({})).toBeNull();
    expect(parseAttribution(null)).toBeNull();
  });
});
