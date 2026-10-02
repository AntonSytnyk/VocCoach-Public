import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../api";
import { CourseFlag } from "../flag";
import { useT } from "../i18n";
import { VOCAB_TOPICS } from "../topics";
import type { TeacherOverview, TeacherStudentActivity, TeacherTopicPick, Word } from "../types";
import { filterVocab } from "../vocabSearch";

const LOCALE: Record<string, string> = {
  en: "en-GB",
  ru: "ru-RU",
  uk: "uk-UA",
  pl: "pl-PL",
};

function formatWhen(iso: string, lang: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(LOCALE[lang] || "en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

type Props = {
  readOnly?: boolean;
};

export default function TeacherStudents({ readOnly = false }: Props) {
  const { t, lang } = useT();
  const [data, setData] = useState<TeacherOverview | null>(null);
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [addBusy, setAddBusy] = useState(false);
  const [addOk, setAddOk] = useState("");
  const [vocabStudentId, setVocabStudentId] = useState<number | null>(null);
  const [vocabProfileId, setVocabProfileId] = useState<number | null>(null);
  const [allWords, setAllWords] = useState<Word[] | null>(null);
  const [topicWords, setTopicWords] = useState<Word[] | null>(null);
  const [topicReasons, setTopicReasons] = useState<Record<number, string>>({});
  const [topicSource, setTopicSource] = useState<"ai" | "heuristic" | "">("");
  const [topicUsedAi, setTopicUsedAi] = useState(false);
  const [topicProvider, setTopicProvider] = useState<TeacherTopicPick["provider"]>("none");
  const [vocabBusy, setVocabBusy] = useState(false);
  const [topicBusy, setTopicBusy] = useState(false);
  const [vocabTitle, setVocabTitle] = useState("");
  const [topicFilter, setTopicFilter] = useState("");
  const [textFilter, setTextFilter] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [activity, setActivity] = useState<TeacherStudentActivity | null>(null);
  const [activityBusy, setActivityBusy] = useState(false);

  const baseWords = topicFilter.trim().length >= 2 ? topicWords : allWords;

  const visibleWords = useMemo(() => {
    if (!baseWords) return null;
    return filterVocab(baseWords, textFilter);
  }, [baseWords, textFilter]);

  const load = useCallback(() => api.getTeacherOverview().then(setData), []);

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, [load]);

  useEffect(() => {
    if (!selectedId) {
      setActivity(null);
      return;
    }
    setActivityBusy(true);
    api
      .getTeacherStudentActivity(selectedId, 14)
      .then(setActivity)
      .catch(() => setActivity(null))
      .finally(() => setActivityBusy(false));
  }, [selectedId]);

  useEffect(() => {
    const topic = topicFilter.trim();
    if (topic.length < 2 || !vocabStudentId || !vocabProfileId || !allWords?.length) {
      setTopicWords(null);
      setTopicReasons({});
      setTopicSource("");
      setTopicUsedAi(false);
      setTopicProvider("none");
      return;
    }

    const timer = window.setTimeout(() => {
      setTopicBusy(true);
      api
        .pickTeacherTopicWords(vocabStudentId, vocabProfileId, topic)
        .then((result) => {
          setTopicWords(result.words);
          setTopicReasons(result.reasons);
          setTopicSource(result.source);
          setTopicUsedAi(result.usedAi);
          setTopicProvider(result.provider);
        })
        .catch((err: Error) => setError(err.message))
        .finally(() => setTopicBusy(false));
    }, 650);

    return () => window.clearTimeout(timer);
  }, [topicFilter, vocabStudentId, vocabProfileId, allWords]);

  async function onAdd(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setAddOk("");
    setAddBusy(true);
    try {
      const result = await api.addTeacherStudent(email.trim());
      setAddOk(
        result.linked
          ? t("teacher.addLinked", { email: result.email })
          : t("teacher.addPending", { email: result.email }),
      );
      setEmail("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setAddBusy(false);
    }
  }

  async function removeStudent(id: number) {
    setError("");
    try {
      await api.removeTeacherStudent(id);
      if (vocabStudentId === id) {
        setVocabStudentId(null);
        setVocabProfileId(null);
        setAllWords(null);
        setTopicWords(null);
      }
      if (selectedId === id) setSelectedId(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  async function revokeInvite(inviteEmail: string) {
    setError("");
    try {
      await api.revokeTeacherInvite(inviteEmail);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  async function openVocabulary(studentId: number, profileId: number, label: string) {
    setVocabStudentId(studentId);
    setVocabProfileId(profileId);
    setVocabTitle(label);
    setVocabBusy(true);
    setAllWords(null);
    setTopicWords(null);
    setTopicFilter("");
    setTextFilter("");
    setTopicReasons({});
    setTopicSource("");
    setTopicUsedAi(false);
    setTopicProvider("none");
    try {
      const result = await api.getTeacherStudentVocabulary(studentId, profileId);
      setAllWords(result.words);
      setVocabTitle(`${label} · ${result.profile.courseName}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setVocabBusy(false);
    }
  }

  if (!data) {
    return <p className="muted">{t("common.loading")}</p>;
  }

  const selected = data.students.find((s) => s.id === selectedId) ?? null;

  return (
    <div className="admin-tab-panel">
      {error ? <p className="error">{error}</p> : null}

      {readOnly ? <p className="muted small">{t("teacher.rosterReadOnly")}</p> : null}

      {!readOnly ? (
        <div className="card">
          <h2>{t("teacher.addTitle")}</h2>
          <p className="muted small">{t("teacher.addHint")}</p>
          <form className="admin-search" onSubmit={(event) => void onAdd(event)}>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder={t("teacher.addEmail")}
              aria-label={t("teacher.addEmail")}
              required
            />
            <button type="submit" className="button primary" disabled={addBusy}>
              {addBusy ? t("common.loading") : t("teacher.addBtn")}
            </button>
          </form>
          {addOk ? <p className="muted small">{addOk}</p> : null}
        </div>
      ) : null}

      {!readOnly && data.pendingStudents.length > 0 ? (
        <div className="card" style={{ marginTop: 18 }}>
          <h2>{t("teacher.pendingTitle")}</h2>
          <p className="muted small">{t("teacher.pendingHint")}</p>
          <ul className="admin-list admin-pending-list">
            {data.pendingStudents.map((row) => (
              <li key={row.email}>
                <div>
                  <strong>{row.email}</strong>
                  <span className="muted small">{t("teacher.pendingBadge")}</span>
                </div>
                <button type="button" className="button" onClick={() => void revokeInvite(row.email)}>
                  {t("teacher.revokeInvite")}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="card" style={{ marginTop: 18 }}>
        <h2>{t("teacher.studentsTitle")}</h2>
        {data.students.length === 0 ? (
          <p className="muted small">{t("teacher.empty")}</p>
        ) : (
          <ul className="admin-user-list">
            {data.students.map((student) => (
              <li key={student.id}>
                <div className="admin-user-main">
                  <strong>{student.name}</strong>
                  <span className="muted small">{student.email}</span>
                  <div className="teacher-student-stats muted small">
                    <span>{t("teacher.reviews7d", { n: student.reviewsLast7Days })}</span>
                    <span> · </span>
                    <span>{t("teacher.mistakesWeek", { n: student.mistakesThisWeek })}</span>
                  </div>
                  <p className="admin-subtitle teacher-profiles-heading">{t("teacher.profilesTitle")}</p>
                  <ul className="teacher-profile-chips">
                    {student.profiles.map((profile) => (
                      <li key={profile.id}>
                        <span className="teacher-profile-badge">{t("teacher.profileBadge")}</span>
                        <CourseFlag code={profile.courseCode} size={20} />
                        <span>{profile.name}</span>
                        <span className="muted">
                          {profile.practiceToday}/{profile.dailyGoal} · 🔥{profile.streak} · {profile.wordCount}{" "}
                          {t("teacher.words")}
                        </span>
                        <button
                          type="button"
                          className="button"
                          onClick={() =>
                            void openVocabulary(
                              student.id,
                              profile.id,
                              `${student.name} — ${profile.name}`,
                            )
                          }
                        >
                          {t("teacher.viewVocab")}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="admin-user-actions">
                  <button type="button" className="button primary" onClick={() => setSelectedId(student.id)}>
                    {t("teacher.viewActivity")}
                  </button>
                  {!readOnly ? (
                    <button type="button" className="button" onClick={() => void removeStudent(student.id)}>
                      {t("teacher.removeStudent")}
                    </button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {selected ? (
        <div className="card" style={{ marginTop: 18 }}>
          <h2>{t("teacher.activityTitle", { name: selected.name })}</h2>
          {activityBusy || !activity ? (
            <p className="muted">{t("common.loading")}</p>
          ) : (
            <>
              <p className="muted small">{t("teacher.activityHint", { days: activity.days })}</p>
              <h3 className="admin-subtitle">{t("teacher.recentPractice")}</h3>
              {activity.recentReviews.length === 0 ? (
                <p className="muted small">{t("teacher.noPractice")}</p>
              ) : (
                <ul className="admin-list">
                  {activity.recentReviews.map((row, index) => (
                    <li key={`${row.at}-${index}`}>
                      <span>{formatWhen(row.at, lang)}</span>
                      {row.profileName ? <span className="muted small"> — {row.profileName}</span> : null}
                    </li>
                  ))}
                </ul>
              )}
              <h3 className="admin-subtitle">{t("teacher.recentMistakes")}</h3>
              {activity.recentMistakes.length === 0 ? (
                <p className="muted small">{t("teacher.noMistakes")}</p>
              ) : (
                <ul className="admin-list">
                  {activity.recentMistakes.map((row, index) => (
                    <li key={`${row.at}-${index}`}>
                      <span>{formatWhen(row.at, lang)}</span>
                      <span className="muted small">
                        {" "}
                        — {row.profileName}: {row.givenAnswer || "—"} → {row.expected}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      ) : null}

      {vocabProfileId && vocabStudentId ? (
        <div className="card" style={{ marginTop: 18 }}>
          <h2>{t("teacher.vocabTitle", { name: vocabTitle })}</h2>
          {vocabBusy ? (
            <p className="muted">{t("common.loading")}</p>
          ) : allWords && allWords.length === 0 ? (
            <p className="muted small">{t("teacher.vocabEmpty")}</p>
          ) : allWords ? (
            <>
              <div className="admin-vocab-toolbar">
                <label className="admin-field admin-field-grow">
                  <span className="admin-field-label">{t("teacher.topicFilter")}</span>
                  <input
                    type="text"
                    list="teacher-topic-suggestions"
                    value={topicFilter}
                    onChange={(event) => setTopicFilter(event.target.value)}
                    placeholder={t("teacher.topicPlaceholder")}
                    aria-label={t("teacher.topicFilter")}
                  />
                  <datalist id="teacher-topic-suggestions">
                    {VOCAB_TOPICS.map((topic) => (
                      <option key={topic} value={t(`suggest.topics.${topic}`)} />
                    ))}
                  </datalist>
                </label>
                <label className="admin-field admin-field-grow">
                  <span className="admin-field-label">{t("teacher.textFilter")}</span>
                  <input
                    type="search"
                    value={textFilter}
                    onChange={(event) => setTextFilter(event.target.value)}
                    placeholder={t("teacher.textFilterPlaceholder")}
                    aria-label={t("teacher.textFilter")}
                  />
                </label>
              </div>
              {topicFilter.trim().length >= 2 ? (
                <p className="muted small">
                  {topicBusy
                    ? t("teacher.topicAiBusy")
                    : topicSource === "ai"
                      ? topicProvider === "pollinations"
                        ? t("teacher.topicFreeAiDone")
                        : t("teacher.topicAiDone")
                      : topicUsedAi
                        ? t("teacher.topicHeuristic")
                        : t("teacher.topicHeuristicOnly")}
                </p>
              ) : null}
              {topicFilter.trim().length >= 2 && !topicBusy && visibleWords?.length === 0 ? (
                <p className="muted small">{t("teacher.topicNoMatch")}</p>
              ) : null}
              {visibleWords && visibleWords.length > 0 ? (
                <p className="muted small">
                  {t("teacher.matchCount", {
                    n: visibleWords.length,
                    total: allWords.length,
                  })}
                </p>
              ) : null}
              <div className="table-card admin-vocab-table">
                <table>
                  <thead>
                    <tr>
                      <th>{t("vocab.word")}</th>
                      <th>{t("practice.translationLabel")}</th>
                      <th>{t("vocab.status")}</th>
                      {topicFilter.trim().length >= 2 ? <th>{t("teacher.aiWhy")}</th> : null}
                    </tr>
                  </thead>
                  <tbody>
                    {(visibleWords ?? []).map((word) => (
                      <tr key={word.id}>
                        <td>{word.word}</td>
                        <td>{word.translation || word.definition || "—"}</td>
                        <td>{word.status}</td>
                        {topicFilter.trim().length >= 2 ? (
                          <td className="muted small">{topicReasons[word.id] || "—"}</td>
                        ) : null}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
