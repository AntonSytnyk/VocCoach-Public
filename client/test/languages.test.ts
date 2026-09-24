import { afterEach, describe, expect, it, vi } from "vitest";
import { detectBrowserLang, parseNativeLang } from "../src/languages";

describe("parseNativeLang", () => {
  it("reads the primary language tag only", () => {
    expect(parseNativeLang("uk-UA")).toBe("uk");
    expect(parseNativeLang("pl")).toBe("pl");
    expect(parseNativeLang("ru_RU")).toBe("ru");
    expect(parseNativeLang("de-DE")).toBe("en");
    expect(parseNativeLang(undefined, "pl")).toBe("pl");
  });
});

describe("detectBrowserLang", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("uses navigator.language, not leftover languages[]", () => {
    vi.stubGlobal("navigator", { language: "pl-PL", languages: ["uk-UA", "pl-PL"] });
    expect(detectBrowserLang()).toBe("pl");
  });

  it("falls back when there is no navigator", () => {
    vi.stubGlobal("navigator", undefined);
    expect(detectBrowserLang("en")).toBe("en");
  });
});
