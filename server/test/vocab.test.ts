import { describe, expect, it } from "vitest";
import { courseMeta, parseCourseCode } from "../src/vocab.js";

describe("parseCourseCode", () => {
  it("accepts English and Polish and falls back to English", () => {
    expect(parseCourseCode("pl")).toBe("pl");
    expect(parseCourseCode("EN")).toBe("en");
    expect(parseCourseCode("de", "pl")).toBe("pl");
  });

  it("returns course metadata", () => {
    expect(courseMeta("pl").nativeName).toBe("Polski");
    expect(courseMeta("xx").code).toBe("en");
  });
});
