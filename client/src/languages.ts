export const NATIVE_LANGS = [
  { code: "ru", name: "Russian", nativeName: "Русский", example: "устойчивый" },
  { code: "uk", name: "Ukrainian", nativeName: "Українська", example: "стійкий" },
  { code: "pl", name: "Polish", nativeName: "Polski", example: "zrównoważony" },
  { code: "en", name: "English", nativeName: "English", example: "sustainable" },
] as const;

export type NativeLang = (typeof NATIVE_LANGS)[number]["code"];

export function parseNativeLang(value: unknown, fallback: NativeLang = "en"): NativeLang {
  const short = String(value ?? "").trim().toLowerCase().split(/[-_]/)[0];
  return NATIVE_LANGS.some((item) => item.code === short) ? (short as NativeLang) : fallback;
}

export function detectBrowserLang(fallback: NativeLang = "en"): NativeLang {
  if (typeof navigator === "undefined") return fallback;
  const candidates = [...(navigator.languages ?? []), navigator.language];
  for (const raw of candidates) {
    const short = String(raw ?? "").trim().toLowerCase().split(/[-_]/)[0];
    if (NATIVE_LANGS.some((item) => item.code === short)) return short as NativeLang;
  }
  return fallback;
}

export function nativeLangMeta(code?: string) {
  return NATIVE_LANGS.find((item) => item.code === parseNativeLang(code)) ?? NATIVE_LANGS[0];
}
