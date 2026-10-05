import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../auth";
import { Avatar } from "../avatar";
import { CourseFlag } from "../flag";
import { useT } from "../i18n";
import { useProfile } from "../profile";
import MobileDock from "./MobileDock";
import ScrollDownHint from "./ScrollDownHint";
import TourButton from "./TourButton";
import Walkthrough from "./Walkthrough";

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
      <header className="app-header">
        <div className="app-header__top">
          <Link to="/" className="brand" aria-label={t("nav.dashboard")}>
            Vocabulary <span>Coach</span>
          </Link>
          <div className="header-tools header-tools--mobile">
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
                <CourseFlag code={current.courseCode} size={28} />
                <span className="course-chip__name">{current.courseName || "English"}</span>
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
          </div>
        </div>
        <ScrollNav>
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
        </ScrollNav>
        <div className="header-tools header-tools--desktop">
          {user ? <TourButton /> : null}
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
            className={({ isActive }) =>
              isActive ? "button primary header-extra" : "button header-extra"
            }
          >
            {t("nav.profiles")}
          </NavLink>
          <NavLink
            to="/settings"
            className={({ isActive }) =>
              isActive ? "button primary header-extra" : "button header-extra"
            }
          >
            {t("nav.settings")}
          </NavLink>
          {user?.isAdmin ? (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                isActive ? "button primary header-extra" : "button header-extra"
              }
            >
              {t("nav.admin")}
            </NavLink>
          ) : null}
          {user?.isTeacher ? (
            <NavLink
              to="/teacher"
              className={({ isActive }) =>
                isActive ? "button primary header-extra" : "button header-extra"
              }
            >
              {t("nav.teacher")}
            </NavLink>
          ) : null}
          {user ? (
            <button type="button" className="header-extra" onClick={() => void logout()}>
              {t("nav.logout")}
            </button>
          ) : null}
        </div>
      </header>
      <main className="app-main">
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
      <MobileDock />
      <ScrollDownHint />
      {user ? <TourButton variant="float" /> : null}
      <Walkthrough />
    </>
  );
}

function ScrollNav({ children }: { children: ReactNode }) {
  const { t } = useT();
  const ref = useRef<HTMLElement>(null);
  const [more, setMore] = useState({ left: false, right: false });

  function update() {
    const el = ref.current;
    if (!el) return;
    setMore({
      left: el.scrollLeft > 8,
      right: el.scrollLeft + el.clientWidth < el.scrollWidth - 8,
    });
  }

  useEffect(() => {
    update();
    const el = ref.current;
    if (!el) return;
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [children]);

  function nudge(dir: -1 | 1) {
    ref.current?.scrollBy({ left: dir * 140, behavior: "smooth" });
  }

  return (
    <div className={`nav-wrap${more.left ? " has-left" : ""}${more.right ? " has-right" : ""}`}>
      {more.left ? (
        <button
          type="button"
          className="nav-more"
          aria-label={t("nav.morePrev")}
          onClick={() => nudge(-1)}
        >
          ‹
        </button>
      ) : null}
      <nav ref={ref}>{children}</nav>
      {more.right ? (
        <button
          type="button"
          className="nav-more"
          aria-label={t("nav.moreNext")}
          onClick={() => nudge(1)}
        >
          ›
        </button>
      ) : null}
    </div>
  );
}
