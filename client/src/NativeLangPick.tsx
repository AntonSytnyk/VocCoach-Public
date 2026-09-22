import { NATIVE_LANGS, type NativeLang } from "./languages";

export function NativeLangPick({
  value,
  onChange,
}: {
  value: string;
  onChange: (code: NativeLang) => void;
}) {
  return (
    <div className="lang-pick">
      {NATIVE_LANGS.map((lang) => (
        <button
          key={lang.code}
          type="button"
          className={`course-pick-btn${value === lang.code ? " selected" : ""}`}
          onClick={() => onChange(lang.code)}
        >
          <strong>{lang.nativeName}</strong>
          <span className="muted small">{lang.name}</span>
        </button>
      ))}
    </div>
  );
}
