import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { downloadVocabExcel, parseVocabFile } from "../excel";
import { useT } from "../i18n";
import { useProfile } from "../profile";
import { ShareBox } from "../ShareBox";
import { SpeakButton } from "../speak";
import { CEFR_LEVELS, type Word } from "../types";
import { filterVocab, highlightParts } from "../vocabSearch";

type VocabView = "cards" | "table";
const VIEW_KEY = "vc_vocab_view";

function readView(): VocabView {
  try {
    return localStorage.getItem(VIEW_KEY) === "table" ? "table" : "cards";
  } catch {
    return "cards";
  }
}

export default function Vocabulary() {
  const { t } = useT();
  const { current, refresh } = useProfile();
  const fileRef = useRef<HTMLInputElement>(null);
  const [words, setWords] = useState<Word[]>([]);
  const [search, setSearch] = useState("");
  const [level, setLevel] = useState("");
  const [view, setView] = useState<VocabView>(readView);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [importing, setImporting] = useState(false);
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    api
      .getWords()
      .then((list) => {
        setWords(list);
        setLoadError("");
      })
      .catch((err: Error) => setLoadError(err.message));
  }, [current?.id, current?.courseCode]);

  function chooseView(next: VocabView) {
    setView(next);
    localStorage.setItem(VIEW_KEY, next);
  }

  const filtered = useMemo(() => filterVocab(words, search, level), [words, search, level]);

  async function remove(id: number) {
    if (!window.confirm(t("vocab.confirmDelete"))) return;
    await api.deleteWord(id);
    setWords((currentWords) => currentWords.filter((word) => word.id !== id));
  }

  async function onExport() {
    setError("");
    setNotice("");
    try {
      const course = current?.courseCode || "en";
      await downloadVocabExcel(words, `vocabulary-${course}.xlsx`);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("vocab.exportError"));
    }
  }

  async function onImport(file: File | undefined) {
    if (!file) return;
    setError("");
    setNotice("");
    setImporting(true);
    try {
      const items = await parseVocabFile(await file.arrayBuffer(), current?.level ?? "B2");
      if (!items.length) {
        setError(t("vocab.importNone"));
        return;
      }
      const result = await api.importWords(items);
      setWords(await api.getWords());
      await refresh();
      setNotice(t("vocab.imported", { added: result.added, skipped: result.skipped }));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("vocab.importError"));
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  if (loadError) {
    return <div className="card empty">{loadError}</div>;
  }

  return (
    <>
      <div className="eyebrow">{t("vocab.eyebrow")}</div>
      <h1>{t("vocab.title")}</h1>
      <div className="toolbar">
        <form className="search-live" role="search" onSubmit={(event) => event.preventDefault()}>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("vocab.search")}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
            aria-label={t("vocab.search")}
          />
          {search ? (
            <button
              type="button"
              className="search-live-clear"
              onClick={() => setSearch("")}
              aria-label={t("vocab.clearSearch")}
            >
              ×
            </button>
          ) : null}
        </form>
        <select value={level} onChange={(e) => setLevel(e.target.value)}>
          <option value="">{t("vocab.allLevels")}</option>
          {CEFR_LEVELS.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
        <div className="view-toggle" role="group" aria-label={t("vocab.view")}>
          <button
            type="button"
            className={view === "cards" ? "selected" : ""}
            onClick={() => chooseView("cards")}
          >
            {t("vocab.cards")}
          </button>
          <button
            type="button"
            className={view === "table" ? "selected" : ""}
            onClick={() => chooseView("table")}
          >
            {t("vocab.table")}
          </button>
        </div>
        <Link className="button primary" to="/words/new">
          {t("vocab.add")}
        </Link>
        <Link className="button" to="/from-text">
          {t("vocab.fromText")}
        </Link>
        <Link className="button" to="/suggest">
          {t("vocab.suggest")}
        </Link>
        <button type="button" onClick={() => void onExport()}>
          {t("vocab.export")}
        </button>
        <button type="button" disabled={importing} onClick={() => fileRef.current?.click()}>
          {importing ? t("vocab.importing") : t("vocab.import")}
        </button>
        <button type="button" onClick={() => setSharing((open) => !open)}>
          {t("share.copy")}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          hidden
          onChange={(event) => void onImport(event.target.files?.[0])}
        />
      </div>
      {sharing ? (
        <div className="card">
          <h2>{t("share.boxTitle")}</h2>
          <ShareBox />
        </div>
      ) : null}
      {notice ? <p className="muted">{notice}</p> : null}
      {error ? <p className="error">{error}</p> : null}
      {search.trim() || level ? (
        <p className="muted small search-live-count" aria-live="polite">
          {t("vocab.found", { n: filtered.length, total: words.length })}
        </p>
      ) : null}
      {filtered.length === 0 ? (
        <div className="card empty">{t("vocab.empty")}</div>
      ) : view === "table" ? (
        <VocabTable words={filtered} query={search} onRemove={remove} />
      ) : (
        <VocabCards words={filtered} query={search} onRemove={remove} />
      )}
    </>
  );
}

