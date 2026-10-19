import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api";
import { useT } from "../../i18n";
import { nativeLangMeta } from "../../languages";
import { useProfile } from "../../profile";
import { SpeakButton } from "../../speak";
import TopicPick from "../TopicPick";
import { CEFR_LEVELS, type WordContextInput, type WordInput } from "../../types";

const empty: WordInput = {
  word: "",
  translation: "",
  definition: "",
  example: "",
  level: "B2",
  topic: "",
  source: "",
  notes: "",
  ipa: "",
};

export default function AddWordTab() {
  const { t } = useT();
  const { current } = useProfile();
  const navigate = useNavigate();
  const [form, setForm] = useState<WordInput>({ ...empty, level: current?.level ?? "B2" });
  const [error, setError] = useState("");
  const [enriching, setEnriching] = useState(false);
  const [saving, setSaving] = useState(false);
  const enrichingRef = useRef(false);
  const [contextDrafts, setContextDrafts] = useState<WordContextInput[]>([]);
  const [selectedContexts, setSelectedContexts] = useState<Record<number, boolean>>({});
  const [ownSentence, setOwnSentence] = useState("");
  const [found, setFound] = useState(false);

  useEffect(() => {
    setForm((f) => ({ ...f, level: current?.level ?? "B2" }));
  }, [current?.level]);

  function update<K extends keyof WordInput>(key: K, value: WordInput[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function updateContext(index: number, patch: Partial<WordContextInput>) {
    setContextDrafts((rows) =>
      rows.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    );
    if (patch.sentence !== undefined && index === 0) {
      update("example", patch.sentence);
    }
  }

  async function findContexts() {
    const word = form.word.trim();
    if (!word || enrichingRef.current) return;
    setError("");
    enrichingRef.current = true;
    setEnriching(true);
    try {
      const context = await api.enrichWord({ word, level: form.level });
      setForm((current) => ({
        ...current,
        word: current.word.trim() || context.word,
        translation: context.translation || current.translation,
        definition: context.definition || current.definition,
        example: context.example || current.example,
        level: context.level || current.level,
        topic: context.topic || current.topic,
        ipa: context.ipa || current.ipa,
        source: current.source || context.source,
      }));
      if (context.example.trim()) {
        setContextDrafts((rows) => {
          const next = [
            ...rows,
            {
              sentence: context.example,
              targetForm: context.word,
              translation: context.translation,
              source: "ai" as const,
            },
          ];
          setSelectedContexts((picked) => ({ ...picked, [next.length - 1]: true }));
          return next;
        });
      }
      setFound(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("add.findError"));
    } finally {
      enrichingRef.current = false;
      setEnriching(false);
    }
  }

  async function saveWord() {
    setError("");
    setSaving(true);
    try {
      const contexts = contextDrafts.filter((_, index) => selectedContexts[index]);
      if (ownSentence.trim()) {
        contexts.push({
          sentence: ownSentence.trim(),
          targetForm: form.word.trim(),
          translation: form.translation,
          source: "user",
        });
      }
      await api.createWord({ ...form, contexts });
      navigate("/vocabulary");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("add.saveError"));
    } finally {
      setSaving(false);
    }
  }

  const native = nativeLangMeta(current?.nativeLang);
  const placeholder =
    current?.courseCode === "pl" ? t("add.wordPlaceholderPl") : t("add.wordPlaceholder");

  return (
    <div className="add-tab-stack">
      <section className="card">
        <label className="f" htmlFor="add-new-word">{t("add.fieldWord")}</label>
        <div className="add-row">
          <input
            id="add-new-word"
            className="field"
            value={form.word}
            onChange={(e) => {
              setFound(false);
              update("word", e.target.value);
            }}
            placeholder={placeholder}
            autoComplete="off"
            autoCapitalize="none"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void findContexts();
              }
            }}
          />
          <button
            type="button"
            className="button primary add-row__btn"
            disabled={enriching || !form.word.trim()}
            onClick={() => void findContexts()}
          >
            ✨ {enriching ? t("word.adding") : t("add.findContexts")}
          </button>
        </div>
        <p className="hint">{t("add.fieldHint")}</p>
      </section>

      {error ? <p className="error">{error}</p> : null}

      {enriching ? (
        <section className="card add-skeleton">
          <div className="skeleton" style={{ width: "40%", height: 26 }} />
          <div className="skeleton" style={{ width: "70%" }} />
          <div className="skeleton" />
        </section>
      ) : null}

      {found && !enriching ? (
        <section className="card">
          <div className="sheet-h">
            <SpeakButton text={form.word} courseCode={current?.courseCode} />
            <div>
              <h2>{form.word}</h2>
              {form.ipa ? <div className="ipa">{form.ipa}</div> : null}
            </div>
            <span className="tag">{form.level}</span>
          </div>

          <label className="f" htmlFor="add-tr">{t("word.translation", { lang: native.nativeName })}</label>
          <input
            id="add-tr"
            className="field"
            value={form.translation}
            onChange={(e) => update("translation", e.target.value)}
          />

          <div className="ctx-label">
            {t("add.contextsLabel")}{" "}
            <span className="muted">{t("add.contextsPickCount")}</span>
          </div>
          <div className="stack">
            {contextDrafts.map((ctx, index) => (
              <div key={index} className="ctx-pick">
                <input
                  type="checkbox"
                  checked={Boolean(selectedContexts[index])}
                  onChange={(e) =>
                    setSelectedContexts((picked) => ({ ...picked, [index]: e.target.checked }))
                  }
                  aria-label={t("add.contextsLabel")}
                />
                <div className="ctx-pick__body">
                  <textarea
                    className="ctx-pick__sentence"
                    rows={2}
                    value={ctx.sentence}
                    onChange={(e) => updateContext(index, { sentence: e.target.value })}
                  />
                  <input
                    className="ctx-pick__translation"
                    value={ctx.translation ?? ""}
                    onChange={(e) => updateContext(index, { translation: e.target.value })}
                    placeholder={t("word.translation", { lang: native.nativeName })}
                  />
                </div>
              </div>
            ))}
            <label className="ctx-pick ctx-pick--own">
              <span className="ctx-pick__own-title">{t("add.ownContext")}</span>
              <textarea
                className="field"
                rows={2}
                value={ownSentence}
                onChange={(e) => setOwnSentence(e.target.value)}
                placeholder={t("add.ownContextPlaceholder")}
              />
            </label>
          </div>

          <details className="add-details">
            <summary>{t("add.extraSummary")}</summary>
            <div className="lv-row">
              {CEFR_LEVELS.map((level) => (
                <button
                  key={level}
                  type="button"
                  className={form.level === level ? "on" : undefined}
                  onClick={() => update("level", level)}
                >
                  {level}
                </button>
              ))}
            </div>
            <TopicPick allowCustom value={form.topic} onChange={(topic) => update("topic", topic)} />
            <input
              className="field"
              value={form.notes}
              onChange={(e) => update("notes", e.target.value)}
              placeholder={t("add.notesPlaceholder")}
            />
          </details>

          <button
            type="button"
            className="button primary wide"
            disabled={saving}
            onClick={() => void saveWord()}
          >
            {saving ? t("add.saving") : t("add.saveWord")}
          </button>
        </section>
      ) : null}
    </div>
  );
}
