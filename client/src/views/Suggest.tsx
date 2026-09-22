import { FormEvent, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { courseLanguage } from "../courses";
import { useT } from "../i18n";
import { nativeLangMeta } from "../languages";
import { useProfile } from "../profile";
import { SpeakButton } from "../speak";
import type { CefrLevel, SuggestedWord, SuggestResult } from "../types";

const LEVELS: CefrLevel[] = ["B1", "B2", "C1", "C2"];
const TOPICS = ["", "work", "travel", "feelings", "everyday", "study", "news"] as const;

type RowStatus = "idle" | "adding" | "saved" | "error";

type Row = SuggestedWord & {
  selected: boolean;
  status: RowStatus;
  message: string;
};

export default function Suggest() {
  const { t } = useT();
  const { current, refresh } = useProfile();
  const native = nativeLangMeta(current?.nativeLang);
  const language = courseLanguage(current?.courseCode);
  const [level, setLevel] = useState<CefrLevel>(current?.level ?? "B2");
  const [topic, setTopic] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [result, setResult] = useState<SuggestResult | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [addingAll, setAddingAll] = useState(false);

  const selected = useMemo(
    () => (rows ?? []).filter((row) => row.selected && !row.alreadyKnown && row.status !== "saved"),
    [rows],
  );

  async function onSuggest(event?: FormEvent) {
    event?.preventDefault();
    setError("");
    setBusy(true);
    try {
      const next = await api.suggestWords({ level, topic: topic || undefined });
      setResult(next);
      setRows(
        next.words.map((item) => ({
          ...item,
          selected: !item.alreadyKnown,
          status: "idle",
          message: "",
        })),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not suggest words");
    } finally {
      setBusy(false);
    }
  }

  function toggle(word: string) {
    setRows(
      (currentRows) =>
        currentRows?.map((row) =>
          row.word === word && !row.alreadyKnown && row.status !== "saved"
            ? { ...row, selected: !row.selected }
            : row,
        ) ?? null,
    );
  }

  async function addOne(target: Row) {
    if (target.alreadyKnown || target.status === "saved" || target.status === "adding") return;
    setRows(
      (currentRows) =>
        currentRows?.map((row) =>
          row.word === target.word ? { ...row, status: "adding", message: "" } : row,
        ) ?? null,
    );
    try {
      let translation = target.translation;
      let definition = "";
      let example = "";
      let wordLevel = level;
      let wordTopic = target.topic;
      let notes = "";
      let ipa = "";
      try {
        const context = await api.enrichWord({ word: target.word, level });
        translation = context.translation || translation;
        definition = context.definition;
        example = context.example;
        wordLevel = context.level || wordLevel;
        wordTopic = context.topic || wordTopic;
        notes = context.notes;
        ipa = context.ipa || "";
      } catch {
        // Keep the suggested translation if context lookup fails.
      }
      await api.createWord({
        word: target.word,
        translation,
        definition,
        example,
        level: wordLevel,
        topic: wordTopic,
        source: `Suggested ${level}`,
        notes,
        ipa,
      });
      setRows(
        (currentRows) =>
          currentRows?.map((row) =>
            row.word === target.word
              ? { ...row, selected: false, status: "saved", message: t("suggest.added") }
              : row,
          ) ?? null,
      );
      await refresh();
    } catch (err) {
      setRows(
        (currentRows) =>
          currentRows?.map((row) =>
            row.word === target.word
              ? {
                  ...row,
                  status: "error",
                  message: err instanceof Error ? err.message : t("suggest.addError"),
                }
              : row,
          ) ?? null,
      );
    }
  }

  async function addSelected() {
    if (!selected.length || addingAll) return;
    setAddingAll(true);
    setError("");
    for (const row of selected) {
      await addOne(row);
    }
    setAddingAll(false);
  }

  return (
    <>
      <div className="eyebrow">{t("suggest.eyebrow")}</div>
      <h1>{t("suggest.title")}</h1>
      <p className="muted">
        {t("suggest.hint", { language, level, lang: native.nativeName })}
      </p>

      <div className="card">
        <form onSubmit={(event) => void onSuggest(event)}>
          <label>{t("suggest.level")}</label>
          <div className="level-pick">
            {LEVELS.map((item) => (
              <button
                key={item}
                type="button"
                className={`course-pick-btn${level === item ? " selected" : ""}`}
                onClick={() => setLevel(item)}
              >
                {item}
              </button>
            ))}
          </div>
          <label>{t("suggest.topic")}</label>
          <select value={topic} onChange={(event) => setTopic(event.target.value)}>
            {TOPICS.map((item) => (
              <option key={item || "any"} value={item}>
                {item ? t(`suggest.topics.${item}`) : t("suggest.anyTopic")}
              </option>
            ))}
          </select>
          {error ? <p className="error">{error}</p> : null}
          <div className="form-actions">
            <button className="primary" type="submit" disabled={busy}>
              {busy ? t("common.loading") : rows ? t("suggest.again") : t("suggest.go")}
            </button>
          </div>
        </form>
      </div>

      {rows ? (
        <div style={{ marginTop: 18 }}>
          {!rows.length ? (
            <div className="card empty">
              <h2>{t("suggest.empty")}</h2>
            </div>
          ) : (
            <>
              <div className="toolbar">
                <p className="muted" style={{ margin: 0 }}>
                  {result?.source === "ai"
                    ? t("suggest.sourceAi", { level: result.level })
                    : t("suggest.sourceBank", { level: result?.level ?? level })}{" "}
                  {t("suggest.selected", { n: selected.length })}
                </p>
                <button
                  className="primary"
                  type="button"
                  disabled={!selected.length || addingAll}
                  onClick={() => void addSelected()}
                >
                  {addingAll ? t("word.adding") : t("from.addSelected", { n: selected.length })}
                </button>
              </div>
              <div className="extract-list">
                {rows.map((row) => (
                  <article
                    key={row.word}
                    className={`card extract-card${row.alreadyKnown ? " is-known" : ""}${row.status === "saved" ? " is-saved" : ""}`}
                  >
                    <label className="extract-pick">
                      <input
                        type="checkbox"
                        checked={row.selected}
                        disabled={row.alreadyKnown || row.status === "saved"}
                        onChange={() => toggle(row.word)}
                      />
                      <span>
                        <strong>{row.word}</strong>
                        {row.translation ? <span className="muted"> · {row.translation}</span> : null}
                      </span>
                    </label>
                    <SpeakButton text={row.word} courseCode={current?.courseCode} />
                    {row.topic ? (
                      <p className="muted small">
                        {TOPICS.includes(row.topic as (typeof TOPICS)[number])
                          ? t(`suggest.topics.${row.topic}`)
                          : row.topic}
                      </p>
                    ) : null}
                    <p className="muted small">
                      {row.alreadyKnown
                        ? t("suggest.already")
                        : row.status === "saved"
                          ? row.message
                          : row.status === "error"
                            ? row.message
                            : row.status === "adding"
                              ? t("suggest.adding")
                              : t("suggest.fresh")}
                    </p>
                    {!row.alreadyKnown && row.status !== "saved" ? (
                      <div className="form-actions">
                        <button
                          type="button"
                          disabled={row.status === "adding" || addingAll}
                          onClick={() => void addOne(row)}
                        >
                          {row.status === "adding" ? t("suggest.adding") : t("suggest.add")}
                        </button>
                      </div>
                    ) : null}
                  </article>
                ))}
              </div>
              <p className="muted small" style={{ marginTop: 16 }}>
                {t("suggest.manual")} <Link to="/words/new">{t("word.addTitle")}</Link>
              </p>
            </>
          )}
        </div>
      ) : null}
    </>
  );
}
