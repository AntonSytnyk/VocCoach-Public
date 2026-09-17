import { Router, type NextFunction, type Request, type Response } from "express";
import { query } from "./db.js";
import { RATINGS, scheduleReview } from "./srs.js";
import type { CefrLevel, Rating, Word, WordInput, WordStatus } from "./types.js";

function wrap(handler: (req: Request, res: Response) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => {
    handler(req, res).catch(next);
  };
}

type WordRow = {
  id: number;
  word: string;
  translation: string;
  definition: string;
  example: string;
  level: CefrLevel;
  topic: string;
  source: string;
  notes: string;
  status: WordStatus;
  due_at: string | Date;
  created_at: string | Date;
  updated_at: string | Date;
};

const LEVELS: CefrLevel[] = ["B1", "B2", "C1", "C2"];
const STATUSES: WordStatus[] = ["New", "Learning", "Familiar", "Mastered"];

function toIso(value: string | Date) {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function mapWord(row: WordRow): Word {
  return {
    id: row.id,
    word: row.word,
    translation: row.translation,
    definition: row.definition,
    example: row.example,
    level: row.level,
    topic: row.topic,
    source: row.source,
    notes: row.notes,
    status: row.status,
    dueAt: toIso(row.due_at),
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

function text(value: unknown) {
  return String(value ?? "").trim();
}

function parseLevel(value: unknown): CefrLevel {
  return LEVELS.includes(value as CefrLevel) ? (value as CefrLevel) : "B2";
}

export const wordsRouter = Router();

wordsRouter.get("/", wrap(async (_req, res) => {
  const result = await query<WordRow>(
    "SELECT * FROM words ORDER BY created_at DESC, id DESC",
  );
  res.json(result.rows.map(mapWord));
}));

wordsRouter.get("/stats", wrap(async (_req, res) => {
  const result = await query<{
    total: string | number;
    due: string | number;
    mastered: string | number;
    learning: string | number;
    familiar: string | number;
    new_words: string | number;
  }>(`
    SELECT
      COUNT(*)::int AS total,
      COUNT(*) FILTER (WHERE due_at <= NOW())::int AS due,
      COUNT(*) FILTER (WHERE status = 'Mastered')::int AS mastered,
      COUNT(*) FILTER (WHERE status = 'Learning')::int AS learning,
      COUNT(*) FILTER (WHERE status = 'Familiar')::int AS familiar,
      COUNT(*) FILTER (WHERE status = 'New')::int AS new_words
    FROM words
  `);
  const row = result.rows[0];
  const total = Number(row?.total ?? 0);
  const mastered = Number(row?.mastered ?? 0);
  res.json({
    total,
    due: Number(row?.due ?? 0),
    mastered,
    learning: Number(row?.learning ?? 0),
    familiar: Number(row?.familiar ?? 0),
    newWords: Number(row?.new_words ?? 0),
    masteryPercent: total ? Math.round((mastered / total) * 100) : 0,
  });
}));

wordsRouter.get("/due", wrap(async (_req, res) => {
  const due = await query<WordRow>(
    "SELECT * FROM words WHERE due_at <= NOW() ORDER BY due_at ASC, id ASC",
  );
  if (due.rows.length) {
    res.json(due.rows.map(mapWord));
    return;
  }
  const all = await query<WordRow>("SELECT * FROM words ORDER BY id ASC");
  res.json(all.rows.map(mapWord));
}));

wordsRouter.get("/:id", wrap(async (req, res) => {
  const result = await query<WordRow>("SELECT * FROM words WHERE id = $1", [req.params.id]);
  const word = result.rows[0];
  if (!word) {
    res.status(404).json({ error: "Word not found" });
    return;
  }
  res.json(mapWord(word));
}));

wordsRouter.post("/", wrap(async (req, res) => {
  const body = req.body as WordInput;
  const word = text(body.word);
  if (!word) {
    res.status(400).json({ error: "Word is required" });
    return;
  }

  const result = await query<WordRow>(
    `INSERT INTO words (word, translation, definition, example, level, topic, source, notes, status, due_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'New', NOW())
     RETURNING *`,
    [
      word,
      text(body.translation),
      text(body.definition),
      text(body.example),
      parseLevel(body.level),
      text(body.topic),
      text(body.source),
      text(body.notes),
    ],
  );
  res.status(201).json(mapWord(result.rows[0]));
}));

wordsRouter.patch("/:id", wrap(async (req, res) => {
  const existing = await query<WordRow>("SELECT * FROM words WHERE id = $1", [req.params.id]);
  if (!existing.rows[0]) {
    res.status(404).json({ error: "Word not found" });
    return;
  }

  const body = req.body as WordInput & { status?: WordStatus };
  const current = existing.rows[0];
  const word = text(body.word ?? current.word);
  if (!word) {
    res.status(400).json({ error: "Word is required" });
    return;
  }

  const status = STATUSES.includes(body.status as WordStatus)
    ? (body.status as WordStatus)
    : current.status;

  const result = await query<WordRow>(
    `UPDATE words SET
      word = $1,
      translation = $2,
      definition = $3,
      example = $4,
      level = $5,
      topic = $6,
      source = $7,
      notes = $8,
      status = $9,
      updated_at = NOW()
     WHERE id = $10
     RETURNING *`,
    [
      word,
      body.translation !== undefined ? text(body.translation) : current.translation,
      body.definition !== undefined ? text(body.definition) : current.definition,
      body.example !== undefined ? text(body.example) : current.example,
      body.level !== undefined ? parseLevel(body.level) : current.level,
      body.topic !== undefined ? text(body.topic) : current.topic,
      body.source !== undefined ? text(body.source) : current.source,
      body.notes !== undefined ? text(body.notes) : current.notes,
      status,
      req.params.id,
    ],
  );
  res.json(mapWord(result.rows[0]));
}));

wordsRouter.post("/:id/review", wrap(async (req, res) => {
  const rating = req.body?.rating as Rating;
  if (!RATINGS.includes(rating)) {
    res.status(400).json({ error: "Rating must be Again, Hard, Good or Easy" });
    return;
  }

  const existing = await query<WordRow>("SELECT * FROM words WHERE id = $1", [req.params.id]);
  if (!existing.rows[0]) {
    res.status(404).json({ error: "Word not found" });
    return;
  }

  const { status, dueAt } = scheduleReview(rating);
  const result = await query<WordRow>(
    `UPDATE words SET status = $1, due_at = $2, updated_at = NOW()
     WHERE id = $3
     RETURNING *`,
    [status, dueAt.toISOString(), req.params.id],
  );
  res.json(mapWord(result.rows[0]));
}));

wordsRouter.delete("/:id", wrap(async (req, res) => {
  const result = await query<WordRow>("DELETE FROM words WHERE id = $1 RETURNING *", [
    req.params.id,
  ]);
  if (!result.rows[0]) {
    res.status(404).json({ error: "Word not found" });
    return;
  }
  res.status(204).end();
}));
