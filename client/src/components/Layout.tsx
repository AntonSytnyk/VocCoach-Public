import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../auth";
import { Avatar } from "../avatar";
import { CourseFlag } from "../flag";
import { useT } from "../i18n";
import { useProfile } from "../profile";

export default function Layout() {
  const { user, logout } = useAuth();
  const { t } = useT();
  const { profiles, current, ready, error, select, refresh } = useProfile();

  const links = [
    { to: "/", label: t("nav.dashboard") },
    { to: "/vocabulary", label: t("nav.vocab") },
    { to: "/words/new", label: t("nav.add") },
    { to: "/from-text", label: t("nav.fromText") },
    { to: "/suggest", label: t("nav.suggest") },
    { to: "/practice", label: t("nav.practice") },
    { to: "/mistakes", label: t("nav.mistakes") },
  ];

  return (
    <>
      <header>
        <div className="brand">
          Vocabulary <span>Coach</span>
        </div>
        <nav>
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === "/"}
              className={({ isActive }) => (isActive ? "active" : undefined)}
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
        <div className="header-tools">
          {current ? (
            <NavLink
              to="/"
              className="streak-chip"
              title={`${current.streak}-day streak · ${current.practiceToday}/${current.dailyGoal} today`}
            >
              <span aria-hidden="true">🔥</span>
              <span>{current.streak}</span>
            </NavLink>
          ) : null}
          {current ? (
            <NavLink to="/courses" className="course-chip" title={t("nav.changeCourse")}>
              <CourseFlag code={current.courseCode} size={32} />
              <span>{current.courseName || "English"}</span>
            </NavLink>
          ) : null}
          {current ? (
            <label className="profile-switch">
              <Avatar profile={current} />
              <select
                value={current.id}
                onChange={(event) => select(Number(event.target.value))}
                aria-label={t("nav.switchProfile")}
              >
                {profiles.map((profile) => (
                  <option key={profile.id} value={profile.id}>
                    {profile.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <NavLink
            to="/profiles"
            className={({ isActive }) => (isActive ? "button primary" : "button")}
          >
            {t("nav.profiles")}
          </NavLink>
          {user ? (
            <button type="button" onClick={() => void logout()}>
              {t("nav.logout")}
            </button>
          ) : null}
        </div>
      </header>
      <main>
        {!ready ? <p className="muted">{t("common.loading")}</p> : null}
        {error ? (
          <div className="card empty">
            <p>{error === "NETWORK" ? t("common.loadError") : error}</p>
            <button className="primary" type="button" onClick={() => void refresh()}>
              {t("common.retry")}
            </button>
          </div>
        ) : null}
        {ready && !error ? <Outlet key={`${current?.id ?? "none"}-${current?.courseCode ?? "en"}`} /> : null}
      </main>
    </>
  );
}
