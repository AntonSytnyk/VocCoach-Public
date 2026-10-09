import { FormEvent, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { courseLanguage } from "../courses";
import { useT } from "../i18n";
import { nativeLangMeta } from "../languages";
import { LexBubble, useLexOpen } from "../lex";
import { type MascotMood } from "../mascot";
import { markPicks, rankFreshPicks } from "../picks";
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
  recommended?: boolean;
  status: RowStatus;
  message: string;
  definition?: string;
  example?: string;
  ipa?: string;
  wordId?: number;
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
  const [mascotOpen, setCoachOpen] = useLexOpen();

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
      const picked = rankFreshPicks(result.words);
      setSource(result.source);
      setRows(
        markPicks(result.words, picked).map((item) => ({
          ...item,
          selected: Boolean(item.recommended) && !item.alreadyKnown,
          status: "idle" as RowStatus,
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
      const created = await api.createWord({
        word: target.word,
        translation,
        definition,
        example,
        contexts: example
          ? [{ sentence: example, targetForm: target.word, translation, source: "text" }]
          : undefined,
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
              ? {
                  ...row,
                  translation: created.translation || translation,
                  definition: created.definition || definition,
                  example: created.example || example,
                  ipa: created.ipa || ipa,
                  wordId: created.id,
                  selected: false,
                  status: "saved",
                  message: t("suggest.added"),
                }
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

  function applyLexPicks() {
    setRows(
      (current) =>
        current?.map((row) => ({
          ...row,
          selected: Boolean(row.recommended) && !row.alreadyKnown && row.status !== "saved",
        })) ?? null,
    );
  }

  return (
    <>
      <LexExtract
        busy={busy}
        rows={rows}
        open={mascotOpen}
        onOpen={setCoachOpen}
        onApply={applyLexPicks}
      />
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
                  <article key={row.word} className={`card extract-card${row.alreadyKnown ? " is-known" : ""}${row.status === "saved" ? " is-saved" : ""}${row.recommended && !row.alreadyKnown ? " is-pick" : ""}`}>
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
                    {row.recommended && !row.alreadyKnown && row.status !== "saved" ? (
                      <p className="lex-pick">{t("from.lexBadge")}</p>
                    ) : null}
                    {row.excerpt ? <p className="extract-excerpt">{row.excerpt}</p> : null}
                    {row.ipa || row.definition || row.example ? (
                      <div className="extract-context">
                        {row.ipa ? <p className="ipa">{row.ipa}</p> : null}
                        {row.definition ? <p className="extract-definition">{row.definition}</p> : null}
                        {row.example ? <p className="extract-excerpt">{row.example}</p> : null}
                      </div>
                    ) : null}
                    <p className={row.status === "error" ? "error small" : "muted small"}>
                      {row.alreadyKnown
                        ? t("suggest.already")
                        : row.status === "saved"
                          ? row.message
                          : row.status === "error"
                            ? row.message
                            : row.status === "adding"
                              ? t("suggest.adding")
                              : t("suggest.fresh")}
                      {row.status === "saved" && row.wordId ? (
                        <>
                          {" "}
                          <Link to={`/words/${row.wordId}`}>{t("vocab.edit")}</Link>
                        </>
                      ) : null}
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

function LexExtract({
  busy,
  rows,
  open,
  onOpen,
  onApply,
}: {
  busy: boolean;
  rows: Row[] | null;
  open: boolean;
  onOpen: (open: boolean) => void;
  onApply: () => void;
}) {
  const { t } = useT();
  const picks = (rows ?? []).filter((row) => row.recommended && !row.alreadyKnown);
  const saved = (rows ?? []).filter((row) => row.status === "saved").length;
  let mood: MascotMood = "idle";
  let line = t("from.lexIdle");

  if (busy) {
    mood = "think";
    line = t("from.lexBusy");
  } else if (rows && !rows.length) {
    mood = "think";
    line = t("from.lexEmpty");
  } else if (rows && saved > 0 && picks.every((row) => row.status === "saved")) {
    mood = "cheer";
    line = t("from.lexDone", { n: saved });
  } else if (rows) {
    mood = "think";
    line = t("from.lexPicks", {
      n: picks.length,
      words: picks.map((row) => row.word).join(", ") || "—",
    });
  }

  return (
    <LexBubble mood={mood} line={line} open={open} onOpen={onOpen} className="mascot-practice">
      {rows && picks.some((row) => row.status !== "saved") ? (
        <div className="mascot-actions">
          <button type="button" onClick={onApply}>
            {t("from.lexApply")}
          </button>
        </div>
      ) : null}
    </LexBubble>
  );
}
