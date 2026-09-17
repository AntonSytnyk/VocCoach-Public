import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";

type QueryResult<T> = { rows: T[] };

type QueryFn = <T = Record<string, unknown>>(
  text: string,
  params?: unknown[],
) => Promise<QueryResult<T>>;

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let queryImpl: QueryFn | null = null;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS words (
  id SERIAL PRIMARY KEY,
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
);
`;

const SEED = `
INSERT INTO words (word, translation, definition, example, level, topic, status, due_at)
SELECT * FROM (VALUES
  (
    'overwhelmed',
    'перегруженный',
    'feeling unable to deal with everything because there is too much to do',
    'I felt completely overwhelmed by all the work.',
    'B2',
    'Work',
    'Learning',
    NOW()
  ),
  (
    'reluctant',
    'неохотно готовый',
    'not willing or eager to do something',
    'She was reluctant to accept the offer.',
    'B2',
    'Feelings',
    'Familiar',
    NOW()
  ),
  (
    'workload',
    'рабочая нагрузка',
    'the amount of work that a person has to do',
    'My workload has increased this month.',
    'B2',
    'Work',
    'Mastered',
    NOW() + INTERVAL '1 day'
  ),
  (
    'delegation',
    'делегирование',
    'the act of giving a task or responsibility to another person',
    'Good delegation can save managers a lot of time.',
    'C1',
    'Management',
    'Learning',
    NOW()
  )
) AS seed(word, translation, definition, example, level, topic, status, due_at)
WHERE NOT EXISTS (SELECT 1 FROM words LIMIT 1);
`;

async function migrate(query: QueryFn) {
  await query(SCHEMA);
  await query(SEED);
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
