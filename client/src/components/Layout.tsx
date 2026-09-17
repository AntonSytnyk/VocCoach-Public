import { NavLink, Outlet } from "react-router-dom";

const links = [
  { to: "/", label: "Dashboard" },
  { to: "/vocabulary", label: "My Vocabulary" },
  { to: "/words/new", label: "＋ Add word" },
  { to: "/practice", label: "Practice" },
];

export default function Layout() {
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
      </header>
      <main>
        <Outlet />
      </main>
    </>
  );
}
