# Vocabulary Coach

Web app for turning passive English vocabulary into active vocabulary with retrieval practice and spaced repetition.

## Run

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

By default the API uses a local PostgreSQL engine (PGlite) and stores data in `server/data`.

To use a full PostgreSQL server, set `DATABASE_URL` and start the database, for example:

```bash
docker compose up -d
```

```
DATABASE_URL=postgres://vocab:vocab@localhost:5432/vocabulary_coach
```

## MVP

- Dashboard: totals, due words, mastery
- My Vocabulary: search, CEFR filter, edit, delete
- Add / edit word
- Flashcard practice
- Ratings: Again / Hard / Good / Easy
- Simple spaced repetition
