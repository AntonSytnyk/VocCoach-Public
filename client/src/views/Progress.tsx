import { useEffect, useMemo, useState } from "react";
import { api } from "../api";
import WeekStreak from "../components/WeekStreak";
import { useT } from "../i18n";
import { useProfile } from "../profile";
import { CEFR_LEVELS, type Stats, type Word } from "../types";

const WEEK_KEYS = [
  "dash.weekWed",
  "dash.weekThu",
  "dash.weekFri",
  "dash.weekSat",
  "dash.weekSun",
  "dash.weekMon",
  "dash.weekTue",
];

export default function Progress() {
  const { t } = useT();
  const { current } = useProfile();
  const [stats, setStats] = useState<Stats | null>(null);
  const [words, setWords] = useState<Word[]>([]);

  useEffect(() => {
    api.getStats().then(setStats).catch(() => setStats(null));
    api.getWords().then(setWords).catch(() => setWords([]));
  }, [current?.id, current?.courseCode]);

  const ctxOk = useMemo(
    () => words.reduce((sum, w) => sum + (w.contextsMastered ?? 0), 0),
    [words],
  );
  const ownCtx = useMemo(
    () =>
      words.reduce(
        (sum, w) => sum + (w.contexts?.filter((c) => c.source !== "ai").length ?? 0),
        0,
      ),
    [words],
  );

  if (!stats || !current) {
    return (
      <div className="proto-page hub-page">
        <div className="page-h">
          <h1>{t("progress.title")}</h1>
        </div>
        <p className="muted">{t("common.loading")}</p>
      </div>
    );
  }

  const goal = current.dailyGoal || 10;
  const todayXp = current.practiceToday ?? 0;
  const streak = current.streak ?? 0;
  const practicedToday = todayXp > 0;
  const weekXp = Array(6).fill(0).concat(todayXp);
  const weekSum = weekXp.reduce((a, b) => a + b, 0);
  const maxChart = Math.max(...weekXp, goal) * 1.15;
  const goalLineBottom = 24 + (goal / maxChart) * 126;

  const focusLevel = stats.focus.level;
  const levelIdx = CEFR_LEVELS.indexOf(focusLevel);
  const levelRow = stats.levels.find((row) => row.key === focusLevel);
  const mastered = levelRow?.mastered ?? stats.mastered;
  const familiar = stats.familiar;
  const levelTotal = levelRow?.total ?? stats.total;
  const levelPct = levelTotal
    ? Math.min(100, ((mastered + familiar * 0.5) / levelTotal) * 100)
    : 0;

  const accuracy =
    stats.due + stats.mastered > 0
      ? Math.round((stats.mastered / Math.max(1, stats.mastered + stats.learning)) * 100)
      : null;

  return (
    <div className="proto-page hub-page">
      <div className="page-h">
        <h1>{t("progress.title")}</h1>
      </div>

      <div className="stat-grid">
        <div className="stat-tile">
          <span className="stat-tile__ic stat-tile__ic--fire" aria-hidden="true">🔥</span>
          <div>
            <b>{streak}</b>
            <span>{t("progress.statStreak")}</span>
          </div>
        </div>
        <div className="stat-tile">
          <span className="stat-tile__ic stat-tile__ic--xp" aria-hidden="true">⚡</span>
          <div>
            <b>{weekSum}</b>
            <span>{t("progress.statWeekXp")}</span>
          </div>
        </div>
        <div className="stat-tile">
          <span className="stat-tile__ic stat-tile__ic--brand" aria-hidden="true">❝</span>
          <div>
            <b>{ctxOk}</b>
            <span>{t("progress.statContexts")}</span>
          </div>
        </div>
        <div className="stat-tile">
          <span className="stat-tile__ic stat-tile__ic--ok" aria-hidden="true">◎</span>
          <div>
            <b>{accuracy != null ? `${accuracy}%` : "—"}</b>
            <span>{t("progress.statAccuracy")}</span>
          </div>
        </div>
      </div>

      <section className="card">
        <h3>{t("progress.streakTitle")}</h3>
        <WeekStreak streak={streak} practicedToday={practicedToday} />
        <p className="muted small progress-freeze-hint">
          <span className="progress-freeze-hint__ic" aria-hidden="true">❄️</span>
          {t("progress.freezeHint", { n: 0, record: streak })}
        </p>
      </section>

      <section className="card">
        <h3>{t("progress.chartTitle")}</h3>
        <div className="chart">
          <div className="goal-line" style={{ bottom: `${goalLineBottom}px` }}>
            <span>{t("progress.chartGoal", { n: goal })}</span>
          </div>
          {weekXp.map((value, index) => (
            <div
              key={WEEK_KEYS[index]}
              className={`bar${index === 6 ? " today" : ""}`}
              title={`${value} XP`}
            >
              <i style={{ height: `${(value / maxChart) * 126}px` }} />
              <span>{t(WEEK_KEYS[index])}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <h3>{t("progress.levelTitle")}</h3>
        <div className="ladder">
          {CEFR_LEVELS.map((level, index) => {
            let cls = "";
            if (index < levelIdx) cls = "done";
            else if (index === levelIdx) cls = "cur";
            return (
              <div key={level} className={cls || undefined}>
                {level}
              </div>
            );
          })}
        </div>
        <p className="progress-level-summary">
          {t("progress.levelSummary", {
            level: focusLevel,
            mastered,
            familiar,
            total: levelTotal,
          })}
        </p>
        <div className="pbar" role="progressbar" aria-valuenow={Math.round(levelPct)} aria-valuemin={0} aria-valuemax={100}>
          <i style={{ width: `${levelPct}%` }} />
        </div>
        <p className="muted small">{t("progress.levelHint")}</p>
      </section>

      <section className="card">
        <h3>{t("progress.badgesTitle")}</h3>
        <div className="badges">
          <Badge
            icon="⭐"
            title={t("progress.badgeFirstLesson")}
            detail={t("progress.badgeEarned")}
            earned={todayXp > 0 || stats.mastered > 0}
          />
          <Badge
            icon="🔥"
            title={t("progress.badgeStreak7")}
            detail={streak >= 7 ? t("progress.badgeEarned") : t("progress.badgeStreakProgress", { n: streak })}
            earned={streak >= 7}
          />
          <Badge
            icon="❝"
            title={t("progress.badgeContexts50")}
            detail={t("progress.badgeContextsProgress", { n: ctxOk })}
            earned={ctxOk >= 50}
          />
          <Badge
            icon="📄"
            title={t("progress.badgeOwn")}
            detail={t("progress.badgeOwnProgress", { n: ownCtx })}
            earned={ownCtx >= 10}
          />
          <Badge
            icon="💡"
            title={t("progress.badgeNoHints")}
            detail={t("progress.badgeLocked")}
            earned={false}
          />
          <Badge
            icon="🏆"
            title={t("progress.badgeSection")}
            detail={t("progress.badgeSectionProgress", { n: Math.min(1, stats.mastered > 0 ? 1 : 0) })}
            earned={stats.mastered >= 10}
          />
        </div>
      </section>
    </div>
  );
}

function Badge({
  icon,
  title,
  detail,
  earned,
}: {
  icon: string;
  title: string;
  detail: string;
  earned: boolean;
}) {
  return (
    <div className={`badge${earned ? "" : " lock"}`}>
      <div className="badge__ic" aria-hidden="true">{icon}</div>
      <b>{title}</b>
      <span>{detail}</span>
    </div>
  );
}
