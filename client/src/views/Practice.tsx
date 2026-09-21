import { FormEvent, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { useT } from "../i18n";
import { useProfile } from "../profile";
import {
  answersMatch,
  buildSession,
  isPracticeMode,
  PRACTICE_MODES,
  type Exercise,
  type PracticeMode,
} from "../practice/exercises";
import { Pronounce, SpeakButton } from "../speak";
import type { Rating } from "../types";

const ratings: { value: Rating; label: string }[] = [
  { value: "Again", label: "❌ Again" },
  { value: "Hard", label: "😐 Hard" },
  { value: "Good", label: "🙂 Good" },
  { value: "Easy", label: "⭐ Easy" },
];

export default function Practice() {
  const { t } = useT();
  const { current, refresh } = useProfile();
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

    Promise.all([mode === "weak" ? api.getWeakWords() : api.getDueWords(), api.getWords()])
      .then(([due, library]) => {
        setQueue(buildSession(mode === "weak" ? "mixed" : mode, due, library));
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
      const updated = await api.reviewWord(current.word.id, rating, {
        answer: current.type === "flashcard" ? "" : picked || draft,
        correct: current.type === "flashcard" ? undefined : correct,
        exerciseType: current.type,
        prompt: current.prompt,
      });
      await refresh();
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
          {mode === "weak"
            ? "No weak words right now."
            : mode === "gap"
              ? "No gap-fill sentences yet."
              : mode === "translation"
                ? "No translations or definitions to practise."
                : "Your vocabulary is empty."}
        </h2>
        <p className="muted">
          {mode === "weak"
            ? "Wrong answers from practice will show up in Mistakes, then you can drill them here."
            : mode === "gap"
              ? "Add an example sentence that contains the target word."
              : "Add a word first, then come back to practise."}
        </p>
        <div className="form-actions" style={{ justifyContent: "center" }}>
          <Link className="button primary" to={mode === "weak" ? "/mistakes" : "/words/new"}>
            {mode === "weak" ? "Back to mistakes" : "Add a word"}
          </Link>
          <button type="button" onClick={() => setParams({})}>
            Change exercise
          </button>
        </div>
      </div>
    );
  }

  const exercise = queue[0];
  const title = t(`practice.${exercise.type}`);

  return (
    <>
      <div className="practice-toolbar">
        <button type="button" className="text-link" onClick={() => setParams({})}>
          {t("practice.exercises")}
        </button>
        <span className="muted small">
          {t("practice.left", { n: queue.length })}
          {current ? ` · 🔥 ${current.streak} · ${current.practiceToday}/${current.dailyGoal} today` : ""}
        </span>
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
  const { t } = useT();
  return (
    <>
      <div className="eyebrow">{t("practice.eyebrow")}</div>
      <h1>{t("practice.title")}</h1>
      <p className="muted">{t("practice.hint")}</p>
      <div className="mode-grid">
        {PRACTICE_MODES.map((item) => (
          <button key={item.id} className="mode-card" type="button" onClick={() => onStart(item.id)}>
            <strong>{t(`practice.${item.id}`)}</strong>
            <span className="muted">{t(`practice.${item.id}Hint`)}</span>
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
  const { t } = useT();
  const word = exercise.word;
  const showAnswer = exercise.type === "flashcard" ? revealed : checked;
  const ratingLabels: Record<Rating, string> = {
    Again: t("practice.again"),
    Hard: t("practice.hard"),
    Good: t("practice.good"),
    Easy: t("practice.easy"),
  };

  return (
    <div className="practice card">
      <div className="eyebrow">
        {title} · {word.level}
      </div>

      {exercise.type === "flashcard" ? (
        <>
          <div className="word">{word.word}</div>
          <Pronounce word={word.word} ipa={word.ipa} courseCode={word.courseCode} large />
          <p className="muted">{exercise.promptLabel}</p>
          {!revealed ? (
            <button className="primary" onClick={onReveal}>
              {t("practice.reveal")}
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
              {correct
                ? t("practice.correct")
                : `${picked || draft ? `You wrote “${picked || draft}”. ` : ""}The word is “${word.word}”.`}
            </p>
          ) : null}
          {exercise.type !== "flashcard" ? (
            <>
              <div className="word">{word.word}</div>
              <Pronounce word={word.word} ipa={word.ipa} courseCode={word.courseCode} large />
            </>
          ) : null}
          <div className="definition">{word.definition || "No definition yet."}</div>
          <p>
            <strong>Translation:</strong> {word.translation || "—"}
          </p>
          <p>
            <em>{word.example || "No example yet."}</em>{" "}
            {word.example ? <SpeakButton text={word.example} courseCode={word.courseCode} label="Listen to example" /> : null}
          </p>
          <div className="options">
            {ratings.map((item) => (
              <button key={item.value} disabled={busy} onClick={() => onRate(item.value)}>
                {ratingLabels[item.value]}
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
  const { t } = useT();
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
            {t("practice.check")}
          </button>
        ) : null}
      </form>
    </>
  );
}
