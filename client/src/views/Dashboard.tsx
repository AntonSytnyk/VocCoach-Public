import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, isApiNetworkError } from "../api";
import LessonPath, { buildLessonNodes } from "../components/LessonPath";
import XpRing from "../components/XpRing";
import { useT } from "../i18n";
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

  const goal = current.dailyGoal || 10;
  const today = current.practiceToday ?? 0;
  const left = Math.max(0, goal - today);
  const streak = current.streak ?? 0;
  const weak = stats.weak ?? 0;
  const focusTopic = topicLabel(t, stats.focus.topic);
  const levelRow = stats.levels.find((row) => row.key === stats.focus.level);
  const wordsInFocus = levelRow?.total ?? stats.total;
  const masteredInFocus = levelRow?.mastered ?? 0;
  // Index of the current node on the section path (0 = Lesson 1).
  const unitDone =
    masteredInFocus >= 10
      ? 6
      : masteredInFocus >= 7
        ? 4
        : masteredInFocus >= 4
          ? 3
          : masteredInFocus >= 2
            ? 2
            : masteredInFocus >= 1 || today > 0
              ? 1
              : 0;
  const unitPct = Math.round((unitDone / 6) * 100);
  const contextsTotal =
    stats.topics.reduce((sum, row) => sum + row.total, 0) || stats.total;
  const showDoneUnit = masteredInFocus >= 3 || unitDone >= 2;
  const pathNodes = buildLessonNodes(unitDone);
  const currentNode = pathNodes.find((n) => n.state === "current") ?? pathNodes[0];
  const lessonCta = currentNode
    ? `${t(currentNode.titleKey, currentNode.titleVars)} · ~4 ${t("dash.min")}`
    : t("dash.lessonCta");

  return (
    <div className="proto-page hub-page dash-home">
      <section className="card today">
        <XpRing value={today} goal={goal} size={84} />
        <div>
          <div className="eyebrow">{t("dash.todayBlock")}</div>
          <h2>{left > 0 ? t("dash.todayHeadline", { n: left }) : t("dash.goalDone")}</h2>
          <p className="muted small">
            {today >= goal
              ? t("dash.mascotGoal")
              : t("dash.todayStreakHint", { n: streak + 1 })}
          </p>
        </div>
        {today >= goal ? (
          <Link className="button primary btn" to="/vocabulary">
            {t("dash.goalDoneCta")}
          </Link>
        ) : (
          <Link className="button primary btn" to={currentNode?.to ?? "/practice?mode=lesson"}>
            {lessonCta}
          </Link>
        )}
      </section>

      {weak > 0 ? (
        <Link className="weak-banner" to="/mistakes">
          <span aria-hidden="true">🏋️</span>
          <span>
            <b>{t("dash.weakBanner", { n: weak })}</b>
            <span className="muted"> {t("dash.weakBannerSuffix")}</span>
          </span>
          <span className="weak-banner__chev" aria-hidden="true">›</span>
        </Link>
      ) : null}

      {showDoneUnit ? (
        <div className="unit done-unit">
          <span className="unit-check" aria-hidden="true">✓</span>
          <div>
            <b>{t("dash.unitDoneTitle")}</b>
            <div className="muted small">
              {t("dash.unitDoneMeta", { n: Math.min(masteredInFocus || stats.mastered, 10) })}
            </div>
          </div>
        </div>
      ) : null}

      <section className="unit">
        <div className="unit-head">
          <div>
            <div className="unit-k">{t("dash.unitKicker", { level: stats.focus.level })}</div>
            <h2>{focusTopic}</h2>
            <p>
              {t("dash.unitMeta", {
                words: wordsInFocus,
                contexts: contextsTotal,
              })}
            </p>
          </div>
          <Link className="unit-btn" to="/vocabulary">
            📖 {t("dock.words")}
          </Link>
        </div>
        <div
          className="unit-prog"
          role="progressbar"
          aria-valuenow={unitDone}
          aria-valuemin={0}
          aria-valuemax={6}
        >
          <i style={{ width: `${unitPct}%` }} />
        </div>
      </section>

      <LessonPath nodes={pathNodes} />

      <div className="unit locked">
        <span aria-hidden="true">🔒</span>
        <div>
          <b>{t("dash.unitLockedTitle")}</b>
          <div className="small">{t("dash.unitLockedHint")}</div>
        </div>
      </div>
    </div>
  );
}
