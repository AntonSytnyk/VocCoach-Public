import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";
import { COURSES, insertStarterVocab, parseCourseCode, repairPolishDefinitions } from "./vocab.js";

type QueryResult<T> = { rows: T[] };

type QueryFn = <T = Record<string, unknown>>(
  text: string,
  params?: unknown[],
) => Promise<QueryResult<T>>;

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let queryImpl: QueryFn | null = null;

async function migrate(query: QueryFn) {
  await query(`
    CREATE TABLE IF NOT EXISTS profiles (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      level TEXT NOT NULL DEFAULT 'B2',
      avatar TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await query(`
    CREATE TABLE IF NOT EXISTS words (
      id SERIAL PRIMARY KEY,
      profile_id INTEGER,
      word TEXT NOT NULL,
      translation TEXT NOT NULL DEFAULT '',
      definition TEXT NOT NULL DEFAULT '',
      example TEXT NOT NULL DEFAULT '',
      level TEXT NOT NULL DEFAULT 'B2',
      topic TEXT NOT NULL DEFAULT '',
      source TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'New',
      due_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await query(`
    CREATE TABLE IF NOT EXISTS courses (
      code TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      native_name TEXT NOT NULL,
      flag TEXT NOT NULL,
      tagline TEXT NOT NULL DEFAULT ''
    )
  `);
  await query(`
    CREATE TABLE IF NOT EXISTS profile_courses (
      profile_id INTEGER NOT NULL,
      course_code TEXT NOT NULL,
      started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (profile_id, course_code)
    )
  `);
  await query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await query(`
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await query("ALTER TABLE profiles ADD COLUMN IF NOT EXISTS user_id INTEGER");
  await query("ALTER TABLE words ADD COLUMN IF NOT EXISTS profile_id INTEGER");
  await query("ALTER TABLE profiles ADD COLUMN IF NOT EXISTS avatar TEXT NOT NULL DEFAULT ''");
  await query("ALTER TABLE profiles ADD COLUMN IF NOT EXISTS course_code TEXT NOT NULL DEFAULT 'en'");
  await query("ALTER TABLE profiles ADD COLUMN IF NOT EXISTS native_lang TEXT NOT NULL DEFAULT 'ru'");
  await query("ALTER TABLE profiles ADD COLUMN IF NOT EXISTS streak_count INTEGER NOT NULL DEFAULT 0");
  await query("ALTER TABLE profiles ADD COLUMN IF NOT EXISTS last_practice_on DATE");
  await query("ALTER TABLE profiles ADD COLUMN IF NOT EXISTS practice_on DATE");
  await query("ALTER TABLE profiles ADD COLUMN IF NOT EXISTS practice_count INTEGER NOT NULL DEFAULT 0");
  await query("ALTER TABLE profiles ADD COLUMN IF NOT EXISTS daily_goal INTEGER NOT NULL DEFAULT 10");
  await query("ALTER TABLE words ADD COLUMN IF NOT EXISTS course_code TEXT NOT NULL DEFAULT 'en'");
  await query("ALTER TABLE words ADD COLUMN IF NOT EXISTS ipa TEXT NOT NULL DEFAULT ''");
  await query("ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL");
  await query("ALTER TABLE users ADD COLUMN IF NOT EXISTS google_id TEXT");
  await query("CREATE UNIQUE INDEX IF NOT EXISTS users_google_id_idx ON users (google_id) WHERE google_id IS NOT NULL");
  await query(`
    CREATE TABLE IF NOT EXISTS shares (
      token TEXT PRIMARY KEY,
      profile_id INTEGER NOT NULL,
      course_code TEXT NOT NULL DEFAULT 'en',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await query("CREATE UNIQUE INDEX IF NOT EXISTS shares_profile_course_idx ON shares (profile_id, course_code)");
  await query(`
    CREATE TABLE IF NOT EXISTS mistakes (
      id SERIAL PRIMARY KEY,
      profile_id INTEGER NOT NULL,
      course_code TEXT NOT NULL DEFAULT 'en',
      word_id INTEGER NOT NULL,
      expected TEXT NOT NULL DEFAULT '',
      given_answer TEXT NOT NULL DEFAULT '',
      exercise_type TEXT NOT NULL DEFAULT 'flashcard',
      prompt TEXT NOT NULL DEFAULT '',
      rating TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await query(`
    UPDATE words
    SET profile_id = (SELECT id FROM profiles ORDER BY id ASC LIMIT 1)
    WHERE profile_id IS NULL
  `);
  await query(`
    UPDATE words
    SET course_code = 'en'
    WHERE course_code IS NULL OR course_code = ''
  `);

  for (const course of COURSES) {
    await query(
      `INSERT INTO courses (code, name, native_name, flag, tagline)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (code) DO UPDATE SET
         name = EXCLUDED.name,
         native_name = EXCLUDED.native_name,
         flag = EXCLUDED.flag,
         tagline = EXCLUDED.tagline`,
      [course.code, course.name, course.nativeName, course.flag, course.tagline],
    );
  }

  const profiles = await query<{ id: number; course_code: string }>(
    "SELECT id, course_code FROM profiles",
  );
  for (const profile of profiles.rows) {
    const courseCode = parseCourseCode(profile.course_code);
    await query(
      `INSERT INTO profile_courses (profile_id, course_code)
       SELECT $1, $2
       WHERE NOT EXISTS (
         SELECT 1 FROM profile_courses WHERE profile_id = $1 AND course_code = $2
       )`,
      [profile.id, courseCode],
    );
    const existing = await query<{ n: string | number }>(
      "SELECT COUNT(*)::int AS n FROM words WHERE profile_id = $1 AND course_code = $2",
      [profile.id, courseCode],
    );
    if (Number(existing.rows[0]?.n ?? 0) === 0) {
      await insertStarterVocab(query, profile.id, courseCode);
    }
  }

  await repairPolishDefinitions(query);
}

export async function initDb() {
  const databaseUrl = process.env.DATABASE_URL;

  if (databaseUrl) {
    const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
    const pool = new pg.Pool({
      connectionString: databaseUrl,
      ssl: local ? undefined : { rejectUnauthorized: false },
    });
    queryImpl = (text, params) => pool.query(text, params);
    await migrate(queryImpl);
    return { engine: "postgresql" as const };
  }

  const dataDir = path.join(__dirname, "..", "data", "vocabulary");
  fs.mkdirSync(dataDir, { recursive: true });
  const db = new PGlite(dataDir);
  await db.waitReady;
  queryImpl = async (text, params) => {
    const result = await db.query(text, params);
    return { rows: result.rows as Record<string, unknown>[] };
  };
  await migrate(queryImpl);
  return { engine: "pglite" as const };
}

export function query<T = Record<string, unknown>>(text: string, params: unknown[] = []) {
  if (!queryImpl) {
    throw new Error("Database is not initialised");
  }
  return queryImpl<T>(text, params);
}
