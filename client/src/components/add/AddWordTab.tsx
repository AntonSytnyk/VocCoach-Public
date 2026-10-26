import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api";
import { useT } from "../../i18n";
import { nativeLangMeta } from "../../languages";
import { parseWordList } from "../../parseWordList";
import { useProfile } from "../../profile";
import { SpeakButton } from "../../speak";
import TopicPick from "../TopicPick";
import { CEFR_LEVELS, type CefrLevel, type WordContextInput, type WordInput } from "../../types";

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

type BatchDraft = {
  key: string;
  word: string;
  translation: string;
  definition: string;
  example: string;
  level: CefrLevel;
  topic: string;
  ipa: string;
  selected: boolean;
  error?: string;
};

export default function AddWordTab() {
  const { t } = useT();
  const { current, refresh } = useProfile();
  const navigate = useNavigate();
  const [rawInput, setRawInput] = useState("");
  const [form, setForm] = useState<WordInput>({ ...empty, level: current?.level ?? "B2" });
  const [error, setError] = useState("");
  const [enriching, setEnriching] = useState(false);
  const [enrichProgress, setEnrichProgress] = useState<{ done: number; total: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const enrichingRef = useRef(false);
  const [contextDrafts, setContextDrafts] = useState<WordContextInput[]>([]);
  const [selectedContexts, setSelectedContexts] = useState<Record<number, boolean>>({});
  const [ownSentence, setOwnSentence] = useState("");
  const [found, setFound] = useState(false);
  const [batchDrafts, setBatchDrafts] = useState<BatchDraft[] | null>(null);

  useEffect(() => {
    setForm((f) => ({ ...f, level: current?.level ?? "B2" }));
  }, [current?.level]);

  function update<K extends keyof WordInput>(key: K, value: WordInput[K]) {
    setForm((currentForm) => ({ ...currentForm, [key]: value }));
  }

  function updateContext(index: number, patch: Partial<WordContextInput>) {
    setContextDrafts((rows) =>
      rows.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    );
    if (patch.sentence !== undefined && index === 0) {
      update("example", patch.sentence);
    }
  }

  function updateBatch(index: number, patch: Partial<BatchDraft>) {
    setBatchDrafts((rows) =>
      rows ? rows.map((row, i) => (i === index ? { ...row, ...patch } : row)) : rows,
    );
  }

  async function findContexts() {
    const items = parseWordList(rawInput);
    if (!items.length || enrichingRef.current) return;
    setError("");
    setBatchDrafts(null);
    setFound(false);
    setContextDrafts([]);
    setSelectedContexts({});
    setOwnSentence("");
    enrichingRef.current = true;
    setEnriching(true);

    try {
      if (items.length === 1) {
        const word = items[0];
        const context = await api.enrichWord({ word, level: form.level });
        setForm((currentForm) => ({
          ...currentForm,
          word: context.word || word,
          translation: context.translation || currentForm.translation,
          definition: context.definition || currentForm.definition,
          example: context.example || currentForm.example,
          level: context.level || currentForm.level,
          topic: context.topic || currentForm.topic,
          ipa: context.ipa || currentForm.ipa,
          source: currentForm.source || context.source,
        }));
        if (context.example.trim()) {
          setContextDrafts([
            {
              sentence: context.example,
              targetForm: context.word || word,
              translation: context.translation,
              source: "ai",
            },
          ]);
          setSelectedContexts({ 0: true });
        }
        setFound(true);
        return;
      }

      setEnrichProgress({ done: 0, total: items.length });
      const drafts: BatchDraft[] = [];
      for (let i = 0; i < items.length; i += 1) {
        const word = items[i];
        try {
          const context = await api.enrichWord({ word, level: form.level });
          drafts.push({
            key: `${word}-${i}`,
            word: context.word || word,
            translation: context.translation || "",
            definition: context.definition || "",
            example: context.example || "",
            level: context.level || form.level,
            topic: context.topic || "",
            ipa: context.ipa || "",
            selected: true,
          });
        } catch (err) {
          drafts.push({
            key: `${word}-${i}`,
            word,
            translation: "",
            definition: "",
            example: "",
            level: form.level,
            topic: "",
            ipa: "",
            selected: true,
            error: err instanceof Error ? err.message : t("add.findError"),
          });
        }
        setEnrichProgress({ done: i + 1, total: items.length });
      }
      setBatchDrafts(drafts);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("add.findError"));
    } finally {
      enrichingRef.current = false;
      setEnriching(false);
      setEnrichProgress(null);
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
      await refresh();
      navigate("/vocabulary");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("add.saveError"));
    } finally {
      setSaving(false);
    }
  }

  async function saveBatch() {
    const chosen = (batchDrafts ?? []).filter((row) => row.selected && row.word.trim());
    if (!chosen.length) return;
    setError("");
    setSaving(true);
    try {
      for (const row of chosen) {
        await api.createWord({
          word: row.word.trim(),
          translation: row.translation,
          definition: row.definition,
          example: row.example,
          level: row.level,
          topic: row.topic,
          source: "Manual",
          notes: "",
          ipa: row.ipa,
          contexts: row.example.trim()
            ? [
                {
                  sentence: row.example.trim(),
                  targetForm: row.word.trim(),
                  translation: row.translation,
                  source: "ai",
                },
              ]
            : undefined,
        });
      }
      await refresh();
      navigate("/vocabulary");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("add.saveError"));
    } finally {
      setSaving(false);
    }
  }

  const native = nativeLangMeta(current?.nativeLang);
  const parsedCount = parseWordList(rawInput).length;
  const placeholder =
    current?.courseCode === "pl" ? t("add.wordPlaceholderPl") : t("add.wordPlaceholder");
  const batchSelected = (batchDrafts ?? []).filter((row) => row.selected).length;

  return (
    <div className="add-tab-stack">
      <section className="card">
        <label className="f" htmlFor="add-new-word">{t("add.fieldWord")}</label>
        <div className="add-row add-row--stack">
          <textarea
            id="add-new-word"
            className="field add-words-input"
            rows={3}
            value={rawInput}
            onChange={(e) => {
              setFound(false);
              setBatchDrafts(null);
              setRawInput(e.target.value);
              const items = parseWordList(e.target.value);
              if (items.length === 1) update("word", items[0]);
              else if (!items.length) update("word", "");
            }}
            placeholder={placeholder}
            autoComplete="off"
            autoCapitalize="none"
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                void findContexts();
              }
            }}
          />
          <button
            type="button"
            className="button primary add-row__btn"
            disabled={enriching || parsedCount === 0}
            onClick={() => void findContexts()}
          >
            ✨{" "}
            {enriching
              ? enrichProgress
                ? t("add.enrichProgress", enrichProgress)
                : t("word.adding")
              : parsedCount > 1
                ? t("add.findContextsMany", { n: parsedCount })
                : t("add.findContexts")}
          </button>
        </div>
        <p className="hint">{t("add.fieldHintMulti")}</p>
      </section>

      {error ? <p className="error">{error}</p> : null}

      {enriching ? (
        <section className="card add-skeleton">
          <div className="skeleton" style={{ width: "40%", height: 26 }} />
          <div className="skeleton" style={{ width: "70%" }} />
          <div className="skeleton" />
          {enrichProgress ? (
            <p className="muted small">
              {t("add.enrichProgress", enrichProgress)}
            </p>
          ) : null}
        </section>
      ) : null}

      {batchDrafts && !enriching ? (
        <section className="card">
          <div className="ctx-label">
            {t("add.batchTitle", { n: batchDrafts.length })}{" "}
            <span className="muted">{t("add.batchPickHint")}</span>
          </div>
          <div className="stack">
            {batchDrafts.map((row, index) => (
              <div key={row.key} className={`ctx-pick${row.error ? " ctx-pick--error" : ""}`}>
                <input
                  type="checkbox"
                  checked={row.selected}
                  onChange={(e) => updateBatch(index, { selected: e.target.checked })}
                  aria-label={row.word}
                />
                <div className="ctx-pick__body">
                  <input
                    className="ctx-pick__sentence"
                    value={row.word}
                    onChange={(e) => updateBatch(index, { word: e.target.value })}
                  />
                  <input
                    className="ctx-pick__translation"
                    value={row.translation}
                    onChange={(e) => updateBatch(index, { translation: e.target.value })}
                    placeholder={t("word.translation", { lang: native.nativeName })}
                  />
                  {row.example ? (
                    <textarea
                      className="ctx-pick__sentence ctx-pick__example"
                      rows={2}
                      value={row.example}
                      onChange={(e) => updateBatch(index, { example: e.target.value })}
                    />
                  ) : null}
                  {row.error ? <p className="error small">{row.error}</p> : null}
                </div>
              </div>
            ))}
          </div>
          <button
            type="button"
            className="button primary wide"
            disabled={saving || batchSelected === 0}
            onClick={() => void saveBatch()}
          >
            {saving ? t("add.saving") : t("add.saveMany", { n: batchSelected })}
          </button>
        </section>
      ) : null}

      {found && !enriching && !batchDrafts ? (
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
