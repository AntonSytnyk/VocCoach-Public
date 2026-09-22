import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api";
import { useT } from "../i18n";
import { lessonSize, readTodayLesson, writeTodayLesson } from "../lesson";
import { nativeLangMeta } from "../languages";
import { useProfile } from "../profile";
import type { CefrLevel, Coverage, Stats } from "../types";

export default function Dashboard() {
  const { current, refresh } = useProfile();
  const { t } = useT();
  const navigate = useNavigate();
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState("");
  const [lessonError, setLessonError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .getStats()
      .then(setStats)
      .catch((err: Error) => setError(err.message));
  }, [current?.id, current?.courseCode]);

  if (error) {
    return <div className="card empty">{error}</div>;
  }

  if (!stats) {
    return <p className="muted">{t("dash.loading")}</p>;
  }

  const native = nativeLangMeta(current?.nativeLang);
  const goal = current?.dailyGoal || 10;
  const today = current?.practiceToday ?? 0;
  const goalPercent = Math.min(100, Math.round((today / goal) * 100));
  const streak = current?.streak ?? 0;
  const pack = lessonSize(goal);
  const saved =
    current ? readTodayLesson(current.id, current.courseCode) : null;
  const focus = stats.focus ?? { level: current?.level ?? "B2", topic: "" };

  async function startLesson(options?: { level?: CefrLevel; topic?: string; fresh?: boolean }) {
    if (!current || busy) return;
    setLessonError("");
    if (!options?.fresh && saved?.ids.length) {
      navigate(`/practice?mode=lesson&ids=${saved.ids.join(",")}`);
      return;
    }
    setBusy(true);
    try {
      const result = await api.startLesson({
        count: pack,
        level: options?.level,
        topic: options?.topic,
      });
      if (!result.words.length) {
        setLessonError(t("dash.lessonNone"));
        return;
      }
      writeTodayLesson(current.id, current.courseCode, {
        ids: result.words.map((word) => word.id),
        level: result.level,
        topic: result.topic,
      });
      await refresh();
      const nextStats = await api.getStats();
      setStats(nextStats);
      navigate(`/practice?mode=lesson&ids=${result.words.map((word) => word.id).join(",")}`);
    } catch (err) {
      setLessonError(err instanceof Error ? err.message : t("dash.lessonError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="eyebrow">{t("dash.eyebrow")}</div>
      <h1>{t("dash.title")}</h1>
      <p className="muted">
        {current
          ? t("dash.learning", {
              course: current.courseName,
              name: current.name,
              level: current.level,
              lang: native.nativeName,
            })
          : t("dash.title")}
      </p>

      <div className="grid">
        <div className="card">
          <div className="stat">{streak}</div>
          <div className="statlabel">{t("dash.streak")}</div>
        </div>
        <div className="card">
          <div className="stat">
            {today}/{goal}
          </div>
          <div className="statlabel">{t("dash.today")}</div>
        </div>
        <div className="card">
          <div className="stat">{stats.due}</div>
          <div className="statlabel">{t("dash.due")}</div>
        </div>
        <div className="card">
          <div className="stat">{stats.weak ?? 0}</div>
          <div className="statlabel">{t("dash.weak")}</div>
        </div>
      </div>

      <div className="card lesson-card">
        <div className="eyebrow">{t("dash.lessonEyebrow")}</div>
        <h2>{t("dash.lesson")}</h2>
        <p className="muted">
          {t("dash.lessonHint", {
            n: pack,
            level: focus.level,
            topic: topicLabel(t, focus.topic),
          })}
        </p>
        {lessonError ? <p className="error">{lessonError}</p> : null}
        <div className="form-actions">
          <button
            className="primary"
            type="button"
            disabled={busy}
            onClick={() => void startLesson()}
          >
            {busy
              ? t("dash.lessonBusy")
              : saved?.ids.length
                ? t("dash.lessonContinue", { n: saved.ids.length })
                : t("dash.lessonStart", { n: pack })}
          </button>
          {saved?.ids.length ? (
            <button type="button" disabled={busy} onClick={() => void startLesson({ fresh: true })}>
              {t("dash.lessonMore", { n: pack })}
            </button>
          ) : null}
        </div>
      </div>

      <div className="grid2" style={{ marginTop: 18 }}>
        <CoverageCard
          title={t("dash.levels")}
          rows={stats.levels ?? []}
          label={(key) => key}
          onOpen={(key) => void startLesson({ level: key as CefrLevel, fresh: true })}
          busy={busy}
        />
        <CoverageCard
          title={t("dash.topics")}
          rows={stats.topics ?? []}
          label={(key) => topicLabel(t, key)}
          onOpen={(key) => void startLesson({ topic: key === "other" ? undefined : key, fresh: true })}
          busy={busy}
        />
      </div>

      <div className="grid2" style={{ marginTop: 18 }}>
        <div className="card">
          <h2>{streak ? t("dash.streakN", { n: streak }) : t("dash.startStreak")}</h2>
          <div className="progress">
            <div style={{ width: `${goalPercent}%` }} />
          </div>
          <p className="muted small">
            {today >= goal ? t("dash.goalDone") : t("dash.goalLeft", { n: Math.max(0, goal - today) })}
          </p>
        </div>
        <div className="card">
          <h2>{t("dash.quick")}</h2>
          <p className="muted">{t("dash.quickHint")}</p>
          <div className="form-actions">
            <Link className="button primary" to="/practice">
              {t("dash.start")}
            </Link>
            <Link className="button" to="/from-text">
              {t("dash.fromText")}
            </Link>
            <Link className="button" to="/suggest">
              {t("dash.suggest")}
            </Link>
            <Link className="button" to="/mistakes">
              {t("dash.errors")}
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}

function topicLabel(t: (key: string) => string, topic: string) {
  if (!topic) return t("suggest.anyTopic");
  const key = `suggest.topics.${topic}`;
  const label = t(key);
  return label === key ? topic : label;
}

function CoverageCard({
  title,
  rows,
  label,
  onOpen,
  busy,
}: {
  title: string;
  rows: Coverage[];
  label: (key: string) => string;
  onOpen: (key: string) => void;
  busy: boolean;
}) {
  const { t } = useT();
  const max = Math.max(8, ...rows.map((row) => row.total));
  return (
    <div className="card">
      <h2>{title}</h2>
      <p className="muted small">{t("dash.progressHint")}</p>
      <div className="coverage">
        {rows.map((row) => (
          <button
            key={row.key}
            type="button"
            className={row.hole ? "coverage-row is-hole" : "coverage-row"}
            disabled={busy}
            onClick={() => onOpen(row.key)}
          >
            <span className="coverage-label">{label(row.key)}</span>
            <span className="coverage-bar" aria-hidden="true">
              <span style={{ width: `${Math.round((row.total / max) * 100)}%` }} />
            </span>
            <span className="coverage-count">{row.total}</span>
            {row.hole ? <span className="coverage-hole">{t("dash.hole")}</span> : null}
          </button>
        ))}
      </div>
    </div>
  );
}
