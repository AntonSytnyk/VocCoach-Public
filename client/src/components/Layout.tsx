import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../auth";
import { Avatar } from "../avatar";
import { CourseFlag } from "../flag";
import { useT } from "../i18n";
import { useProfile } from "../profile";
import DayRail from "./DayRail";
import DesktopSidebar from "./DesktopSidebar";
import MobileDock from "./MobileDock";
import ScrollDownHint from "./ScrollDownHint";
import TourButton from "./TourButton";
import Walkthrough from "./Walkthrough";

export default function Layout() {
  const { user } = useAuth();
  const { t } = useT();
  const { profiles, current, ready, error, select, refresh } = useProfile();

  const links = [
    { to: "/", label: t("nav.learn"), end: true },
    { to: "/vocabulary", label: t("nav.vocab") },
    { to: "/add", label: t("nav.addHub") },
    { to: "/progress", label: t("nav.progress") },
    { to: "/profile", label: t("nav.profile") },
  ];

  return (
    <div className="app-shell">
      <DesktopSidebar />
      <div className="app-shell__col">
        <header className="app-header app-topbar">
          <div className="app-header__top">
            <Link to="/" className="brand brand--mobile" aria-label={t("nav.dashboard")}>
              Vocabulary <span>Coach</span>
            </Link>
            <div className="topbar-stats">
              {current ? (
                <NavLink to="/courses" className="topbar-pill">
                  <CourseFlag code={current.courseCode} size={26} />
                  <span>{current.level}</span>
                </NavLink>
              ) : null}
              {current ? (
                <NavLink to="/progress" className="topbar-pill topbar-pill--fire">
                  <span aria-hidden="true">🔥</span>
                  <span>{current.streak}</span>
                </NavLink>
              ) : null}
              {current ? (
                <NavLink to="/progress" className="topbar-pill topbar-pill--xp">
                  <span aria-hidden="true">⚡</span>
                  <span>
                    {current.practiceToday}/{current.dailyGoal}
                  </span>
                </NavLink>
              ) : null}
            </div>
            <div className="header-tools header-tools--mobile">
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
                end={link.end ?? link.to === "/"}
                className={({ isActive }) => (isActive ? "active" : undefined)}
              >
                {link.label}
              </NavLink>
            ))}
          </ScrollNav>
        </header>
        <main className="app-main app-main--fill">
          {!ready ? <p className="muted">{t("common.loading")}</p> : null}
          {error ? (
            <div className="card empty">
              <p>{error === "NETWORK" ? t("common.loadError") : error}</p>
              <button className="primary" type="button" onClick={() => void refresh()}>
                {t("common.retry")}
              </button>
            </div>
          ) : null}
          {ready && !error ? (
            <Outlet key={`${current?.id ?? "none"}-${current?.courseCode ?? "en"}`} />
          ) : null}
        </main>
      </div>
      <DayRail />
      <MobileDock />
      <ScrollDownHint />
      {user ? <TourButton variant="float" /> : null}
      <Walkthrough />
    </div>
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
    <div className={`nav-wrap nav-wrap--header${more.left ? " has-left" : ""}${more.right ? " has-right" : ""}`}>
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
