import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { api, isApiNetworkError } from "../api";
import { CourseFlag } from "../flag";
import LearningPath, { type PathNode } from "../components/LearningPath";
import { useT } from "../i18n";
import { nativeLangMeta } from "../languages";
import { useProfile } from "../profile";
import type { Stats } from "../types";

function topicLabel(t: (key: string) => string, key: string) {
  const id = `topic.${key}`;
  const label = t(id);
  return label === id ? key : label;
}

export default function Dashboard() {
  const { current } = useProfile();
  const { t } = useT();
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState("");

  function loadStats() {
    setError("");
    api
      .getStats()
      .then(setStats)
      .catch((err: Error) =>
        setError(isApiNetworkError(err) ? t("dash.loadError") : err.message),
      );
  }

  useEffect(() => {
    loadStats();
  }, [current?.id, current?.courseCode]);

  useEffect(() => {
    if (!error) return;
    const retry = () => {
      if (document.visibilityState === "visible") loadStats();
    };
    document.addEventListener("visibilitychange", retry);
    window.addEventListener("pageshow", retry);
    return () => {
      document.removeEventListener("visibilitychange", retry);
      window.removeEventListener("pageshow", retry);
    };
  }, [error, current?.id, current?.courseCode]);

  const pathNodes = useMemo((): PathNode[] => {
    if (!stats) return [];
    const due = stats.due;
    const weak = stats.weak ?? 0;
    const goal = current?.dailyGoal || 10;
    const today = current?.practiceToday ?? 0;
    const goalMet = today >= goal;
    const mastery = stats.masteryPercent ?? 0;

    const practiceState =
      due > 0 ? "active" : goalMet ? "done" : today > 0 ? "ready" : "active";
    const mistakesState =
      weak > 0 && due === 0 && !goalMet ? "active" : weak > 0 ? "ready" : "muted";

    return [
      {
        id: "practice",
        to: "/practice?mode=gap",
        titleKey: "dash.pathPractice",
        hintKey: due > 0 ? "dash.pathPracticeDue" : "dash.pathPracticeOk",
        hintVars: due > 0 ? { n: due } : undefined,
        state: practiceState,
        icon: "practice",
      },
      {
        id: "vocab",
        to: "/vocabulary",
        titleKey: "dash.pathVocab",
        hintKey: "dash.pathVocabHint",
        state: stats.total > 0 ? "ready" : "muted",
        icon: "vocab",
      },
      {
        id: "add",
        to: "/words/new",
        titleKey: "dash.pathAdd",
        hintKey: "dash.pathAddHint",
        state: "ready",
        icon: "add",
      },
      {
        id: "text",
        to: "/from-text",
        titleKey: "dash.pathText",
        hintKey: "dash.pathTextHint",
        state: "ready",
        icon: "text",
      },
      {
        id: "suggest",
        to: "/suggest",
        titleKey: "dash.pathSuggest",
        hintKey: "dash.pathSuggestHint",
        state: "ready",
        icon: "suggest",
      },
      {
        id: "mistakes",
        to: "/mistakes",
        titleKey: "dash.pathMistakes",
        hintKey: weak > 0 ? "dash.pathMistakesActive" : "dash.pathMistakesClear",
        state: mistakesState,
        icon: "mistakes",
      },
      {
        id: "chest",
        to: "/vocabulary",
        titleKey: "dash.pathChest",
        hintKey: "dash.pathChestHint",
        state: mastery >= 25 ? "done" : mastery > 0 ? "ready" : "muted",
        icon: "chest",
      },
    ];
  }, [stats, current?.dailyGoal, current?.practiceToday]);

  const mascot = useMemo(() => {
    const name = current?.name?.split(/\s+/)[0] || "";
    const due = stats?.due ?? 0;
    const goal = current?.dailyGoal || 10;
    const today = current?.practiceToday ?? 0;
    const streak = current?.streak ?? 0;
    if (!stats) return { line: "", mood: "idle" as const };
    if (today >= goal) return { line: t("dash.mascotGoal"), mood: "cheer" as const };
    if (due > 0) return { line: t("dash.mascotDue", { n: due }), mood: "idle" as const };
    if (streak > 2) return { line: t("dash.mascotStreak"), mood: "cheer" as const };
    return { line: t("dash.mascotHello", { name }), mood: "idle" as const };
  }, [stats, current, t]);

  if (error) {
    return (
      <div className="card empty">
        <p>{error}</p>
        <button className="primary" type="button" onClick={loadStats}>
          {t("dash.retry")}
        </button>
      </div>
    );
  }

  if (!stats || !current) {
    return <p className="muted">{t("dash.loading")}</p>;
  }

  const native = nativeLangMeta(current.nativeLang);
  const goal = current.dailyGoal || 10;
  const today = current.practiceToday ?? 0;
  const goalPercent = Math.min(100, Math.round((today / goal) * 100));
  const streak = current.streak ?? 0;
  const focusTopic = topicLabel(t, stats.focus.topic);
  const levelRow = stats.levels.find((row) => row.key === stats.focus.level);

  return (
    <div className="dash-home">
      <div className="dash-status" role="group" aria-label={t("dash.statusLabel")}>
        <Link to="/courses" className="dash-pill dash-pill--course">
          <CourseFlag code={current.courseCode} size={28} />
          <span>{current.level}</span>
        </Link>
        <div className="dash-pill dash-pill--streak">
          <span aria-hidden="true">🔥</span>
          <span>{streak}</span>
        </div>
        <div className="dash-pill dash-pill--due" title={t("dash.due")}>
          <span className="dash-pill__label">{t("dash.due")}</span>
          <strong>{stats.due}</strong>
        </div>
        <div className="dash-pill dash-pill--goal" title={t("dash.today")}>
          <span className="dash-pill__label">{t("dash.today")}</span>
          <strong>{today}/{goal}</strong>
        </div>
      </div>

      <section className="dash-unit" aria-labelledby="dash-unit-title">
        <div className="dash-unit__glow" aria-hidden="true" />
        <p className="dash-unit__kicker">
          {t("dash.unitKicker", { level: stats.focus.level })}
        </p>
        <h1 id="dash-unit-title" className="dash-unit__title">{focusTopic}</h1>
        <p className="dash-unit__meta">
          {t("dash.learning", {
            course: current.courseName,
            name: current.name,
            level: current.level,
            lang: native.nativeName,
          })}
        </p>
        <div className="dash-unit__progress">
          <div className="progress" aria-hidden="true">
            <div style={{ width: `${goalPercent}%` }} />
          </div>
          <p className="dash-unit__progress-text">
            {today >= goal ? t("dash.goalDone") : t("dash.goalLeft", { n: Math.max(0, goal - today) })}
          </p>
        </div>
        {levelRow?.hole ? (
          <Link className="dash-unit__cta" to="/suggest">
            {t("dash.unitFillGap")}
          </Link>
        ) : (
          <Link className="dash-unit__cta" to="/practice?mode=gap">
            {stats.due > 0 ? t("dash.start") : t("dash.pathPractice")}
          </Link>
        )}
      </section>

      <div className="dash-levels">
        <h2 className="dash-section-title">{t("dash.levels")}</h2>
        <p className="muted small dash-section-hint">{t("dash.progressHint")}</p>
        <ul className="dash-level-rings">
          {stats.levels.map((row) => {
            const pct = row.total ? Math.round((row.mastered / row.total) * 100) : 0;
            const focused = row.key === stats.focus.level;
            return (
              <li key={row.key} className="dash-level-item">
                <Link
                  to={row.hole ? "/suggest" : "/vocabulary"}
                  className={`dash-level-ring${row.hole ? " has-hole" : ""}${focused ? " is-focus" : ""}`}
                  title={row.hole ? t("dash.holeHint", { n: 3 }) : undefined}
                  aria-current={focused ? "true" : undefined}
                >
                  <span
                    className="dash-level-ring__arc"
                    style={{ "--pct": pct } as CSSProperties}
                    aria-hidden="true"
                  />
                  <span className="dash-level-ring__label">{row.key}</span>
                </Link>
                <span className={`dash-level-ring__caption${row.hole ? " is-hole" : ""}`}>
                  {row.hole ? t("dash.hole") : focused ? t("dash.levelFocus") : ""}
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      <LearningPath nodes={pathNodes} mascotLine={mascot.line} mascotMood={mascot.mood} />

      <aside className="dash-stats-strip" aria-label={t("dash.quick")}>
        <div>
          <span className="dash-stats-strip__n">{stats.mastered}</span>
          <span className="muted small">{t("dash.statMastered")}</span>
        </div>
        <div>
          <span className="dash-stats-strip__n">{stats.weak ?? 0}</span>
          <span className="muted small">{t("dash.weak")}</span>
        </div>
        <div>
          <span className="dash-stats-strip__n">{stats.masteryPercent}%</span>
          <span className="muted small">{t("dash.statMastery")}</span>
        </div>
      </aside>
    </div>
  );
}
