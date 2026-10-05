import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useT } from "../i18n";
import { LexBubble, useLexOpen } from "../lex";
import { Pronounce } from "../speak";
import type { MistakeList, WeakWord } from "../types";

export default function Mistakes() {
  const { t } = useT();
  const [data, setData] = useState<MistakeList | null>(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [mascotOpen, setCoachOpen] = useLexOpen();

  useEffect(() => {
    api
      .getMistakes()
      .then(setData)
      .catch((err: Error) => setError(err.message));
  }, []);

  async function clearWord(word: WeakWord) {
    setBusyId(word.id);
    setError("");
    try {
      await api.clearMistakes(word.id);
      setData((current) => {
        if (!current) return current;
        const words = current.words.filter((item) => item.id !== word.id);
        return {
          words,
          totalMistakes: Math.max(0, current.totalMistakes - word.missCount),
          thisWeek: current.thisWeek,
        };
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not clear mistakes");
    } finally {
      setBusyId(null);
    }
  }

  if (error && !data) {
    return <div className="card empty">{error}</div>;
  }

  if (!data) {
    return <p className="muted">Loading mistakes…</p>;
  }

  const worst = data.words[0];

  return (
    <>
      <LexBubble
        mood={worst ? "think" : "cheer"}
        line={
          worst
            ? t("mistakes.lexWorst", { word: worst.word, n: worst.missCount })
            : t("mistakes.lexEmpty")
        }
        open={mascotOpen}
        onOpen={setCoachOpen}
        className="mascot-practice"
      >
        {worst ? (
          <div className="mascot-actions">
            <Link className="button primary" to="/practice?mode=weak">
              {t("mistakes.lexPractice")}
            </Link>
          </div>
        ) : (
          <div className="mascot-actions">
            <Link className="button" to="/practice?mode=gap">
              {t("dash.start")}
            </Link>
          </div>
        )}
      </LexBubble>
      <div className="eyebrow">{t("mistakes.eyebrow")}</div>
      <h1>{t("mistakes.title")}</h1>
      <p className="muted">
        Words you miss keep showing up here, with what you typed versus the right answer.
      </p>

      <div className="grid">
        <div className="card">
          <div className="stat">{data.words.length}</div>
          <div className="statlabel">Weak words</div>
        </div>
        <div className="card">
          <div className="stat">{data.thisWeek}</div>
          <div className="statlabel">Mistakes this week</div>
        </div>
        <div className="card">
          <div className="stat">{data.totalMistakes}</div>
          <div className="statlabel">All recorded misses</div>
        </div>
      </div>

      {data.words.length ? (
        <div className="form-actions" style={{ marginTop: 0, marginBottom: 18 }}>
          <Link className="button primary" to="/practice?mode=weak">
            {t("mistakes.practice")}
          </Link>
        </div>
      ) : null}

      {error ? <p className="error">{error}</p> : null}

      {!data.words.length ? (
        <div className="card empty">
          <h2>{t("mistakes.empty")}</h2>
          <p className="muted">
            Wrong answers and Again ratings from practice will land here so you can see the mix-ups.
          </p>
          <Link className="button primary" to="/practice?mode=gap">
            Start practice
          </Link>
        </div>
      ) : (
        <div className="mistake-list">
          {data.words.map((word) => (
            <article key={word.id} className={`card mistake-card${worst && word.id === worst.id ? " is-pick" : ""}`}>
              <div className="mistake-head">
                <div>
                  <h2>
                    <Link to={`/words/${word.id}`}>{word.word}</Link>
                    <Pronounce word={word.word} ipa={word.ipa} courseCode={word.courseCode} />
                  </h2>
                  <p className="muted">
                    {word.translation || word.definition || "No meaning yet."}
                  </p>
                </div>
                <span className="badge">
                  {word.missCount} miss{word.missCount === 1 ? "" : "es"}
                </span>
              </div>

              <ul className="attempt-list">
                {word.attempts.map((attempt) => (
                  <li key={attempt.id} className="attempt-row">
                    <div>
                      {attempt.givenAnswer ? (
                        <p>
                          You wrote <span className="attempt-given">{attempt.givenAnswer}</span>
                          {" · "}
                          expected <span className="attempt-gold">{attempt.expected}</span>
                        </p>
                      ) : (
                        <p>
                          Marked Again · expected <span className="attempt-gold">{attempt.expected}</span>
                        </p>
                      )}
                      <p className="muted small">
                        {t(`practice.${attempt.exerciseType}`)}
                        {attempt.prompt ? ` · ${clip(attempt.prompt, 80)}` : ""}
                      </p>
                    </div>
                    <span className="muted small">{timeAgo(attempt.createdAt)}</span>
                  </li>
                ))}
              </ul>

              <div className="form-actions">
                <Link className="button primary" to="/practice?mode=weak">
                  Practise
                </Link>
                <Link className="button" to={`/words/${word.id}`}>
                  Edit word
                </Link>
                <button type="button" disabled={busyId === word.id} onClick={() => void clearWord(word)}>
                  {busyId === word.id ? "Clearing…" : "Clear"}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}

function clip(value: string, max: number) {
  return value.length > max ? `${value.slice(0, max - 1).trim()}…` : value;
}

function timeAgo(iso: string) {
  const ms = Date.now() - new Date(iso).getTime();
  const minutes = Math.max(0, Math.round(ms / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return `${days}d ago`;
}
