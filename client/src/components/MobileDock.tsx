import { NavLink } from "react-router-dom";
import { useT } from "../i18n";

function DockIcon({ kind }: { kind: "home" | "practice" | "vocab" | "add" | "settings" }) {
  const common = { width: 26, height: 26, viewBox: "0 0 26 26", "aria-hidden": true as const };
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
    case "settings":
      return (
        <svg {...common}>
          <circle cx="13" cy="9" r="3.5" fill="none" stroke="currentColor" strokeWidth="2" />
          <path
            d="M6 22c0-4 3-6 7-6s7 2 7 6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
  }
}

const items = [
  { to: "/", kind: "home" as const, labelKey: "dock.home", end: true },
  { to: "/practice?mode=gap", kind: "practice" as const, labelKey: "dock.practice" },
  { to: "/vocabulary", kind: "vocab" as const, labelKey: "dock.vocab" },
  { to: "/words/new", kind: "add" as const, labelKey: "dock.add", accent: true },
  { to: "/settings", kind: "settings" as const, labelKey: "dock.account" },
];

export default function MobileDock() {
  const { t } = useT();
  return (
    <nav className="mobile-dock" aria-label={t("dock.label")}>
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) =>
            `mobile-dock__item${item.accent ? " is-accent" : ""}${isActive ? " is-active" : ""}`
          }
        >
          <DockIcon kind={item.kind} />
          <span>{t(item.labelKey)}</span>
        </NavLink>
      ))}
    </nav>
  );
}
