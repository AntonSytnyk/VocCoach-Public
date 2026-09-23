import type { Request, Response } from "express";
import { randomBytes } from "node:crypto";
import { enrollProfileInCourse } from "./courses.js";
import { query } from "./db.js";
import { createSessionToken, setSessionCookie } from "./guard.js";
import { parseNativeLang } from "./languages.js";

const OAUTH_COOKIE = "vc_oauth";
const SCOPES = "openid email profile";

type GoogleUser = {
  sub: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  locale?: string;
};

function cookieFlags() {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `Path=/; HttpOnly; SameSite=Lax${secure}`;
}

function cookieExpires(maxAgeSec: number) {
  return new Date(Date.now() + maxAgeSec * 1000).toUTCString();
}

export function googleEnabled() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export function appUrl(req: Request) {
  const configured = process.env.APP_URL || process.env.RENDER_EXTERNAL_URL;
  if (configured) return configured.replace(/\/$/, "");
  const proto = String(req.headers["x-forwarded-proto"] || req.protocol || "http").split(",")[0];
  const host = String(req.headers["x-forwarded-host"] || req.get("host") || "localhost:5173").split(",")[0];
  return `${proto}://${host}`;
}

function redirectUri(req: Request) {
  return `${appUrl(req)}/api/auth/google/callback`;
}

function authPage(value: unknown) {
  return String(value || "") === "register" ? "register" : "login";
}

export function startGoogle(_req: Request, res: Response) {
  const from = authPage(_req.query.from);
  if (!googleEnabled()) {
    res.redirect(`${appUrl(_req)}/${from}?error=google_off`);
    return;
  }

  const nonce = randomBytes(16).toString("hex");
  const nativeLang = parseNativeLang(_req.query.nativeLang);
  const state = `${nonce}.${nativeLang}.${from}`;
  res.setHeader(
    "Set-Cookie",
    `${OAUTH_COOKIE}=${state}; ${cookieFlags()}; Max-Age=600; Expires=${cookieExpires(600)}`,
  );

  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID || "",
    redirect_uri: redirectUri(_req),
    response_type: "code",
    scope: SCOPES,
    state,
    prompt: "select_account",
  });
  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
}

export async function finishGoogle(req: Request, res: Response) {
  const origin = appUrl(req);
  const fromHint = authPage(req.query.from);
  if (!googleEnabled()) {
    res.redirect(`${origin}/${fromHint}?error=google_off`);
    return;
  }

  const expected = String(req.headers.cookie || "")
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${OAUTH_COOKIE}=`))
    ?.slice(OAUTH_COOKIE.length + 1);
  const state = String(req.query.state || "");
  const code = String(req.query.code || "");
  res.setHeader("Set-Cookie", `${OAUTH_COOKIE}=; ${cookieFlags()}; Max-Age=0; Expires=${cookieExpires(0)}`);

  const from = authPage(state.split(".")[2] || expected?.split(".")[2]);
  if (!code || !state || !expected || state !== expected) {
    res.redirect(`${origin}/${from}?error=google`);
    return;
  }

  const nativeLang = parseNativeLang(state.split(".")[1]);

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID || "",
        client_secret: process.env.GOOGLE_CLIENT_SECRET || "",
        redirect_uri: redirectUri(req),
        grant_type: "authorization_code",
      }),
    });
    const tokenBody = (await tokenRes.json().catch(() => ({}))) as {
      access_token?: string;
      error?: string;
    };
    if (!tokenRes.ok || !tokenBody.access_token) {
      throw new Error(tokenBody.error || "token");
    }

    const infoRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokenBody.access_token}` },
    });
    const info = (await infoRes.json().catch(() => ({}))) as GoogleUser;
    if (!infoRes.ok || !info.sub || !info.email) {
      throw new Error("userinfo");
    }

    const email = info.email.trim().toLowerCase();
    const name = (info.name || email.split("@")[0]).trim();
    const localeLang = parseNativeLang(String(info.locale || "").split("-")[0], nativeLang);

    const byGoogle = await query<{ id: number }>("SELECT id FROM users WHERE google_id = $1", [info.sub]);
    let userId = byGoogle.rows[0]?.id;
    if (!userId) {
      const byEmail = await query<{ id: number }>("SELECT id FROM users WHERE email = $1", [email]);
      if (byEmail.rows[0]) {
        userId = byEmail.rows[0].id;
        await query("UPDATE users SET google_id = $1, name = COALESCE(NULLIF(name, ''), $2) WHERE id = $3", [
          info.sub,
          name,
          userId,
        ]);
      } else {
        const created = await query<{ id: number }>(
          `INSERT INTO users (email, password_hash, name, google_id)
           VALUES ($1, NULL, $2, $3)
           RETURNING id`,
          [email, name, info.sub],
        );
        userId = created.rows[0].id;
        await ensureProfile(userId, name, localeLang);
      }
    }

    if (!userId) throw new Error("user");
    await ensureProfile(userId, name, localeLang);
    setSessionCookie(res, await createSessionToken(userId));
    res.redirect(`${origin}/`);
  } catch (error) {
    console.error("Google sign-in failed", error);
    res.redirect(`${origin}/${from}?error=google`);
  }
}

async function ensureProfile(userId: number, name: string, nativeLang: string) {
  const owned = await query<{ n: string | number }>("SELECT COUNT(*)::int AS n FROM users");
  if (Number(owned.rows[0]?.n ?? 0) === 1) {
    await query("UPDATE profiles SET user_id = $1 WHERE user_id IS NULL", [userId]);
  }
  const profiles = await query<{ id: number }>("SELECT id FROM profiles WHERE user_id = $1 LIMIT 1", [userId]);
  if (profiles.rows[0]) return;
  const created = await query<{ id: number }>(
    `INSERT INTO profiles (name, level, avatar, course_code, native_lang, user_id)
     VALUES ($1, 'B2', '', 'en', $2, $3)
     RETURNING id`,
    [name, nativeLang, userId],
  );
  await enrollProfileInCourse(created.rows[0].id, "en", true);
}
