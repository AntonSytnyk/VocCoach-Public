import { FormEvent, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api";
import {
  answersMatch,
  buildSession,
  isPracticeMode,
  PRACTICE_MODES,
  type Exercise,
  type PracticeMode,
} from "../practice/exercises";
import type { Rating } from "../types";

const ratings: { value: Rating; label: string }[] = [
  { value: "Again", label: "❌ Again" },
  { value: "Hard", label: "😐 Hard" },
  { value: "Good", label: "🙂 Good" },
  { value: "Easy", label: "⭐ Easy" },
];

export default function Practice() {
  const [params, setParams] = useSearchParams();
  const modeParam = params.get("mode");
  const mode = isPracticeMode(modeParam) ? modeParam : null;

  const [queue, setQueue] = useState<Exercise[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sessionDone, setSessionDone] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [draft, setDraft] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [correct, setCorrect] = useState(false);

  useEffect(() => {
    if (!mode) {
      setQueue(null);
      return;
    }

    setError("");
    setQueue(null);
    setSessionDone(false);
    resetCard();

    Promise.all([api.getDueWords(), api.getWords()])
      .then(([due, library]) => {
        setQueue(buildSession(mode, due, library));
      })
      .catch((err: Error) => setError(err.message));
  }, [mode]);

  function start(next: PracticeMode) {
    setParams({ mode: next });
  }

  function resetCard() {
    setRevealed(false);
    setDraft("");
    setPicked(null);
    setChecked(false);
    setCorrect(false);
  }

  function checkAnswer(answer: string) {
    if (!queue?.length || checked) return;
    const current = queue[0];
    setChecked(true);
    setCorrect(answersMatch(answer, current.word.word));
  }

  async function rate(rating: Rating) {
    if (!queue?.length || busy) return;
    const current = queue[0];
    setBusy(true);
    try {
      const updated = await api.reviewWord(current.word.id, rating);
      const rest = queue.slice(1);
      const next =
        rating === "Again"
          ? [...rest, { ...current, word: updated }]
          : rest;
      setQueue(next);
      setSessionDone(next.length === 0);
      resetCard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save review");
    } finally {
      setBusy(false);
    }
  }

  if (!mode) {
    return <ModePicker onStart={start} />;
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
          <div className="form-actions" style={{ justifyContent: "center" }}>
            <Link className="button primary" to="/">
              Back to dashboard
            </Link>
            <button type="button" onClick={() => setParams({})}>
              Change exercise
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="card empty">
        <h2>
          {mode === "gap"
            ? "No gap-fill sentences yet."
            : mode === "translation"
              ? "No translations or definitions to practise."
              : "Your vocabulary is empty."}
        </h2>
        <p className="muted">
          {mode === "gap"
            ? "Add an example sentence that contains the target word."
            : "Add a word first, then come back to practise."}
        </p>
        <div className="form-actions" style={{ justifyContent: "center" }}>
          <Link className="button primary" to="/words/new">
            Add a word
          </Link>
          <button type="button" onClick={() => setParams({})}>
            Change exercise
          </button>
        </div>
      </div>
    );
  }

  const exercise = queue[0];
  const title = PRACTICE_MODES.find((item) => item.id === exercise.type)?.title ?? "Practice";

  return (
    <>
      <div className="practice-toolbar">
        <button type="button" className="text-link" onClick={() => setParams({})}>
          ← Exercises
        </button>
        <span className="muted small">{queue.length} left</span>
      </div>
      <ExerciseCard
        key={`${exercise.word.id}-${exercise.type}`}
        exercise={exercise}
        title={title}
        revealed={revealed}
        draft={draft}
        picked={picked}
        checked={checked}
        correct={correct}
        busy={busy}
        onReveal={() => setRevealed(true)}
        onDraft={setDraft}
        onPick={(value) => {
          setPicked(value);
          checkAnswer(value);
        }}
        onCheck={() => checkAnswer(draft)}
        onRate={rate}
      />
    </>
  );
}

