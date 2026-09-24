import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth";
import { CourseFlag } from "../flag";
import { useT } from "../i18n";
import { useProfile } from "../profile";
import { SpeakButton } from "../speak";
import type { ShareDeck } from "../types";

export default function Share() {
  const { token = "" } = useParams();
  const { t } = useT();
  const { user, ready } = useAuth();
  const { current, startCourse, refresh } = useProfile();
  const [deck, setDeck] = useState<ShareDeck | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) return;
    api
      .getShare(token)
      .then((next) => {
        setDeck(next);
        setSelected(next.words.filter((word) => !word.alreadyKnown).map((word) => word.word));
        setError("");
      })
      .catch((err: Error) => setError(err.message));
  }, [token, current?.id, current?.courseCode]);

  const fresh = useMemo(
    () => (deck?.words ?? []).filter((word) => selected.includes(word.word) && !word.alreadyKnown),
    [deck, selected],
  );

  function toggle(word: string) {
    setSelected((currentSelected) =>
      currentSelected.includes(word)
        ? currentSelected.filter((item) => item !== word)
        : [...currentSelected, word],
    );
  }

  async function copySelected() {
    if (!deck || !fresh.length || busy) return;
    setBusy(true);
    setNotice("");
    setError("");
    try {
      if (current && current.courseCode !== deck.courseCode) {
        await startCourse(deck.courseCode);
      }
      const result = await api.copyShare(deck.token, fresh.map((word) => word.word));
      await refresh();
      const next = await api.getShare(deck.token);
      setDeck(next);
      setSelected(next.words.filter((word) => !word.alreadyKnown).map((word) => word.word));
      setNotice(t("share.imported", { added: result.added, skipped: result.skipped }));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("share.error"));
    } finally {
      setBusy(false);
    }
  }

  const next = token ? `/share/${token}` : "/";

  return (
    <div className="share-page">
      <Link to="/" className="brand">
        Vocabulary <span>Coach</span>
      </Link>
      {error && !deck ? (
        <div className="card empty">{error}</div>
      ) : !deck || !ready ? (
        <p className="muted">{t("common.loading")}</p>
      ) : (
        <div className="card">
          <div className="eyebrow">{t("share.eyebrow")}</div>
          <h1>{t("share.title", { name: deck.ownerName })}</h1>
          <p className="muted">
            <CourseFlag code={deck.courseCode} size={22} /> {deck.courseName} · {deck.ownerLevel} ·{" "}
            {t("share.count", { n: deck.wordCount })}
          </p>
          {deck.mine ? <p className="muted">{t("share.mine")}</p> : null}
          {error ? <p className="error">{error}</p> : null}
          {notice ? <p className="muted">{notice}</p> : null}

          {!user ? (
            <div className="form-actions">
              <Link className="button primary" to={`/login?next=${encodeURIComponent(next)}`}>
                {t("share.login")}
              </Link>
              <Link className="button" to={`/register?next=${encodeURIComponent(next)}`}>
                {t("auth.createAccount")}
              </Link>
            </div>
          ) : (
            <div className="form-actions">
              <button className="primary" type="button" disabled={!fresh.length || busy} onClick={() => void copySelected()}>
                {busy ? t("share.adding") : t("share.add", { n: fresh.length })}
              </button>
              <Link className="button" to="/vocabulary">
                {t("nav.vocab")}
              </Link>
            </div>
          )}

          {!deck.words.length ? (
            <p className="muted">{t("share.empty")}</p>
          ) : (
            <div className="extract-list" style={{ marginTop: 18 }}>
              {deck.words.map((word) => (
                <article
                  key={word.word}
                  className={`card extract-card${word.alreadyKnown ? " is-known" : ""}`}
                >
                  <label className="extract-pick">
                    <input
                      type="checkbox"
                      checked={selected.includes(word.word)}
                      disabled={!user || word.alreadyKnown}
                      onChange={() => toggle(word.word)}
                    />
                    <span>
                      <strong>{word.word}</strong>
                      {word.translation ? <span className="muted"> · {word.translation}</span> : null}
                    </span>
                  </label>
                  <SpeakButton text={word.word} courseCode={deck.courseCode} />
                  {word.definition ? <p className="muted small">{word.definition}</p> : null}
                  <p className="muted small">
                    {word.alreadyKnown ? t("share.already") : `${word.level}${word.topic ? ` · ${word.topic}` : ""}`}
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
