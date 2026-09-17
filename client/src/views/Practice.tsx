import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import type { Rating, Word } from "../types";

const ratings: { value: Rating; label: string }[] = [
  { value: "Again", label: "❌ Again" },
  { value: "Hard", label: "😐 Hard" },
  { value: "Good", label: "🙂 Good" },
  { value: "Easy", label: "⭐ Easy" },
];

export default function Practice() {
  const [queue, setQueue] = useState<Word[] | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sessionDone, setSessionDone] = useState(false);

  useEffect(() => {
    api
      .getDueWords()
      .then((words) => {
        setQueue(words);
        setRevealed(false);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  async function rate(rating: Rating) {
    if (!queue?.length || busy) return;
    const current = queue[0];
    setBusy(true);
    try {
      const updated = await api.reviewWord(current.id, rating);
      const rest = queue.slice(1);
      const next = rating === "Again" ? [...rest, updated] : rest;
      setQueue(next);
      setSessionDone(next.length === 0);
      setRevealed(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save review");
    } finally {
      setBusy(false);
    }
  }

  if (error) {
    return <div className="card empty">{error}</div>;
  }

  if (!queue) {
    return <p className="muted">Loading practice…</p>;
  }

  if (!queue.length) {
    if (sessionDone) {
      return (
        <div className="card empty">
          <h2>You’re all caught up for now.</h2>
          <p className="muted">Those words will come back when they’re due again.</p>
          <Link className="button primary" to="/">
            Back to dashboard
          </Link>
        </div>
      );
    }
    return (
      <div className="card empty">
        <h2>Your vocabulary is empty.</h2>
        <Link className="button primary" to="/words/new">
          Add your first word
        </Link>
      </div>
    );
  }

  const word = queue[0];

  if (!revealed) {
    return (
      <div className="practice card">
        <div className="eyebrow">Flashcard · {queue.length} left</div>
        <div className="word">{word.word}</div>
        <p className="muted">Can you recall the meaning and use it in a sentence?</p>
        <button className="primary" onClick={() => setRevealed(true)}>
          Reveal answer
        </button>
      </div>
    );
  }

  return (
    <div className="practice card">
      <div className="eyebrow">Flashcard · {queue.length} left</div>
      <div className="word">{word.word}</div>
      <div className="definition">{word.definition || "No definition yet."}</div>
      <p>
        <strong>Translation:</strong> {word.translation || "—"}
      </p>
      <p>
        <em>{word.example || "No example yet."}</em>
      </p>
      <div className="options">
        {ratings.map((item) => (
          <button key={item.value} disabled={busy} onClick={() => rate(item.value)}>
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