function ModePicker({ onStart }: { onStart: (mode: PracticeMode) => void }) {
  return (
    <>
      <div className="eyebrow">Retrieval practice</div>
      <h1>How do you want to practise?</h1>
      <p className="muted">Recall the word. Don’t just reread the list.</p>
      <div className="mode-grid">
        {PRACTICE_MODES.map((item) => (
          <button key={item.id} className="mode-card" type="button" onClick={() => onStart(item.id)}>
            <strong>{item.title}</strong>
            <span className="muted">{item.blurb}</span>
          </button>
        ))}
      </div>
    </>
  );
}

function ExerciseCard({
  exercise,
  title,
  revealed,
  draft,
  picked,
  checked,
  correct,
  busy,
  onReveal,
  onDraft,
  onPick,
  onCheck,
  onRate,
}: {
  exercise: Exercise;
  title: string;
  revealed: boolean;
  draft: string;
  picked: string | null;
  checked: boolean;
  correct: boolean;
  busy: boolean;
  onReveal: () => void;
  onDraft: (value: string) => void;
  onPick: (value: string) => void;
  onCheck: () => void;
  onRate: (rating: Rating) => void;
}) {
  const word = exercise.word;
  const showAnswer = exercise.type === "flashcard" ? revealed : checked;

  return (
    <div className="practice card">
      <div className="eyebrow">
        {title} · {word.level}
      </div>

      {exercise.type === "flashcard" ? (
        <>
          <div className="word">{word.word}</div>
          <p className="muted">{exercise.promptLabel}</p>
          {!revealed ? (
            <button className="primary" onClick={onReveal}>
              Reveal answer
            </button>
          ) : null}
        </>
      ) : null}

      {exercise.type === "choice" ? (
        <>
          <p className="muted">{exercise.promptLabel}</p>
          <div className="definition">{exercise.prompt}</div>
          <div className="options">
            {exercise.choices?.map((choice) => {
              const isPicked = picked === choice;
              const isGold = answersMatch(choice, word.word);
              const className = [
                "choice-btn",
                checked && isGold ? "is-correct" : "",
                checked && isPicked && !isGold ? "is-wrong" : "",
              ]
                .filter(Boolean)
                .join(" ");
              return (
                <button
                  key={choice}
                  className={className}
                  disabled={checked}
                  onClick={() => onPick(choice)}
                >
                  {choice}
                </button>
              );
            })}
          </div>
        </>
      ) : null}

      {exercise.type === "translation" || exercise.type === "gap" ? (
        <TypePrompt
          exercise={exercise}
          draft={draft}
          checked={checked}
          onDraft={onDraft}
          onCheck={onCheck}
        />
      ) : null}

      {showAnswer ? (
        <>
          {exercise.type !== "flashcard" ? (
            <p className={correct ? "feedback ok" : "feedback bad"}>
              {correct ? "Correct." : `The word is “${word.word}”.`}
            </p>
          ) : null}
          <div className="definition">{word.definition || "No definition yet."}</div>
          <p>
            <strong>Translation:</strong> {word.translation || "—"}
          </p>
          <p>
            <em>{word.example || "No example yet."}</em>
          </p>
          <div className="options">
            {ratings.map((item) => (
              <button key={item.value} disabled={busy} onClick={() => onRate(item.value)}>
                {item.label}
              </button>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}

function TypePrompt({
  exercise,
  draft,
  checked,
  onDraft,
  onCheck,
}: {
  exercise: Exercise;
  draft: string;
  checked: boolean;
  onDraft: (value: string) => void;
  onCheck: () => void;
}) {
  function submit(event: FormEvent) {
    event.preventDefault();
    if (draft.trim()) onCheck();
  }

  return (
    <>
      <p className="muted">{exercise.promptLabel}</p>
      {exercise.type === "gap" ? (
        <p className="gap-text">{exercise.prompt}</p>
      ) : (
        <div className="word translation-prompt">{exercise.prompt}</div>
      )}
      <form onSubmit={submit}>
        <input
          className="answer-input"
          value={draft}
          onChange={(event) => onDraft(event.target.value)}
          placeholder="English word"
          autoComplete="off"
          autoFocus
          disabled={checked}
        />
        {!checked ? (
          <button className="primary" type="submit" disabled={!draft.trim()}>
            Check
          </button>
        ) : null}
      </form>
    </>
  );
}
