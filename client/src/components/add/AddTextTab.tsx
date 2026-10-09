import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api";
import { useT } from "../../i18n";
import { markPicks, rankFreshPicks } from "../../picks";
import { useProfile } from "../../profile";
import type { ExtractedWord } from "../../types";

const SAMPLES: Record<string, string> = {
  en: "Despite the setback, the team remained resilient and pragmatic. The workload felt overwhelming at first, but careful delegation made the deadline feasible.",
  pl: "Mimo niepowodzenia zespół pozostał odpowiedzialny i niezależny. Obciążenie wydawało się przytłaczające, ale skuteczne delegowanie sprawiło, że termin stał się możliwy.",
};

type Row = ExtractedWord & { selected: boolean };

export default function AddTextTab() {
  const { t } = useT();
  const { current, refresh } = useProfile();
  const navigate = useNavigate();
  const [text, setText] = useState(SAMPLES[current?.courseCode ?? "en"] ?? SAMPLES.en);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");

  async function extract() {
    setError("");
    setBusy(true);
    try {
      const result = await api.extractWords(text);
      const picked = rankFreshPicks(result.words);
      setRows(
        markPicks(result.words, picked).map((item) => ({
          ...item,
          selected: Boolean(item.recommended) && !item.alreadyKnown,
        })),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : t("add.extractError"));
    } finally {
      setBusy(false);
    }
  }

  async function addSelected() {
    const chosen = (rows ?? []).filter((r) => r.selected && !r.alreadyKnown);
    if (!chosen.length) return;
    setAdding(true);
    setError("");
    try {
      for (const row of chosen) {
        let translation = row.translation;
        let definition = "";
        let example = "";
        let level = current?.level ?? "B2";
        let topic = "";
        let ipa = "";
        try {
          const context = await api.enrichWord({ word: row.word, level: current?.level });
          translation = context.translation || translation;
          definition = context.definition;
          example = context.example;
          level = context.level || level;
          topic = context.topic;
          ipa = context.ipa || "";
        } catch {
          /* keep extracted translation */
        }
        await api.createWord({
          word: row.word,
          translation,
          definition,
          example,
          level,
          topic,
          source: "From text",
          notes: row.excerpt ? `From text: ${row.excerpt}` : "",
          ipa,
          contexts: example
            ? [{ sentence: example, targetForm: row.word, translation, source: "text" }]
            : undefined,
        });
      }
      await refresh();
      navigate("/vocabulary");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("add.saveError"));
    } finally {
      setAdding(false);
    }
  }

  const selectedCount = (rows ?? []).filter((r) => r.selected && !r.alreadyKnown).length;

  return (
    <div className="add-tab-stack">
      <section className="card">
        <label className="f" htmlFor="add-src-text">{t("add.textLabel")}</label>
        <textarea
          id="add-src-text"
          className="field"
          rows={6}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <p className="hint">{t("add.textHint")}</p>
        <button type="button" className="button primary" disabled={busy || !text.trim()} onClick={() => void extract()}>
          ✨ {busy ? t("add.extracting") : t("add.extract")}
        </button>
      </section>

      {error ? <p className="error">{error}</p> : null}

      {busy ? (
        <section className="card add-skeleton">
          <div className="skeleton" />
          <div className="skeleton" style={{ width: "80%" }} />
        </section>
      ) : null}

      {rows && !busy ? (
        <section className="card">
          <h3>{t("add.extractTitle", { n: selectedCount })}</h3>
          <div className="stack">
            {rows.map((row) => (
              <label key={row.word} className="ctx-pick">
                <input
                  type="checkbox"
                  disabled={row.alreadyKnown}
                  checked={row.selected}
                  onChange={() =>
                    setRows((list) =>
                      list?.map((r) =>
                        r.word === row.word ? { ...r, selected: !r.selected } : r,
                      ) ?? null,
                    )
                  }
                />
                <div>
                  <p>
                    <b>{row.word}</b>
                    {row.translation ? (
                      <span className="muted"> — {row.translation}</span>
                    ) : null}
                  </p>
                  {row.excerpt ? <p className="small">{row.excerpt}</p> : null}
                  {row.alreadyKnown ? (
                    <span className="tag">{t("add.alreadyKnown")}</span>
                  ) : (
                    <span className="tag brand">{t("add.fromYourText")}</span>
                  )}
                </div>
              </label>
            ))}
          </div>
          <button
            type="button"
            className="button primary wide"
            style={{ marginTop: 14 }}
            disabled={adding || selectedCount === 0}
            onClick={() => void addSelected()}
          >
            {adding ? t("add.saving") : t("add.addSelected", { n: selectedCount })}
          </button>
        </section>
      ) : null}

      <p className="muted small">
        <button type="button" className="linkish" onClick={() => navigate("/from-text")}>
          {t("add.fullTextTool")}
        </button>
      </p>
    </div>
  );
}
