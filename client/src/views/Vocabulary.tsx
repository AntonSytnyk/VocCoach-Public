import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import type { Word } from "../types";

export default function Vocabulary() {
  const [words, setWords] = useState<Word[]>([]);
  const [search, setSearch] = useState("");
  const [level, setLevel] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .getWords()
      .then(setWords)
      .catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return words.filter((word) => {
      const matchesQuery =
        !q ||
        word.word.toLowerCase().includes(q) ||
        word.translation.toLowerCase().includes(q) ||
        word.definition.toLowerCase().includes(q) ||
        word.topic.toLowerCase().includes(q);
      const matchesLevel = !level || word.level === level;
      return matchesQuery && matchesLevel;
    });
  }, [words, search, level]);

  async function remove(id: number) {
    if (!window.confirm("Delete this word?")) return;
    await api.deleteWord(id);
    setWords((current) => current.filter((word) => word.id !== id));
  }

  if (error) {
    return <div className="card empty">{error}</div>;
  }

  return (
    <>
      <div className="eyebrow">Library</div>
      <h1>My Vocabulary</h1>
      <div className="toolbar">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search words..."
          style={{ maxWidth: 330 }}
        />
        <select value={level} onChange={(e) => setLevel(e.target.value)}>
          <option value="">All levels</option>
          <option>B1</option>
          <option>B2</option>
          <option>C1</option>
          <option>C2</option>
        </select>
        <Link className="button primary" to="/words/new">
          ＋ Add word
        </Link>
      </div>
      <div className="card table-card">
        <table>
          <thead>
            <tr>
              <th>Word</th>
              <th>Meaning</th>
              <th>Level</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="empty">
                  No words found.
                </td>
              </tr>
            ) : (
              filtered.map((word) => (
                <tr key={word.id}>
                  <td>
                    <Link to={`/words/${word.id}`}>
                      <strong>{word.word}</strong>
                    </Link>
                    <br />
                    <span className="muted small">{word.topic}</span>
                  </td>
                  <td>{word.translation || word.definition}</td>
                  <td>
                    <span className="badge">{word.level}</span>
                  </td>
                  <td>
                    <span className={`status status-${word.status.toLowerCase()}`}>
                      {word.status}
                    </span>
                  </td>
                  <td>
                    <button className="danger" onClick={() => remove(word.id)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
