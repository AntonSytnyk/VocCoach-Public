import { useEffect, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth";
import { Avatar } from "../avatar";
import { CourseFlag } from "../flag";
import { useT } from "../i18n";
import { useProfile } from "../profile";
import type { Course } from "../types";

const GOALS = [20, 50, 100] as const;

function RowChevron() {
  return <span className="row-list__chev" aria-hidden="true">›</span>;
}

function memberSinceLabel(createdAt: string, locale: string) {
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(locale, { month: "long", year: "numeric" });
}

export default function ProfileHub() {
  const { t, lang } = useT();
  const { user, logout } = useAuth();
  const { current, profiles, select, update, startCourse } = useProfile();
  const [courses, setCourses] = useState<Course[]>([]);
  const [goalBusy, setGoalBusy] = useState(false);

  useEffect(() => {
    api.getCourses().then(setCourses).catch(() => setCourses([]));
  }, [current?.id]);

  const initial = current?.name?.trim().charAt(0).toUpperCase() || "?";
  const locale = lang === "ru" ? "ru-RU" : lang === "uk" ? "uk-UA" : lang === "pl" ? "pl-PL" : "en-US";
  const since = current?.createdAt ? memberSinceLabel(current.createdAt, locale) : "";

  async function setDailyGoal(goal: number) {
    if (!current || current.dailyGoal === goal) return;
    setGoalBusy(true);
    try {
      await update(current.id, {
        name: current.name,
        level: current.level,
        avatar: current.avatar,
        nativeLang: current.nativeLang,
        dailyGoal: goal,
        courseCode: current.courseCode,
      });
    } finally {
      setGoalBusy(false);
    }
  }

  const goalLabels: Record<number, string> = {
    20: t("profileHub.goalEasy"),
    50: t("profileHub.goalNormal"),
    100: t("profileHub.goalSerious"),
  };

  return (
    <div className="proto-page hub-page">
      <div className="prof-h">
        {current ? (
          <Avatar profile={current} size={72} preview={false} />
        ) : (
          <div className="avatar">{initial}</div>
        )}
        <div>
          <h1>{current?.name ?? t("profileHub.title")}</h1>
          <p className="muted">
            {since ? t("profileHub.memberSince", { date: since }) : user?.email}
          </p>
        </div>
      </div>

      {profiles.length > 0 ? (
        <section className="card">
          <h3>{t("profileHub.profilesTitle")}</h3>
          <div className="prof-chips">
            {profiles.map((profile) => (
              <button
                key={profile.id}
                type="button"
                className={`prof-chip${profile.id === current?.id ? " on" : ""}`}
                onClick={() => select(profile.id)}
              >
                <Avatar profile={profile} size={40} preview={false} />
                {profile.name}
              </button>
            ))}
            <Link to="/profiles" className="prof-chip add">
              + {t("profileHub.addProfile")}
            </Link>
          </div>
        </section>
      ) : null}

      {courses.length > 0 ? (
        <section className="card">
          <h3>{t("profileHub.coursesTitle")}</h3>
          <div className="row-list">
            {courses.filter((c) => c.enrolled).map((course) => (
              <button
                key={course.code}
                type="button"
                className="row-list__item"
                onClick={() => {
                  if (!course.current) void startCourse(course.code);
                }}
              >
                <CourseFlag code={course.code} size={28} />
                {course.name}
                {course.current ? (
                  <span className="tag brand">{current?.level} · {t("profileHub.current")}</span>
                ) : (
                  <span className="tag">{course.masteryPercent}%</span>
                )}
                <span className="row-list__chev" aria-hidden="true">
                  {course.current ? "✓" : "›"}
                </span>
              </button>
            ))}
            <Link to="/courses" className="row-list__item">
              {t("profileHub.allCourses")}
              <RowChevron />
            </Link>
          </div>
        </section>
      ) : null}

      {current ? (
        <section className="card">
          <h3>{t("profileHub.dailyGoalTitle")}</h3>
          <div className="seg" role="group" aria-label={t("profileHub.dailyGoalTitle")}>
            {GOALS.map((goal) => (
              <button
                key={goal}
                type="button"
                className={current.dailyGoal === goal ? "on" : undefined}
                disabled={goalBusy}
                onClick={() => void setDailyGoal(goal)}
              >
                {goalLabels[goal]} · {goal} XP
              </button>
            ))}
          </div>
        </section>
      ) : null}

      <section className="card">
        <div className="row-list">
          <Link to="/settings" className="row-list__item">
            {t("nav.settings")}
            <RowChevron />
          </Link>
          <Link to="/mistakes" className="row-list__item">
            {t("nav.mistakes")}
            <RowChevron />
          </Link>
          {user?.isTeacher ? (
            <Link to="/teacher" className="row-list__item">
              {t("nav.teacher")}
              <RowChevron />
            </Link>
          ) : null}
          {user?.isAdmin ? (
            <NavLink to="/admin" className="row-list__item">
              {t("nav.admin")}
              <RowChevron />
            </NavLink>
          ) : null}
          <button type="button" className="row-list__item row-list__item--danger" onClick={() => void logout()}>
            {t("nav.logout")}
          </button>
        </div>
      </section>
    </div>
  );
}
