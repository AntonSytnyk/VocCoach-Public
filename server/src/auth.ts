import { Router, type NextFunction, type Request, type Response } from "express";
import { enrollProfileInCourse } from "./courses.js";
import { query } from "./db.js";
import {
  SESSION_COOKIE,
  clearSessionCookie,
  createSessionToken,
  hashPassword,
  readCookie,
  setSessionCookie,
  verifyPassword,
} from "./guard.js";
import { parseNativeLang } from "./languages.js";
import { finishGoogle, googleEnabled, startGoogle } from "./google.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type UserRow = {
  id: number;
  email: string;
  name: string;
  created_at: string | Date;
};

function wrap(handler: (req: Request, res: Response) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => {
    handler(req, res).catch(next);
  };
}

function text(value: unknown) {
  return String(value ?? "").trim();
}

function normalizeEmail(value: unknown) {
  return text(value).toLowerCase();
}

function mapUser(row: UserRow) {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : new Date(row.created_at).toISOString(),
  };
}

async function createDefaultProfile(userId: number, name: string, nativeLang: string) {
  const created = await query<{ id: number }>(
    `INSERT INTO profiles (name, level, avatar, course_code, native_lang, user_id)
     VALUES ($1, 'B2', '', 'en', $2, $3)
     RETURNING id`,
    [name, nativeLang, userId],
  );
  await enrollProfileInCourse(created.rows[0].id, "en", true);
}

async function ensureUserProfile(userId: number, name: string, nativeLang: string) {
  const owned = await query<{ n: string | number }>("SELECT COUNT(*)::int AS n FROM users");
  if (Number(owned.rows[0]?.n ?? 0) === 1) {
    await query("UPDATE profiles SET user_id = $1 WHERE user_id IS NULL", [userId]);
  }

  const profiles = await query<{ id: number }>(
    "SELECT id FROM profiles WHERE user_id = $1 LIMIT 1",
    [userId],
  );
  if (!profiles.rows[0]) {
    await createDefaultProfile(userId, name, nativeLang);
  }
}

export const authRouter = Router();

authRouter.get("/google/status", (_req, res) => {
  res.json({ enabled: googleEnabled() });
});

authRouter.get("/google", (req, res) => {
  startGoogle(req, res);
});

authRouter.get("/google/callback", wrap(async (req, res) => {
  await finishGoogle(req, res);
}));

authRouter.get(
  "/me",
  wrap(async (req, res) => {
    const token = readCookie(req, SESSION_COOKIE);
    if (!token) {
      res.json({ user: null });
      return;
    }

    const found = await query<UserRow>(
      `SELECT u.id, u.email, u.name, u.created_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = $1 AND s.expires_at > NOW()`,
      [token],
    );
    res.json({ user: found.rows[0] ? mapUser(found.rows[0]) : null });
  }),
);

authRouter.post(
  "/register",
  wrap(async (req, res) => {
    const name = text(req.body?.name);
    const email = normalizeEmail(req.body?.email);
    const password = String(req.body?.password ?? "");

    if (!name) {
      res.status(400).json({ error: "Name is required" });
      return;
    }
    if (!EMAIL_RE.test(email)) {
      res.status(400).json({ error: "Enter a valid email" });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: "Password must be at least 8 characters" });
      return;
    }

    const existing = await query<{ id: number }>("SELECT id FROM users WHERE email = $1", [email]);
    if (existing.rows[0]) {
      res.status(409).json({ error: "An account with this email already exists" });
      return;
    }

    const created = await query<UserRow>(
      `INSERT INTO users (email, password_hash, name)
       VALUES ($1, $2, $3)
       RETURNING id, email, name, created_at`,
      [email, await hashPassword(password), name],
    );
    const user = created.rows[0];
    await ensureUserProfile(user.id, name, parseNativeLang(req.body?.nativeLang));
    setSessionCookie(res, await createSessionToken(user.id));
    res.status(201).json({ user: mapUser(user) });
  }),
);

authRouter.post(
  "/login",
  wrap(async (req, res) => {
    const email = normalizeEmail(req.body?.email);
    const password = String(req.body?.password ?? "");
    const found = await query<UserRow & { password_hash: string }>(
      "SELECT id, email, name, password_hash, created_at FROM users WHERE email = $1",
      [email],
    );
    const user = found.rows[0];
    if (!user) {
      res.status(401).json({ error: "Wrong email or password" });
      return;
    }
    if (!user.password_hash) {
      res.status(401).json({ error: "use_google" });
      return;
    }
    if (!(await verifyPassword(password, user.password_hash))) {
      res.status(401).json({ error: "Wrong email or password" });
      return;
    }

    setSessionCookie(res, await createSessionToken(user.id));
    res.json({ user: mapUser(user) });
  }),
);

authRouter.post(
  "/logout",
  wrap(async (req, res) => {
    const token = readCookie(req, SESSION_COOKIE);
    if (token) {
      await query("DELETE FROM sessions WHERE token = $1", [token]);
    }
    clearSessionCookie(res);
    res.status(204).end();
  }),
);
