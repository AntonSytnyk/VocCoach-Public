import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, isApiNetworkError } from "../api";
import { useT } from "../i18n";
import { nativeLangMeta } from "../languages";
import { Mascot, mascotLineKey, mascotMood } from "../mascot";
import { useProfile } from "../profile";
import type { Stats } from "../types";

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

  if (!stats) {
    return <p className="muted">{t("dash.loading")}</p>;
  }

  const native = nativeLangMeta(current?.nativeLang);
  const goal = current?.dailyGoal || 10;
  const today = current?.practiceToday ?? 0;
  const goalPercent = Math.min(100, Math.round((today / goal) * 100));
  const streak = current?.streak ?? 0;
  const coach = {
    due: stats.due,
    today,
    goal,
    streak,
    name: current?.name || "",
  };

  return (
    <>
      <div className="mascot-row">
        <Mascot mood={mascotMood(coach)} />
        <div className="mascot-bubble">
          <strong>Lex</strong>
          <p>{t(mascotLineKey(coach), { name: coach.name, n: stats.due })}</p>
        </div>
      </div>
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