function VocabCards({
  words,
  query,
  onRemove,
}: {
  words: Word[];
  query: string;
  onRemove: (id: number) => void;
}) {
  const { t } = useT();
  return (
    <div className="vocab-list">
      {words.map((word) => (
        <article key={word.id} className="card vocab-card">
          <div className="vocab-card-head">
            <div>
              <WordHead word={word} query={query} />
              {word.topic ? (
                <span className="muted small">
                  <Hit text={word.topic} query={query} />
                </span>
              ) : null}
            </div>
            <div className="vocab-meta">
              <span className="badge">{word.level}</span>
              <span className={`status status-${word.status.toLowerCase()}`}>
                {t(`status.${word.status}`)}
              </span>
            </div>
          </div>
          <WordContext word={word} query={query} />
          <div className="form-actions">
            <Link className="button" to={`/words/${word.id}`}>
              {t("vocab.edit")}
            </Link>
            <button className="danger" type="button" onClick={() => void onRemove(word.id)}>
              {t("vocab.delete")}
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}

function VocabTable({
  words,
  query,
  onRemove,
}: {
  words: Word[];
  query: string;
  onRemove: (id: number) => void;
}) {
  const { t } = useT();
  return (
    <div className="card table-card">
      <table>
        <thead>
          <tr>
            <th>{t("vocab.word")}</th>
            <th>{t("vocab.meaning")}</th>
            <th>{t("word.level")}</th>
            <th>{t("vocab.status")}</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {words.map((word) => (
            <tr key={word.id}>
              <td>
                <WordHead word={word} query={query} />
                {word.topic ? (
                  <>
                    <br />
                    <span className="muted small">
                      <Hit text={word.topic} query={query} />
                    </span>
                  </>
                ) : null}
              </td>
              <td>
                <WordContext word={word} query={query} compact />
              </td>
              <td>
                <span className="badge">{word.level}</span>
              </td>
              <td>
                <span className={`status status-${word.status.toLowerCase()}`}>
                  {t(`status.${word.status}`)}
                </span>
              </td>
              <td>
                <div className="form-actions">
                  <Link className="button" to={`/words/${word.id}`}>
                    {t("vocab.edit")}
                  </Link>
                  <button className="danger" type="button" onClick={() => void onRemove(word.id)}>
                    {t("vocab.delete")}
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function WordHead({ word, query }: { word: Word; query: string }) {
  return (
    <div className="vocab-word">
      <Link to={`/words/${word.id}`}>
        <strong>
          <Hit text={word.word} query={query} />
        </strong>
      </Link>
      <SpeakButton text={word.word} courseCode={word.courseCode} />
      {word.ipa ? <span className="ipa">{word.ipa}</span> : null}
    </div>
  );
}

function WordContext({ word, query, compact }: { word: Word; query: string; compact?: boolean }) {
  return (
    <>
      {word.translation ? (
        <p className={compact ? "vocab-translation compact" : "vocab-translation"}>
          <Hit text={word.translation} query={query} />
        </p>
      ) : null}
      {word.definition ? (
        <p className="vocab-definition">
          <Hit text={word.definition} query={query} />
        </p>
      ) : null}
      {word.example ? (
        <p className="vocab-example">
          <Hit text={word.example} query={query} />{" "}
          <SpeakButton text={word.example} courseCode={word.courseCode} />
        </p>
      ) : null}
    </>
  );
}

function Hit({ text, query }: { text: string; query: string }) {
  return (
    <>
      {highlightParts(text, query).map((part, index) =>
        part.hit ? (
          <mark key={`${part.text}-${index}`} className="search-hit">
            {part.text}
          </mark>
        ) : (
          <span key={`${part.text}-${index}`}>{part.text}</span>
        ),
      )}
    </>
  );
}
