import { describe, expect, it } from "vitest";
import { nativeLangName, parseNativeLang } from "../src/languages.js";

describe("parseNativeLang", () => {
  it("accepts known codes and defaults to Russian", () => {
    expect(parseNativeLang("uk")).toBe("uk");
    expect(parseNativeLang("PL")).toBe("pl");
    expect(parseNativeLang("de")).toBe("ru");
    expect(parseNativeLang(undefined, "en")).toBe("en");
  });

  it("returns a display name", () => {
    expect(nativeLangName("pl")).toBe("Polish");
  });
});
