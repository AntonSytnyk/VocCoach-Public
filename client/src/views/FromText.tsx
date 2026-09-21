import { FormEvent, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { courseLanguage } from "../courses";
import { useT } from "../i18n";
import { nativeLangMeta } from "../languages";
import { useProfile } from "../profile";
import { SpeakButton } from "../speak";
import type { ExtractedWord, ExtractResult } from "../types";

const SAMPLES: Record<string, string> = {
  en: "Despite the setback, the team remained resilient and pragmatic. The workload felt overwhelming at first, but careful delegation made the deadline feasible. Still, a few people were reluctant to speak up when the plan looked ambiguous.",
  pl: "Mimo niepowodzenia zespół pozostał odpowiedzialny i niezależny. Obciążenie wydawało się przytłaczające, ale skuteczne delegowanie sprawiło, że termin stał się możliwy. Część osób była niechętna, by mówić wprost, gdy plan wyglądał na zbyt wymagający.",
};

type RowStatus = "idle" | "adding" | "saved" | "error";

type Row = ExtractedWord & {
  selected: boolean;
  status: RowStatus;
  message: string;
};

export default function FromText() {
  const { t } = useT();
  const { current, refresh } = useProfile();
  const native = nativeLangMeta(current?.nativeLang);
  const language = courseLanguage(current?.courseCode);
  const [text, setText] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [source, setSource] = useState<ExtractResult["source"] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [addingAll, setAddingAll] = useState(false);

  const selected = useMemo(
    () => (rows ?? []).filter((row) => row.selected && !row.alreadyKnown && row.status !== "saved"),
    [rows],
  );

  async function onExtract(event: FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result = await api.extractWords(text);
      setSource(result.source);
      setRows(
        result.words.map((item) => ({
          ...item,
          selected: !item.alreadyKnown,
          status: "idle",
          message: "",
        })),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not extract words");
    } finally {
      setBusy(false);
    }
  }

  function toggle(word: string) {
    setRows((current) =>
      current?.map((row) =>
        row.word === word && !row.alreadyKnown && row.status !== "saved"
          ? { ...row, selected: !row.selected }
          : row,
      ) ?? null,
    );
  }

  async function addOne(target: Row) {
    if (target.alreadyKnown || target.status === "saved" || target.status === "adding") return;
    setRows((current) =>
      current?.map((row) => (row.word === target.word ? { ...row, status: "adding", message: "" } : row)) ?? null,
    );
    try {
      let translation = target.translation;
      let definition = "";
      let example = "";
      let level = current?.level ?? "B2";
      let topic = "";
      let notes = "";
      let ipa = "";
      try {
        const context = await api.enrichWord({ word: target.word, level: current?.level });
        translation = context.translation || translation;
        definition = context.definition;
        example = context.example;
        level = context.level || level;
        topic = context.topic;
        notes = context.notes;
        ipa = context.ipa || "";
      } catch {
        // Keep the extracted translation if context lookup fails.
      }
      await api.createWord({
        word: target.word,
        translation,
        definition,
        example,
        level,
        topic,
        source: "From text",
        notes: notes || (target.excerpt ? `From text: ${target.excerpt}` : ""),
        ipa,
      });
      setRows(
        (current) =>
          current?.map((row) =>
            row.word === target.word
              ? { ...row, selected: false, status: "saved", message: "Added to your deck" }
              : row,
          ) ?? null,
      );
      await refresh();
    } catch (err) {
      setRows(
        (current) =>
          current?.map((row) =>
            row.word === target.word
              ? {
                  ...row,
                  status: "error",
                  message: err instanceof Error ? err.message : "Could not add word",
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
      <div className="eyebrow">{t("from.eyebrow")}</div>
      <h1>{t("from.title")}</h1>
      <p className="muted">
        Paste an article, chat or subtitle in {language}. We’ll suggest words that are not yet in this
        deck, with {native.nativeName} translations.
      </p>

      <div className="card">
        <form onSubmit={onExtract}>
          <label>Text *</label>
          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={8}
            placeholder={SAMPLES[current?.courseCode === "pl" ? "pl" : "en"]}
            required
          />
          <p className="muted small">A few sentences is enough. Names and basic words are skipped.</p>
          {error ? <p className="error">{error}</p> : null}
          <div className="form-actions">
            <button className="primary" type="submit" disabled={busy || text.trim().length < 40}>
              {busy ? t("common.loading") : t("from.find")}
            </button>
            <button
              type="button"
              onClick={() => setText(SAMPLES[current?.courseCode === "pl" ? "pl" : "en"])}
            >
              {t("from.sample")}
            </button>
          </div>
        </form>
      </div>

      {rows ? (
        <div style={{ marginTop: 18 }}>
          {!rows.length ? (
            <div className="card empty">
              <h2>No useful words found.</h2>
              <p className="muted">Try a longer paragraph, or one with more advanced vocabulary.</p>
            </div>
          ) : (
            <>
              <div className="toolbar">
                <p className="muted" style={{ margin: 0 }}>
                  {source === "ai" ? "Suggested from the text." : "Picked the more unusual words from the text."}{" "}
                  {selected.length} selected.
                </p>
                <button className="primary" type="button" disabled={!selected.length || addingAll} onClick={() => void addSelected()}>
                  {addingAll ? t("word.adding") : t("from.addSelected", { n: selected.length })}
                </button>
              </div>
              <div className="extract-list">
                {rows.map((row) => (
                  <article key={row.word} className={`card extract-card${row.alreadyKnown ? " is-known" : ""}${row.status === "saved" ? " is-saved" : ""}`}>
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
                    {row.excerpt ? <p className="extract-excerpt">{row.excerpt}</p> : null}
                    <p className="muted small">
                      {row.alreadyKnown
                        ? "Already in your deck"
                        : row.status === "saved"
                          ? row.message
                          : row.status === "error"
                            ? row.message
                            : row.status === "adding"
                              ? "Adding with context…"
                              : "Not in your deck yet"}
                    </p>
                    {!row.alreadyKnown && row.status !== "saved" ? (
                      <div className="form-actions">
                        <button type="button" disabled={row.status === "adding" || addingAll} onClick={() => void addOne(row)}>
                          {row.status === "adding" ? "Adding…" : "Add with context"}
                        </button>
                      </div>
                    ) : null}
                  </article>
                ))}
              </div>
              <p className="muted small" style={{ marginTop: 16 }}>
                Want to tweak a card first? <Link to="/words/new">Add a word manually</Link>
              </p>
            </>
          )}
        </div>
      ) : null}
    </>
  );
}
