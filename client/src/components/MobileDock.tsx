import { useEffect, useRef, useState } from "react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../auth";
import { useT } from "../i18n";

type DockKind =
  | "home"
  | "practice"
  | "vocab"
  | "add"
  | "text"
  | "suggest"
  | "mistakes"
  | "profiles"
  | "settings"
  | "admin"
  | "teacher"
  | "logout";

function DockIcon({ kind }: { kind: DockKind }) {
  const common = { width: 22, height: 22, viewBox: "0 0 26 26", "aria-hidden": true as const };
  switch (kind) {
    case "home":
      return (
        <svg {...common}>
          <path
            d="M4 11.5L13 4l9 7.5V21a1.5 1.5 0 01-1.5 1.5H5.5A1.5 1.5 0 014 21v-9.5z"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "practice":
      return (
        <svg {...common}>
          <path
            d="M8 6h4l2 5 2-5h4l-6 14-6-14z"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "vocab":
      return (
        <svg {...common}>
          <path
            d="M6 5h9a2 2 0 012 2v15l-7-3-7 3V7a2 2 0 012-2z"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "add":
      return (
        <svg {...common}>
          <path d="M13 7v12M7 13h12" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );
    case "text":
      return (
        <svg {...common}>
          <path d="M6 7h14M6 13h10M6 19h12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case "suggest":
      return (
        <svg {...common}>
          <path
            d="M13 4l1.8 5 5.2.4-4 3.4 1.2 5.1L13 15.5 8.8 17.9l1.2-5.1-4-3.4 5.2-.4L13 4z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "mistakes":
      return (
        <svg {...common}>
          <circle cx="13" cy="13" r="8" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M10 10l6 6M16 10l-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case "profiles":
      return (
        <svg {...common}>
          <circle cx="10" cy="10" r="3" fill="none" stroke="currentColor" strokeWidth="2" />
          <circle cx="17" cy="11" r="2.5" fill="none" stroke="currentColor" strokeWidth="2" />
          <path
            d="M5 20c0-3 2.2-5 5-5s5 2 5 5M15 20c.2-2 1.5-3.5 3.5-3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
    case "settings":
      return (
        <svg {...common}>
          <circle cx="13" cy="13" r="3" fill="none" stroke="currentColor" strokeWidth="2" />
          <path
            d="M13 5v2.2M13 18.8V21M5 13h2.2M18.8 13H21M7.3 7.3l1.6 1.6M17.1 17.1l1.6 1.6M7.3 18.7l1.6-1.6M17.1 8.9l1.6-1.6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
    case "admin":
      return (
        <svg {...common}>
          <path
            d="M13 4l8 3v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V7l8-3z"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "teacher":
      return (
        <svg {...common}>
          <path
            d="M5 8h16v10H5zM9 18v3M17 18v3M8 8V6h10v2"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "logout":
      return (
        <svg {...common}>
          <path
            d="M11 5H7a2 2 0 00-2 2v12a2 2 0 002 2h4M16 17l5-4-5-4M21 13H11"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}

type DockItem = {
  id: string;
  to?: string;
  kind: DockKind;
  labelKey: string;
  end?: boolean;
  accent?: boolean;
  action?: "logout";
};

export default function MobileDock() {
  const { t } = useT();
  const { user, logout } = useAuth();
  const scroller = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState({ left: false, right: false });

  const items: DockItem[] = [
    { id: "home", to: "/", kind: "home", labelKey: "dock.home", end: true },
    { id: "practice", to: "/practice?mode=gap", kind: "practice", labelKey: "dock.practice" },
    { id: "vocab", to: "/vocabulary", kind: "vocab", labelKey: "dock.vocab" },
    { id: "add", to: "/words/new", kind: "add", labelKey: "dock.add", accent: true },
    { id: "text", to: "/from-text", kind: "text", labelKey: "dock.fromText" },
    { id: "suggest", to: "/suggest", kind: "suggest", labelKey: "dock.suggest" },
    { id: "mistakes", to: "/mistakes", kind: "mistakes", labelKey: "dock.mistakes" },
    { id: "profiles", to: "/profiles", kind: "profiles", labelKey: "dock.profiles" },
    { id: "settings", to: "/settings", kind: "settings", labelKey: "dock.settings" },
  ];
  if (user?.isAdmin) {
    items.push({ id: "admin", to: "/admin", kind: "admin", labelKey: "dock.admin" });
  }
  if (user?.isTeacher) {
    items.push({ id: "teacher", to: "/teacher", kind: "teacher", labelKey: "dock.teacher" });
  }
  if (user) {
    items.push({ id: "logout", kind: "logout", labelKey: "dock.logout", action: "logout" });
  }

  function update() {
    const el = scroller.current;
    if (!el) return;
    setMore({
      left: el.scrollLeft > 8,
      right: el.scrollLeft + el.clientWidth < el.scrollWidth - 8,
    });
  }

  useEffect(() => {
    update();
    const el = scroller.current;
    if (!el) return;
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [user?.isAdmin, user?.isTeacher, user?.id]);

  function nudge(dir: -1 | 1) {
    scroller.current?.scrollBy({ left: dir * 120, behavior: "smooth" });
  }

  return (
    <nav className={`mobile-dock${more.left ? " has-left" : ""}${more.right ? " has-right" : ""}`} aria-label={t("dock.label")}>
      {more.left ? (
        <button type="button" className="mobile-dock__more" aria-label={t("nav.morePrev")} onClick={() => nudge(-1)}>
          ‹
        </button>
      ) : null}
      <div className="mobile-dock__scroller" ref={scroller}>
        {items.map((item) =>
          item.action === "logout" ? (
            <button
              key={item.id}
              type="button"
              className="mobile-dock__item"
              onClick={() => void logout()}
            >
              <DockIcon kind={item.kind} />
              <span>{t(item.labelKey)}</span>
            </button>
          ) : (
            <NavLink
              key={item.id}
              to={item.to!}
              end={item.end}
              className={({ isActive }) =>
                `mobile-dock__item${item.accent ? " is-accent" : ""}${isActive ? " is-active" : ""}`
              }
            >
              <DockIcon kind={item.kind} />
              <span>{t(item.labelKey)}</span>
            </NavLink>
          ),
        )}
      </div>
      {more.right ? (
        <button type="button" className="mobile-dock__more" aria-label={t("nav.moreNext")} onClick={() => nudge(1)}>
          ›
        </button>
      ) : null}
    </nav>
  );
}
