import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { CourseFlag } from "../flag";
import { useT } from "../i18n";
import { useProfile } from "../profile";
import type { MistakeList } from "../types";
import WeekStreak from "./WeekStreak";
import XpRing from "./XpRing";

export default function DayRail() {
  const { t } = useT();
  const { current } = useProfile();
  const [mistakes, setMistakes] = useState<MistakeList | null>(null);

  useEffect(() => {
    api.getMistakes().then(setMistakes).catch(() => setMistakes(null));
  }, [current?.id, current?.courseCode]);

  if (!current) return null;

  const goal = current.dailyGoal || 10;
  const today = current.practiceToday ?? 0;
  const streak = current.streak ?? 0;
  const left = Math.max(0, goal - today);
  const weak = mistakes?.words.slice(0, 3) ?? [];
  const practicedToday = today > 0;

  return (
    <aside className="app-day-rail rail" aria-label={t("dash.railLabel")}>
      <div className="rail-stats">
        <Link to="/courses" className="rail-pill">
          <CourseFlag code={current.courseCode} size={24} />
          <span>{current.level}</span>
        </Link>
        <Link to="/progress" className="rail-pill rail-pill--fire">
          <span aria-hidden="true">🔥</span>
          <span>{streak}</span>
        </Link>
        <Link to="/progress" className="rail-pill rail-pill--xp">
          <span aria-hidden="true">⚡</span>
          <span>{today}</span>
        </Link>
      </div>

      <section className="card rail-card">
        <h3>{t("dash.railGoal")}</h3>
        <div className="goal-row">
          <XpRing value={today} goal={goal} size={72} label={`/${goal} XP`} />
          <p className="muted small">
            {left > 0 ? t("dash.railGoalLesson", { n: left }) : t("dash.goalDone")}
          </p>
        </div>
      </section>

      <section className="card rail-card">
        <h3>{t("dash.railStreak", { n: streak })}</h3>
        <WeekStreak streak={streak} practicedToday={practicedToday} />
        <p className="muted small progress-freeze-hint">
          <span className="progress-freeze-hint__ic" aria-hidden="true">❄️</span>
          {t("progress.railFreeze")}
        </p>
      </section>

      {weak.length > 0 ? (
        <section className="card rail-card">
          <h3>{t("dash.railWeak")}</h3>
          <ul className="mini-list">
            {weak.map((word) => (
              <li key={word.id}>
                <span>{word.word}</span>
                <span>{word.translation || word.definition}</span>
              </li>
            ))}
          </ul>
          <Link className="button rail-card__cta" to="/practice?mode=weak">
            {t("dash.railWeakCta")}
          </Link>
        </section>
      ) : null}

      <section className="card rail-card">
        <h3>{t("dash.railAddTitle")}</h3>
        <p className="muted small">{t("dash.railAddHint")}</p>
        <Link className="button primary rail-card__cta" to="/add">
          {t("dash.railAddBtn")}
        </Link>
      </section>
    </aside>
  );
}
