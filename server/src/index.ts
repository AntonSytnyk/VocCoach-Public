import express from "express";
import cors from "cors";
import { initDb } from "./db.js";
import { wordsRouter } from "./routes.js";

const app = express();
const port = Number(process.env.PORT) || 4000;

app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.use("/api/words", wordsRouter);

app.use((error: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(error);
  res.status(500).json({ error: "Internal server error" });
});

const db = await initDb();
app.listen(port, () => {
  console.log(`Vocabulary Coach API on http://localhost:${port} (${db.engine})`);
});
