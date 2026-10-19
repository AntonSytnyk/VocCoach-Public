import { FormEvent, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { useT } from "../i18n";
import { useProfile } from "../profile";
import {
  answersMatch,
  autoRatingForCheckedAnswer,
  buildSession,
  classifyAnswer,
  expectedExerciseAnswer,
  isDailyLessonMode,
  isPracticeMode,
  PRIMARY_PRACTICE_MODE,
  remainingDailyQuota,
  SECONDARY_PRACTICE_MODES,
  wordHintPrefix,
  xpForRating,
  type AnswerMatch,
  type Exercise,
  type PracticeMode,
} from "../practice/exercises";
import { LexBubble, useLexOpen } from "../lex";
import { type MascotMood } from "../mascot";
import { Pronounce, SpeakButton, speak } from "../speak";
import type { Rating, Word } from "../types";
import { normalizeSearch, unknownLemmas } from "../vocabSearch";

type SessionSummary = {
  xp: number;
  correct: number;
  again: number;
  total: number;
  durationMs: number;
};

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

  const [active, setActive] = useState<Exercise[] | null>(null);
  const [retries, setRetries] = useState<Exercise[]>([]);
  const [planTotal, setPlanTotal] = useState(0);
  const [completedSteps, setCompletedSteps] = useState(0);
  const [summary, setSummary] = useState<SessionSummary | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [draft, setDraft] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [answerMatch, setAnswerMatch] = useState<AnswerMatch | null>(null);
  const [gaveUp, setGaveUp] = useState(false);
  const [hintLevel, setHintLevel] = useState(0);
  const [library, setLibrary] = useState<Word[]>([]);
  const [savingLemma, setSavingLemma] = useState("");
  const [addError, setAddError] = useState("");
  const [sessionStats, setSessionStats] = useState({
    xp: 0,
    correct: 0,
    again: 0,
    streak: 0,
    bestStreak: 0,
    startedAt: 0,
  });
  const [mascotOpen, setCoachOpen] = useLexOpen();
  const [goalDone, setGoalDone] = useState(false);
  const reviewsInSessionRef = useRef(0);
  const quotaRef = useRef<{ goal: number; startToday: number } | null>(null);

  const queue = active;

  useEffect(() => {
    if (!mode) {
      setActive(null);
      setGoalDone(false);
      return;
    }

    setError("");
    setActive(null);
    setRetries([]);
    setSummary(null);
    setPlanTotal(0);
    setCompletedSteps(0);
    setGoalDone(false);
    reviewsInSessionRef.current = 0;
    quotaRef.current = null;
    resetCard();

    // Wait for the profile so the daily quota is real (avoids starting at 11/10).
    if (isDailyLessonMode(mode) && !current) {
      return;
    }

    const goal = current?.dailyGoal ?? 10;
    const startToday = current?.practiceToday ?? 0;
    const remaining = remainingDailyQuota(startToday, goal);

    if (isDailyLessonMode(mode) && remaining === 0) {
      setActive([]);
      setGoalDone(true);
      return;
    }

    Promise.all([loadDue(mode), api.getWords()])
      .then(([due, words]) => {
        setLibrary(words);
        const session = buildSession(mode === "weak" ? "mixed" : mode, due, words, {
          limit: isDailyLessonMode(mode) ? remaining : undefined,
        });
        if (isDailyLessonMode(mode)) {
          quotaRef.current = { goal, startToday };
        }
        setActive(session);
        setPlanTotal(session.length);
        setSessionStats({
          xp: 0,
          correct: 0,
          again: 0,
          streak: 0,
          bestStreak: 0,
          startedAt: Date.now(),
        });
        if (session.length > 0) {
          void api.trackEvent("lesson_started", { mode, cards: session.length });
        }
      })
      .catch((err: Error) => setError(err.message));
    // Depend on profile id (not practiceToday) so a mid-session count bump does not rebuild the queue.
  }, [mode, current?.id]);

  function start(next: PracticeMode) {
    setParams({ mode: next });
  }

  function resetCard() {
    setRevealed(false);
    setDraft("");
    setPicked(null);
    setChecked(false);
    setAnswerMatch(null);
    setGaveUp(false);
    setHintLevel(0);
    setSavingLemma("");
    setAddError("");
  }

  function checkAnswer(answer: string) {
    if (!queue?.length || checked) return;
    setGaveUp(false);
    setChecked(true);
    setAnswerMatch(classifyAnswer(answer, expectedExerciseAnswer(queue[0])));
  }

  function applyHint() {
    if (!queue?.length || checked) return;
    const word = expectedExerciseAnswer(queue[0]);
    const nextLevel = hintLevel + 1;
    const prefix = wordHintPrefix(word, nextLevel);
    if (!prefix) return;
    setHintLevel(nextLevel);
    setDraft(prefix);
  }

  function giveUp() {
    if (!queue?.length || checked) return;
    setGaveUp(true);
    setChecked(true);
    setAnswerMatch("no");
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

  async function finishCard(rating: Rating) {
    if (!queue?.length || busy) return;
    const current = queue[0];
    setBusy(true);
    try {
      const updated = await api.reviewWord(current.word.id, rating, {
        answer: current.type === "flashcard" ? "" : picked || draft,
        correct:
          current.type === "flashcard" ? undefined : answerMatch === "exact" || answerMatch === "typo",
        exerciseType: current.type,
        prompt: current.prompt,
        contextId: current.contextId,
      });
      await refresh();
      reviewsInSessionRef.current += 1;

      const xpGain = xpForRating(rating);
      const nextStats = { ...sessionStats };
      if (rating === "Again") {
        nextStats.again += 1;
        nextStats.streak = 0;
      } else {
        nextStats.correct += 1;
        nextStats.xp += xpGain;
        nextStats.streak += 1;
        nextStats.bestStreak = Math.max(nextStats.bestStreak, nextStats.streak);
      }
      setSessionStats(nextStats);

      const quota = quotaRef.current;
      const hitDailyGoal =
        isDailyLessonMode(mode) &&
        quota != null &&
        quota.startToday + reviewsInSessionRef.current >= quota.goal;

      const rest = hitDailyGoal ? [] : queue.slice(1);
      let retryQueue = hitDailyGoal ? [] : retries;
      if (!hitDailyGoal && rating === "Again") {
        retryQueue = [...retries, { ...current, word: updated }];
      } else if (rating !== "Again") {
        setCompletedSteps((n) => n + 1);
      }

      if (rest.length === 0) {
        if (retryQueue.length > 0) {
          setActive(retryQueue);
          setRetries([]);
        } else {
          setActive([]);
          if (hitDailyGoal) setGoalDone(true);
          const done: SessionSummary = {
            xp: nextStats.xp,
            correct: nextStats.correct,
            again: nextStats.again,
            total: planTotal,
            durationMs: Date.now() - sessionStats.startedAt,
          };
          setSummary(done);
          void api.trackEvent("lesson_summary", {
            mode,
            xp: done.xp,
            correct: done.correct,
            again: done.again,
            planned: planTotal,
            goalDone: hitDailyGoal,
          });
        }
      } else {
        setActive(rest);
        setRetries(retryQueue);
      }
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

  if (summary) {
    const minutes = Math.max(1, Math.round(summary.durationMs / 60_000));
    const accuracy =
      summary.correct + summary.again > 0
        ? Math.round((summary.correct / (summary.correct + summary.again)) * 100)
        : 100;
    return (
      <div className="card practice-summary">
        <div className="eyebrow">{t("practice.summaryEyebrow")}</div>
        <h1>{t("practice.summaryTitle")}</h1>
        <div className="practice-summary__grid">
          <div>
            <div className="stat">{summary.xp}</div>
            <div className="statlabel">{t("practice.summaryXp")}</div>
          </div>
          <div>
            <div className="stat">{accuracy}%</div>
            <div className="statlabel">{t("practice.summaryAccuracy")}</div>
          </div>
          <div>
            <div className="stat">{minutes}</div>
            <div className="statlabel">{t("practice.summaryMinutes")}</div>
          </div>
        </div>
        <p className="muted">
          {t("practice.summaryCards", { n: summary.correct, total: summary.total })}
          {sessionStats.bestStreak > 1
            ? ` · ${t("practice.summaryStreak", { n: sessionStats.bestStreak })}`
            : ""}
        </p>
        <div className="form-actions">
          <Link className="button primary" to="/">
            {t("nav.learn")}
          </Link>
          <button type="button" onClick={() => setParams({})}>
            {t("practice.exercises")}
          </button>
        </div>
      </div>
    );
  }

  if (!queue.length) {
    if (goalDone || (isDailyLessonMode(mode) && (current?.practiceToday ?? 0) >= (current?.dailyGoal ?? 10))) {
      return (
        <>
          <LexBubble
            mood="cheer"
            line={t("practice.lexGoal")}
            open={mascotOpen}
            onOpen={setCoachOpen}
            className="mascot-practice"
          >
            <div className="mascot-actions">
              <Link className="button primary" to="/">
                {t("nav.learn")}
              </Link>
            </div>
          </LexBubble>
          <div className="card empty">
            <h2>{t("practice.goalDoneTitle")}</h2>
            <p className="muted">{t("practice.goalDoneHint")}</p>
            <div className="form-actions" style={{ justifyContent: "center" }}>
              <Link className="button primary" to="/">
                {t("nav.learn")}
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
        : isDailyLessonMode(mode)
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
              : isDailyLessonMode(mode)
                ? t("practice.noGap")
                : mode === "translation"
                  ? t("practice.noTranslation")
                  : t("practice.noWords")}
          </h2>
          <p className="muted">
            {mode === "weak"
              ? t("practice.noWeakHint")
              : isDailyLessonMode(mode)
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
  const progressPct = planTotal ? Math.min(100, Math.round((completedSteps / planTotal) * 100)) : 0;
  const showAnswer = exercise.type === "flashcard" ? revealed : checked;

  return (
    <div className="practice-session">
      <div className="practice-toolbar">
        <button type="button" className="text-link" onClick={() => setParams({})}>
          {t("practice.exercises")}
        </button>
        <span className="muted small">
          {sessionStats.streak > 0 ? t("practice.inARow", { n: sessionStats.streak }) : null}
          {current
            ? ` · ${t("practice.todayCount", { today: current.practiceToday, goal: current.dailyGoal })}`
            : ""}
        </span>
      </div>
      <div className="practice-progress" aria-hidden="true">
        <div style={{ width: `${progressPct}%` }} />
      </div>
      {addError ? <p className="error">{addError}</p> : null}
      <ExerciseCard
        key={`${exercise.word.id}-${exercise.type}-${completedSteps}`}
        exercise={exercise}
        title={title}
        revealed={revealed}
        draft={draft}
        picked={picked}
        checked={checked}
        answerMatch={answerMatch}
        gaveUp={gaveUp}
        busy={busy}
        hintLevel={hintLevel}
        unknownWords={unknownLemmas([exercise.word.word, ...(exercise.choices ?? [])], library)}
        savingLemma={savingLemma}
        onReveal={() => setRevealed(true)}
        onDraft={setDraft}
        onPick={(value) => {
          setPicked(value);
          setChecked(true);
          setAnswerMatch(classifyAnswer(value, expectedExerciseAnswer(exercise)));
        }}
        onCheck={() => checkAnswer(draft)}
        onHint={applyHint}
        onGiveUp={giveUp}
        onAddWord={addUnknown}
      />
      <PracticeBottomBar
        exercise={exercise}
        revealed={revealed}
        checked={checked}
        showAnswer={showAnswer}
        answerMatch={answerMatch}
        gaveUp={gaveUp}
        hintLevel={hintLevel}
        draft={draft}
        busy={busy}
        onCheck={() => checkAnswer(draft)}
        onContinue={() => {
          if (!answerMatch) return;
          void finishCard(autoRatingForCheckedAnswer(answerMatch, hintLevel, gaveUp));
        }}
        onTooEasy={() => void finishCard("Easy")}
        onFlash={(rating) => void finishCard(rating)}
        onReveal={() => setRevealed(true)}
      />
    </div>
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

  const dailyDone = goal > 0 && today >= goal;

  if (dailyDone) {
    mood = "cheer";
    line = t("practice.lexGoal");
    action = null;
  } else if ((weak ?? 0) > 0) {
    mood = "think";
    line = t("practice.lexWeak", { n: weak ?? 0 });
    action = { label: t("practice.lexStartWeak"), run: () => onStart("weak") };
  } else if ((due ?? 0) > 0) {
    mood = "think";
    line = t("practice.lexDue", { n: due ?? 0 });
    action = { label: t("practice.lexStartLesson"), run: () => onStart(PRIMARY_PRACTICE_MODE) };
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
          disabled={dailyDone}
          onClick={() => {
            if (!dailyDone) onStart(PRIMARY_PRACTICE_MODE);
          }}
        >
          <div className="practice-hero__top">
            <span className="practice-hero__badge">{t("practice.lessonFeatured")}</span>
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
          <strong className="practice-hero__title">{t("practice.lesson")}</strong>
          <span className="practice-hero__hint">{t("practice.lessonHint")}</span>
          <span className="practice-hero__cta">{t("practice.startLesson")}</span>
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
  answerMatch,
  gaveUp,
  busy: _busy,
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
}: {
  exercise: Exercise;
  title: string;
  revealed: boolean;
  draft: string;
  picked: string | null;
  checked: boolean;
  answerMatch: AnswerMatch | null;
  gaveUp: boolean;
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
}) {
  const { t } = useT();
  const word = exercise.word;
  const lang = t(word.courseCode === "pl" ? "courseName.pl" : "courseName.en");
  const promptLabel = t(exercise.promptLabel, { lang });
  const showAnswer = exercise.type === "flashcard" ? revealed : checked;
  const correct = answerMatch === "exact" || answerMatch === "typo";

  return (
    <div className="practice card practice-card">
      <div className="eyebrow">
        {title} · {word.level}
      </div>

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

      {exercise.type === "choice" || exercise.type === "wordBank" || exercise.type === "contextPick" ? (
        <>
          <p className="muted">{promptLabel}</p>
          {exercise.type === "wordBank" ? (
            <p className="gap-text">{exercise.prompt}</p>
          ) : exercise.type === "contextPick" ? (
            <div className="word">{exercise.prompt}</div>
          ) : (
            <div className="definition">{exercise.prompt}</div>
          )}
          {exercise.formHint ? (
            <p className="muted small">{t("practice.formHint", { form: exercise.targetForm || word.word })}</p>
          ) : null}
          <div className="options">
            {exercise.choices?.map((choice) => {
              const isPicked = picked === choice;
              const expected = exercise.expectedAnswer || word.word;
              const isGold = answersMatch(choice, expected);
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
            <HintActions
              word={word.word}
              draft={draft}
              hintLevel={hintLevel}
              onHint={onHint}
              onGiveUp={onGiveUp}
              hideSubmit
            />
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

      {showAnswer && exercise.type !== "flashcard" ? (
        <>
          <p className={correct ? "feedback ok" : "feedback bad"}>
            {answerMatch === "typo"
              ? t("practice.almostTypo", { word: exercise.expectedAnswer || word.word })
              : correct
                ? t("practice.correct")
                : gaveUp
                  ? t("practice.theWord", { word: word.word })
                  : picked || draft
                    ? t("practice.wrongWrote", { answer: picked || draft, word: word.word })
                    : t("practice.theWord", { word: word.word })}
          </p>
          <div className="word">{word.word}</div>
          <Pronounce word={word.word} ipa={word.ipa} courseCode={word.courseCode} large />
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
          {unknownWords.length ? (
            <AddWordOffer words={unknownWords} saving={savingLemma} onAdd={onAddWord} />
          ) : null}
        </>
      ) : null}
      {showAnswer && exercise.type === "flashcard" ? (
        <>
          <div className="definition">{word.definition || t("practice.noDefinition")}</div>
          <p>
            <strong>{t("practice.translationLabel")}:</strong> {word.translation || "—"}
          </p>
        </>
      ) : null}
    </div>
  );
}

function PracticeBottomBar({
  exercise,
  revealed,
  checked,
  showAnswer,
  answerMatch,
  gaveUp,
  hintLevel,
  draft,
  busy,
  onCheck,
  onContinue,
  onTooEasy,
  onFlash,
  onReveal,
}: {
  exercise: Exercise;
  revealed: boolean;
  checked: boolean;
  showAnswer: boolean;
  answerMatch: AnswerMatch | null;
  gaveUp: boolean;
  hintLevel: number;
  draft: string;
  busy: boolean;
  onCheck: () => void;
  onContinue: () => void;
  onTooEasy: () => void;
  onFlash: (rating: Rating) => void;
  onReveal: () => void;
}) {
  const { t } = useT();
  const auto = exercise.type !== "flashcard";
  const canCheck = auto && !checked && draft.trim().length > 0;
  const ok = answerMatch === "exact" || answerMatch === "typo";

  return (
    <div
      className={`practice-bottom-bar${showAnswer ? (ok ? " is-ok" : " is-bad") : ""}`}
      role="region"
      aria-label={t("practice.bottomBar")}
    >
      {!showAnswer && exercise.type === "flashcard" && !revealed ? (
        <button type="button" className="primary" onClick={onReveal}>
          {t("practice.reveal")}
        </button>
      ) : null}
      {!showAnswer && auto ? (
        <button type="button" className="primary" disabled={!canCheck} onClick={onCheck}>
          {t("practice.check")}
        </button>
      ) : null}
      {showAnswer && exercise.type === "flashcard" ? (
        <div className="practice-bottom-bar__row">
          <button type="button" disabled={busy} onClick={() => onFlash("Again")}>
            {t("practice.flashAgain")}
          </button>
          <button type="button" className="primary" disabled={busy} onClick={() => onFlash("Good")}>
            {t("practice.flashGood")}
          </button>
        </div>
      ) : null}
      {showAnswer && auto ? (
        <div className="practice-bottom-bar__row">
          <button type="button" className="primary" disabled={busy} onClick={onContinue}>
            {t("practice.next")}
          </button>
          {ok && !gaveUp && hintLevel === 0 ? (
            <button type="button" className="text-link" disabled={busy} onClick={onTooEasy}>
              {t("practice.tooEasy")}
            </button>
          ) : null}
        </div>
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
  const [showTranslation, setShowTranslation] = useState(false);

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
      {exercise.type === "gap" && exercise.formHint ? (
        <p className="muted small">{t("practice.formHint", { form: exercise.targetForm || exercise.word.word })}</p>
      ) : null}
      {exercise.type === "gap" && exercise.sentenceTranslation ? (
        <button type="button" className="text-link small" onClick={() => setShowTranslation((v) => !v)}>
          {showTranslation ? t("practice.hideSentenceTranslation") : t("practice.showSentenceTranslation")}
        </button>
      ) : null}
      {showTranslation && exercise.sentenceTranslation ? (
        <p className="muted small">{exercise.sentenceTranslation}</p>
      ) : null}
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
            word={exercise.expectedAnswer || exercise.word.word}
            draft={draft}
            hintLevel={hintLevel}
            onHint={onHint}
            onGiveUp={onGiveUp}
            hideSubmit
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
    void speak(audio, exercise.word.courseCode, 0.7).finally(() => setPlaying(false));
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
          hideSubmit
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
  hideSubmit,
}: {
  word: string;
  draft: string;
  hintLevel: number;
  onHint: () => void;
  onGiveUp: () => void;
  hideSubmit?: boolean;
}) {
  const { t } = useT();
  const canHintMore = Boolean(wordHintPrefix(word, hintLevel + 1));
  return (
    <div className="hint-actions">
      {!hideSubmit ? (
        <button className="primary" type="submit" disabled={!draft.trim()}>
          {t("practice.check")}
        </button>
      ) : null}
      {canHintMore ? (
        <button type="button" onClick={onHint}>
          {hintLevel === 0 ? t("practice.needHint") : t("practice.moreHint")}
        </button>
      ) : null}
      <button type="button" onClick={onGiveUp}>
        {t("practice.dontKnow")}
      </button>
    </div>
  );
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
