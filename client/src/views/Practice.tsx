import { FormEvent, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { useT } from "../i18n";
import { useProfile } from "../profile";
import {
  answersMatch,
  buildSession,
  formatWordHint,
  isPracticeMode,
  PRIMARY_PRACTICE_MODE,
  SECONDARY_PRACTICE_MODES,
  wordHintPrefix,
  type Exercise,
  type PracticeMode,
} from "../practice/exercises";
import { LexBubble, useLexOpen } from "../lex";
import { type MascotMood } from "../mascot";
import { Pronounce, SpeakButton, speak } from "../speak";
import type { Rating, Word } from "../types";
import { normalizeSearch, unknownLemmas } from "../vocabSearch";

const ratings: { value: Rating; label: string }[] = [
  { value: "Again", label: "❌ Again" },
  { value: "Hard", label: "😐 Hard" },
  { value: "Good", label: "🙂 Good" },
  { value: "Easy", label: "⭐ Easy" },
];

async function loadDue(mode: PracticeMode): Promise<Word[]> {
  if (mode === "weak") return api.getWeakWords();
  return api.getDueWords();
}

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
  const [hintLevel, setHintLevel] = useState(0);
  const [library, setLibrary] = useState<Word[]>([]);
  const [savingLemma, setSavingLemma] = useState("");
  const [addError, setAddError] = useState("");
  const [sessionTotal, setSessionTotal] = useState(0);
  const [mascotOpen, setCoachOpen] = useLexOpen();

  useEffect(() => {
    if (!mode) {
      setQueue(null);
      return;
    }

    setError("");
    setQueue(null);
    setSessionDone(false);
    resetCard();

    Promise.all([loadDue(mode), api.getWords()])
      .then(([due, words]) => {
        setLibrary(words);
        const session = buildSession(mode === "weak" ? "mixed" : mode, due, words);
        setQueue(session);
        setSessionTotal(session.length);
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
    setHintLevel(0);
    setSavingLemma("");
    setAddError("");
  }

  function checkAnswer(answer: string) {
    if (!queue?.length || checked) return;
    const current = queue[0];
    setChecked(true);
    setCorrect(answersMatch(answer, current.word.word));
  }

  function applyHint() {
    if (!queue?.length || checked || hintLevel > 0) return;
    const prefix = wordHintPrefix(queue[0].word.word);
    if (!prefix) return;
    setHintLevel(1);
    setDraft((current) => (current.trim() ? current : prefix));
  }

  function giveUp() {
    if (!queue?.length || checked) return;
    setHintLevel(2);
    checkAnswer("");
  }

  async function addUnknown(lemma: string) {
    if (!queue?.length || savingLemma || vocabHasNow(lemma)) return;
    const target = queue[0].word;
    const same = normalizeSearch(lemma) === normalizeSearch(target.word);
    setSavingLemma(lemma);
    setAddError("");
    try {
      let translation = same ? target.translation : "";
      let definition = same ? target.definition : "";
      let example = same ? target.example : "";
      let level = target.level;
      let topic = same ? target.topic : "";
      let notes = same ? target.notes : "";
      let ipa = same ? target.ipa : "";
      if (!same) {
        try {
          const context = await api.enrichWord({ word: lemma, level: current?.level ?? target.level });
          translation = context.translation || translation;
          definition = context.definition || definition;
          example = context.example || example;
          level = context.level || level;
          topic = context.topic || topic;
          notes = context.notes || notes;
          ipa = context.ipa || ipa;
        } catch {
          /* keep a bare card if enrich fails */
        }
      }
      const created = await api.createWord({
        word: same ? target.word : lemma,
        translation,
        definition,
        example,
        level,
        topic,
        source: same ? target.source || "Practice" : "Practice",
        notes,
        ipa,
      });
      setLibrary((words) => [...words, created]);
      await refresh();
    } catch (err) {
      setAddError(err instanceof Error ? err.message : t("practice.addError"));
    } finally {
      setSavingLemma("");
    }
  }

  function vocabHasNow(lemma: string) {
    return unknownLemmas([lemma], library).length === 0;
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
    return <p className="muted">{t("common.loading")}</p>;
  }

  if (!queue.length) {
    if (sessionDone) {
      return (
        <>
          <LexBubble
            mood="cheer"
            line={t("practice.lexWrap", { n: sessionTotal, streak: current?.streak ?? 0 })}
            open={mascotOpen}
            onOpen={setCoachOpen}
            className="mascot-practice"
          >
            <div className="mascot-actions">
              <button type="button" onClick={() => setParams({})}>
                {t("practice.exercises")}
              </button>
              {mode === "weak" ? null : (
                <Link className="button" to="/mistakes">
                  {t("nav.mistakes")}
                </Link>
              )}
            </div>
          </LexBubble>
          <div className="card empty">
            <h2>{t("practice.caughtUp")}</h2>
            <p className="muted">{t("practice.caughtUpHint")}</p>
            <div className="form-actions" style={{ justifyContent: "center" }}>
              <Link className="button primary" to="/">
                {t("nav.dashboard")}
              </Link>
              <button type="button" onClick={() => setParams({})}>
                {t("practice.exercises")}
              </button>
            </div>
          </div>
        </>
      );
    }

    const emptyLine =
      mode === "weak"
        ? t("practice.lexEmptyWeak")
        : mode === "gap"
          ? t("practice.lexEmptyGap")
          : t("practice.lexEmptyDeck");

    return (
      <>
        <LexBubble
          mood="think"
          line={emptyLine}
          open={mascotOpen}
          onOpen={setCoachOpen}
          className="mascot-practice"
        >
          <div className="mascot-actions">
            <Link className="button primary" to={mode === "weak" ? "/mistakes" : "/words/new"}>
              {mode === "weak" ? t("nav.mistakes") : t("word.addTitle")}
            </Link>
          </div>
        </LexBubble>
        <div className="card empty">
          <h2>
            {mode === "weak"
              ? t("practice.noWeak")
              : mode === "gap"
                ? t("practice.noGap")
                : mode === "translation"
                  ? t("practice.noTranslation")
                  : t("practice.noWords")}
          </h2>
          <p className="muted">
            {mode === "weak"
              ? t("practice.noWeakHint")
              : mode === "gap"
                ? t("practice.noGapHint")
                : t("practice.noWordsHint")}
          </p>
          <div className="form-actions" style={{ justifyContent: "center" }}>
            <Link className="button primary" to={mode === "weak" ? "/mistakes" : "/words/new"}>
              {mode === "weak" ? t("nav.mistakes") : t("word.addTitle")}
            </Link>
            <button type="button" onClick={() => setParams({})}>
              {t("practice.exercises")}
            </button>
          </div>
        </div>
      </>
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
          {current
            ? ` · 🔥 ${current.streak} · ${t("practice.todayCount", { today: current.practiceToday, goal: current.dailyGoal })}`
            : ""}
        </span>
      </div>
      {addError ? <p className="error">{addError}</p> : null}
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
        hintLevel={hintLevel}
        unknownWords={unknownLemmas([exercise.word.word, ...(exercise.choices ?? [])], library)}
        savingLemma={savingLemma}
        onReveal={() => setRevealed(true)}
        onDraft={setDraft}
        onPick={(value) => {
          setPicked(value);
          checkAnswer(value);
        }}
        onCheck={() => checkAnswer(draft)}
        onHint={applyHint}
        onGiveUp={giveUp}
        onAddWord={addUnknown}
        onRate={rate}
        mascotOpen={mascotOpen}
        onMascotOpen={setCoachOpen}
      />
    </>
  );
}

function ModePicker({ onStart }: { onStart: (mode: PracticeMode) => void }) {
  const { t } = useT();
  const { current } = useProfile();
  const [open, setOpen] = useLexOpen();
  const [due, setDue] = useState<number | null>(null);
  const [weak, setWeak] = useState<number | null>(null);

  useEffect(() => {
    Promise.all([api.getDueWords(), api.getWeakWords()])
      .then(([dueWords, weakWords]) => {
        setDue(dueWords.length);
        setWeak(weakWords.length);
      })
      .catch(() => {
        setDue(0);
        setWeak(0);
      });
  }, []);

  const today = current?.practiceToday ?? 0;
  const goal = current?.dailyGoal ?? 0;
  let mood: MascotMood = "idle";
  let line = t("practice.lexChoose");
  let action: { label: string; run: () => void } | null = null;

  if ((weak ?? 0) > 0) {
    mood = "think";
    line = t("practice.lexWeak", { n: weak ?? 0 });
    action = { label: t("practice.lexStartWeak"), run: () => onStart("weak") };
  } else if ((due ?? 0) > 0) {
    mood = "think";
    line = t("practice.lexDue", { n: due ?? 0 });
    action = { label: t("practice.lexStartGap"), run: () => onStart(PRIMARY_PRACTICE_MODE) };
  } else if (due === 0 && weak === 0 && goal > 0 && today >= goal) {
    mood = "cheer";
    line = t("practice.lexGoal");
  } else if (due === 0 && weak === 0) {
    line = t("practice.lexQuiet");
  }

  return (
    <>
      <LexBubble mood={mood} line={line} open={open} onOpen={setOpen} className="mascot-practice">
        {action ? (
          <div className="mascot-actions">
            <button className="primary" type="button" onClick={action.run}>
              {action.label}
            </button>
          </div>
        ) : null}
      </LexBubble>
      <div className="practice-picker">
        <div className="eyebrow">{t("practice.eyebrow")}</div>
        <h1>{t("practice.title")}</h1>
        <p className="muted practice-picker__lead">{t("practice.hint")}</p>

        <button
          type="button"
          className="practice-hero"
          onClick={() => onStart(PRIMARY_PRACTICE_MODE)}
        >
          <div className="practice-hero__top">
            <span className="practice-hero__badge">{t("practice.gapFeatured")}</span>
            {due !== null && due > 0 ? (
              <span className="practice-hero__due">{t("practice.dueCount", { n: due })}</span>
            ) : (
              <span className="practice-hero__due practice-hero__due--empty" aria-hidden="true" />
            )}
          </div>
          <span className="practice-hero__gap" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
            <span />
          </span>
          <strong className="practice-hero__title">{t("practice.gap")}</strong>
          <span className="practice-hero__hint">{t("practice.gapHint")}</span>
          <span className="practice-hero__cta">{t("practice.startGap")}</span>
        </button>

        <h2 className="practice-secondary__title">{t("practice.otherModes")}</h2>
        <p className="muted small practice-secondary__hint">{t("practice.otherModesHint")}</p>
        <div className="practice-secondary-grid">
          {SECONDARY_PRACTICE_MODES.map((id) => (
            <button key={id} className="practice-secondary-card" type="button" onClick={() => onStart(id)}>
              <strong>{t(`practice.${id}`)}</strong>
              <span className="muted">{t(`practice.${id}Hint`)}</span>
            </button>
          ))}
        </div>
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
  hintLevel,
  unknownWords,
  savingLemma,
  onReveal,
  onDraft,
  onPick,
  onCheck,
  onHint,
  onGiveUp,
  onAddWord,
  onRate,
  mascotOpen,
  onMascotOpen,
}: {
  exercise: Exercise;
  title: string;
  revealed: boolean;
  draft: string;
  picked: string | null;
  checked: boolean;
  correct: boolean;
  busy: boolean;
  hintLevel: number;
  unknownWords: string[];
  savingLemma: string;
  onReveal: () => void;
  onDraft: (value: string) => void;
  onPick: (value: string) => void;
  onCheck: () => void;
  onHint: () => void;
  onGiveUp: () => void;
  onAddWord: (lemma: string) => void;
  onRate: (rating: Rating) => void;
  mascotOpen: boolean;
  onMascotOpen: (open: boolean) => void;
}) {
  const { t } = useT();
  const word = exercise.word;
  const lang = t(word.courseCode === "pl" ? "courseName.pl" : "courseName.en");
  const promptLabel = t(exercise.promptLabel, { lang });
  const showAnswer = exercise.type === "flashcard" ? revealed : checked;
  const ratingsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showAnswer) return;
    const timer = window.setTimeout(() => {
      ratingsRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [showAnswer]);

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
      <LexCoach
        exercise={exercise}
        hintLevel={hintLevel}
        checked={checked}
        correct={correct}
        revealed={revealed}
        unknownWords={unknownWords}
        open={mascotOpen}
        onOpen={onMascotOpen}
      />

      {exercise.type === "flashcard" ? (
        <>
          <div className="word">{word.word}</div>
          <Pronounce word={word.word} ipa={word.ipa} courseCode={word.courseCode} large />
          <p className="muted">{promptLabel}</p>
          {!revealed ? (
            <button className="primary" onClick={onReveal}>
              {t("practice.reveal")}
            </button>
          ) : null}
        </>
      ) : null}

      {exercise.type === "choice" ? (
        <>
          <p className="muted">{promptLabel}</p>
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
          {!checked ? (
            <div className="hint-actions">
              {formatWordHint(word.word) && hintLevel === 0 ? (
                <button type="button" onClick={onHint}>
                  {t("practice.needHint")}
                </button>
              ) : null}
              <button type="button" onClick={onGiveUp}>
                {t("practice.dontKnow")}
              </button>
            </div>
          ) : null}
        </>
      ) : null}

      {exercise.type === "listen" && !checked ? (
        <ListenPrompt
          exercise={exercise}
          draft={draft}
          hintLevel={hintLevel}
          onDraft={onDraft}
          onCheck={onCheck}
          onHint={onHint}
          onGiveUp={onGiveUp}
        />
      ) : null}

      {exercise.type === "translation" || exercise.type === "gap" ? (
        <TypePrompt
          exercise={exercise}
          draft={draft}
          checked={checked}
          hintLevel={hintLevel}
          onDraft={onDraft}
          onCheck={onCheck}
          onHint={onHint}
          onGiveUp={onGiveUp}
        />
      ) : null}

      {showAnswer ? (
        <>
          {exercise.type !== "flashcard" ? (
            <p className={correct ? "feedback ok" : "feedback bad"}>
              {correct
                ? t("practice.correct")
                : picked || draft
                  ? t("practice.wrongWrote", { answer: picked || draft, word: word.word })
                  : t("practice.theWord", { word: word.word })}
            </p>
          ) : null}
          {exercise.type !== "flashcard" ? (
            <>
              <div className="word">{word.word}</div>
              <Pronounce word={word.word} ipa={word.ipa} courseCode={word.courseCode} large />
            </>
          ) : null}
          <div className="definition">{word.definition || t("practice.noDefinition")}</div>
          <p>
            <strong>{t("practice.translationLabel")}:</strong> {word.translation || "—"}
          </p>
          <p>
            <em>{word.example || t("practice.noExample")}</em>{" "}
            {word.example ? (
              <SpeakButton text={word.example} courseCode={word.courseCode} label={t("practice.listenExample")} />
            ) : null}
          </p>
          {showAnswer && unknownWords.length ? (
            <AddWordOffer
              words={unknownWords}
              saving={savingLemma}
              onAdd={onAddWord}
            />
          ) : null}
          <div className="options practice-ratings" ref={ratingsRef}>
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
  hintLevel,
  onDraft,
  onCheck,
  onHint,
  onGiveUp,
}: {
  exercise: Exercise;
  draft: string;
  checked: boolean;
  hintLevel: number;
  onDraft: (value: string) => void;
  onCheck: () => void;
  onHint: () => void;
  onGiveUp: () => void;
}) {
  const { t } = useT();
  const lang = t(exercise.word.courseCode === "pl" ? "courseName.pl" : "courseName.en");
  const label =
    exercise.type === "gap"
      ? t("practice.gapPrompt")
      : exercise.word.translation
        ? t("practice.typeCourseWord", { lang })
        : t("practice.typeFromDef");

  function submit(event: FormEvent) {
    event.preventDefault();
    if (draft.trim()) onCheck();
  }

  return (
    <>
      <p className="muted">{label}</p>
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
          placeholder={t("practice.courseWord", { lang })}
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="done"
          autoFocus
          disabled={checked}
        />
        {!checked ? (
          <HintActions
            word={exercise.word.word}
            draft={draft}
            hintLevel={hintLevel}
            onHint={onHint}
            onGiveUp={onGiveUp}
          />
        ) : null}
      </form>
    </>
  );
}

function ListenPrompt({
  exercise,
  draft,
  hintLevel,
  onDraft,
  onCheck,
  onHint,
  onGiveUp,
}: {
  exercise: Exercise;
  draft: string;
  hintLevel: number;
  onDraft: (value: string) => void;
  onCheck: () => void;
  onHint: () => void;
  onGiveUp: () => void;
}) {
  const { t } = useT();
  const lang = t(exercise.word.courseCode === "pl" ? "courseName.pl" : "courseName.en");
  const audio = exercise.audio || exercise.word.word;
  const sentence = audio !== exercise.word.word;
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    return () => {
      window.speechSynthesis?.cancel();
    };
  }, [exercise.word.id]);

  function play() {
    setPlaying(true);
    void speak(audio, exercise.word.courseCode, 0.82).finally(() => setPlaying(false));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (draft.trim()) onCheck();
  }

  return (
    <>
      <p className="muted">{sentence ? t("practice.listenSentence") : t("practice.listenWord")}</p>
      <button
        type="button"
        className={playing ? "listen-play is-playing" : "listen-play"}
        onClick={play}
        aria-label={t("practice.replay")}
      >
        🔊
      </button>
      <p className="muted small">{t("practice.replay")}</p>
      <form onSubmit={submit}>
        <input
          className="answer-input"
          value={draft}
          onChange={(event) => onDraft(event.target.value)}
          placeholder={t("practice.courseWord", { lang })}
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="done"
          autoFocus
        />
        <HintActions
          word={exercise.word.word}
          draft={draft}
          hintLevel={hintLevel}
          onHint={onHint}
          onGiveUp={onGiveUp}
        />
      </form>
    </>
  );
}

function HintActions({
  word,
  draft,
  hintLevel,
  onHint,
  onGiveUp,
}: {
  word: string;
  draft: string;
  hintLevel: number;
  onHint: () => void;
  onGiveUp: () => void;
}) {
  const { t } = useT();
  const prefix = formatWordHint(word);
  return (
    <>
      <div className="hint-actions">
        <button className="primary" type="submit" disabled={!draft.trim()}>
          {t("practice.check")}
        </button>
        {prefix && hintLevel === 0 ? (
          <button type="button" onClick={onHint}>
            {t("practice.needHint")}
          </button>
        ) : null}
        <button type="button" onClick={onGiveUp}>
          {t("practice.dontKnow")}
        </button>
      </div>
    </>
  );
}

function LexCoach({
  exercise,
  hintLevel,
  checked,
  correct,
  revealed,
  unknownWords,
  open,
  onOpen,
}: {
  exercise: Exercise;
  hintLevel: number;
  checked: boolean;
  correct: boolean;
  revealed: boolean;
  unknownWords: string[];
  open: boolean;
  onOpen: (open: boolean) => void;
}) {
  const { t } = useT();
  const word = exercise.word.word;
  const prefix = formatWordHint(word);
  const showAnswer = exercise.type === "flashcard" ? revealed : checked;
  let mood: MascotMood = "idle";
  let line = t("practice.lexStuck");

  if (exercise.type === "flashcard") {
    if (revealed) {
      mood = "cheer";
      line = t("practice.lexFlashDone");
    } else {
      line = t("practice.lexFlash");
    }
  } else if (showAnswer && correct) {
    mood = "cheer";
    line = t("practice.lexCorrect");
  } else if (showAnswer) {
    mood = "think";
    line = unknownWords.length
      ? t("practice.lexRevealAdd", { word })
      : t("practice.lexReveal", { word });
  } else if (hintLevel > 0 && prefix) {
    mood = "think";
    line = t("practice.lexHint", { hint: prefix });
  }

  return <LexBubble mood={mood} line={line} open={open} onOpen={onOpen} className="mascot-practice" />;
}

function AddWordOffer({
  words,
  saving,
  onAdd,
}: {
  words: string[];
  saving: string;
  onAdd: (lemma: string) => void;
}) {
  const { t } = useT();
  return (
    <div className="hint-actions add-unknown">
      {words.map((lemma) => (
        <button
          key={lemma}
          className="primary"
          type="button"
          disabled={Boolean(saving)}
          onClick={() => onAdd(lemma)}
        >
          {saving === lemma ? t("practice.addingWord") : t("practice.addWord", { word: lemma })}
        </button>
      ))}
    </div>
  );
}
