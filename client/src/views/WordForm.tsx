import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import type { CefrLevel, WordInput } from "../types";

const empty: WordInput = {
  word: "",
  translation: "",
  definition: "",
  example: "",
  level: "B2",
  topic: "",
  source: "",
  notes: "",
};

export default function WordForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);
  const [form, setForm] = useState<WordInput>(empty);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(isEdit);

  useEffect(() => {
    if (!id) {
      setForm(empty);
      setLoading(false);
      return;
    }

    api
      .getWord(id)
      .then((word) =>
        setForm({
          word: word.word,
          translation: word.translation,
          definition: word.definition,
          example: word.example,
          level: word.level,
          topic: word.topic,
          source: word.source,
          notes: word.notes,
        }),
      )
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  function update<K extends keyof WordInput>(key: K, value: WordInput[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      if (isEdit && id) {
        await api.updateWord(Number(id), form);
      } else {
        await api.createWord(form);
      }
      navigate("/vocabulary");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save word");
    }
  }

  if (loading) {
    return <p className="muted">Loading word…</p>;
  }

  return (
    <>
      <div className="eyebrow">{isEdit ? "Edit vocabulary" : "Add vocabulary"}</div>
      <h1>{isEdit ? "Edit word" : "Add a word"}</h1>
      <div className="card">
        <form onSubmit={onSubmit}>
          <label>Word *</label>
          <input
            value={form.word}
            onChange={(e) => update("word", e.target.value)}
            required
            placeholder="e.g. sustainable"
          />

          <label>Translation</label>
          <input
            value={form.translation}
            onChange={(e) => update("translation", e.target.value)}
            placeholder="e.g. устойчивый"
          />

          <label>Definition</label>
          <textarea
            value={form.definition}
            onChange={(e) => update("definition", e.target.value)}
            rows={2}
            placeholder="A clear English definition"
          />

          <label>Example sentence</label>
          <textarea
            value={form.example}
            onChange={(e) => update("example", e.target.value)}
            rows={2}
            placeholder="A natural example"
          />

          <div className="grid2">
            <div>
              <label>Level</label>
              <select
                value={form.level}
                onChange={(e) => update("level", e.target.value as CefrLevel)}
              >
                <option>B1</option>
                <option>B2</option>
                <option>C1</option>
                <option>C2</option>
              </select>
            </div>
            <div>
              <label>Topic</label>
              <input
                value={form.topic}
                onChange={(e) => update("topic", e.target.value)}
                placeholder="Work, Travel, Feelings..."
              />
            </div>
          </div>

          <label>Source</label>
          <input
            value={form.source}
            onChange={(e) => update("source", e.target.value)}
            placeholder="Article, course, conversation..."
          />

          <label>Notes</label>
          <textarea
            value={form.notes}
            onChange={(e) => update("notes", e.target.value)}
            rows={2}
            placeholder="Personal notes"
          />

          {error ? <p className="error">{error}</p> : null}

          <div className="form-actions">
            <button type="submit" className="primary">
              Save word
            </button>
            <Link className="button" to="/vocabulary">
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </>
  );
}
