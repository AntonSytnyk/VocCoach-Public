import { FormEvent, useEffect, useRef, useState, type FocusEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import { useT } from "../i18n";
import { nativeLangMeta } from "../languages";
import { useProfile } from "../profile";
import { SpeakButton } from "../speak";
import TopicPick from "../components/TopicPick";
import { CEFR_LEVELS, type AiStatus, type WordContextInput, type WordInput } from "../types";

const empty: WordInput = {
  word: "",
  translation: "",
  definition: "",
  example: "",
  level: "B2",
  topic: "",
  source: "",
  notes: "",
  ipa: "",
};

export default function WordForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { current } = useProfile();
  const { t } = useT();
  const isEdit = Boolean(id);
  const [form, setForm] = useState<WordInput>({
    ...empty,
    level: current?.level ?? "B2",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(isEdit);
  const [enriching, setEnriching] = useState(false);
  const [ai, setAi] = useState<AiStatus | null>(null);
  const [aiNote, setAiNote] = useState("");
  const enrichingRef = useRef(false);
  const [contextDrafts, setContextDrafts] = useState<WordContextInput[]>([]);
  const [selectedContexts, setSelectedContexts] = useState<Record<number, boolean>>({});

  useEffect(() => {
    api.getAiStatus().then(setAi).catch(() => setAi(null));
  }, [current?.id]);

  useEffect(() => {
    if (!id) {
      setForm({ ...empty, level: current?.level ?? "B2" });
      setContextDrafts([]);
      setSelectedContexts({});
      setLoading(false);
      setAiNote("");
      return;
    }

    api
      .getWord(id)
      .then((word) => {
        setForm({
          word: word.word,
          translation: word.translation,
          definition: word.definition,
          example: word.example,
          level: word.level,
          topic: word.topic,
          source: word.source,
          notes: word.notes,
          ipa: word.ipa || "",
        });
        const drafts =
          word.contexts?.map((ctx) => ({
            id: ctx.id,
            sentence: ctx.sentence,
            targetForm: ctx.targetForm,
            translation: ctx.translation,
            source: ctx.source,
          })) ?? [];
        setContextDrafts(drafts);
        setSelectedContexts(Object.fromEntries(drafts.map((_, index) => [index, true])));
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id, current?.id, current?.level]);

  const native = nativeLangMeta(current?.nativeLang);
  const courseLang = t(current?.courseCode === "pl" ? "courseLang.pl" : "courseLang.en");

  function update<K extends keyof WordInput>(key: K, value: WordInput[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function scrollFieldIntoView(event: FocusEvent<HTMLElement>) {
    const el = event.currentTarget;
    window.setTimeout(() => {
      el.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 120);
  }

  async function addContext(force = true) {
    const word = form.word.trim();
    if (!word || enrichingRef.current) return;
    if (
      !force &&
      (form.translation.trim() || form.definition.trim() || form.example.trim())
    ) {
      return;
    }

    setError("");
    setAiNote("");
    enrichingRef.current = true;
    setEnriching(true);
    try {
      const context = await api.enrichWord({ word, level: form.level });
      setForm((current) => ({
        ...current,
        word: current.word.trim() || context.word,
        translation: force || !current.translation ? context.translation : current.translation,
        definition: force || !current.definition ? context.definition : current.definition,
        example: force || !current.example ? context.example : current.example,
        level: context.level || current.level,
        topic: force || !current.topic ? context.topic || current.topic : current.topic,
        source: current.source || context.source,
        notes: current.notes || context.notes,
        ipa: force || !current.ipa ? context.ipa || current.ipa : current.ipa,
      }));
      if (context.example.trim()) {
        setContextDrafts((rows) => {
          const next = [
            ...rows,
            {
              sentence: context.example,
              targetForm: context.word,
              translation: context.translation,
              source: "ai" as const,
            },
          ];
          setSelectedContexts((picked) => ({ ...picked, [next.length - 1]: true }));
          return next;
        });
      }
      setAiNote(
        context.provider === "dictionary" ? t("word.contextDict") : t("word.contextAi"),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add context");
    } finally {
      enrichingRef.current = false;
      setEnriching(false);
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      const contexts = contextDrafts.filter((_, index) => selectedContexts[index]);
      const payload = { ...form, contexts };
      if (isEdit && id) {
        await api.updateWord(Number(id), payload);
      } else {
        await api.createWord(payload);
      }
      navigate("/vocabulary");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save word");
    }
  }

  if (loading) {
    return <p className="muted">{t("word.loading")}</p>;
  }

  return (
    <div className="word-form">
      <div className="eyebrow">{isEdit ? t("word.editEyebrow") : t("word.addEyebrow")}</div>
      <h1>{isEdit ? t("word.editTitle") : t("word.addTitle")}</h1>
      {!isEdit ? (
        <p className="muted word-form__links">
          <Link to="/from-text">{t("word.fromTextLink")}</Link>
          {" · "}
          <Link to="/suggest">{t("word.suggestLink")}</Link>
        </p>
      ) : null}
      <div className="card word-form__card">
        <form onSubmit={onSubmit}>
          <label>{t("word.word")}</label>
          <div className="word-ai-row">
            <input
              value={form.word}
              onChange={(e) => update("word", e.target.value)}
              onFocus={scrollFieldIntoView}
              onBlur={(event) => {
                const next = event.relatedTarget;
                if (next instanceof HTMLElement && next.closest("button")) return;
                if (!isEdit) void addContext(false);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  void addContext(true);
                }
              }}
              required
              placeholder={current?.courseCode === "pl" ? "e.g. zrównoważony" : "e.g. sustainable"}
            />
            <div className="word-ai-row__actions">
              <button
                type="button"
                className="primary"
                onClick={() => void addContext(true)}
                disabled={enriching || !form.word.trim()}
              >
                {enriching ? t("word.adding") : t("word.addContext")}
              </button>
              <SpeakButton text={form.word} courseCode={current?.courseCode} />
            </div>
          </div>
          <p className="muted small ai-hint">
            {aiNote ||
              ai?.label ||
              `Type a word, then add a ${native.nativeName} translation and a ${courseLang} definition and example.`}
          </p>

          <label>{t("word.ipa")}</label>
          <input
            value={form.ipa}
            onChange={(e) => update("ipa", e.target.value)}
            onFocus={scrollFieldIntoView}
            placeholder={current?.courseCode === "pl" ? "e.g. /zɾu.nɔˈva.ʐɔ.nɨ/" : "e.g. /səˈsteɪnəbl/"}
          />

          <label>{t("word.translation", { lang: native.nativeName })}</label>
          <input
            value={form.translation}
            onChange={(e) => update("translation", e.target.value)}
            onFocus={scrollFieldIntoView}
            placeholder={`e.g. ${native.example}`}
          />

          <label>{t("word.definition", { lang: courseLang })}</label>
          <textarea
            value={form.definition}
            onChange={(e) => update("definition", e.target.value)}
            onFocus={scrollFieldIntoView}
            rows={2}
            placeholder={t("word.definitionHint", { lang: courseLang })}
          />

          <label>{t("word.example")}</label>
          <textarea
            value={form.example}
            onChange={(e) => update("example", e.target.value)}
            onFocus={scrollFieldIntoView}
            rows={2}
            placeholder={t("word.exampleHint", { lang: courseLang })}
          />

          {contextDrafts.length > 0 ? (
            <fieldset className="word-form__fieldset">
              <legend>{t("word.contextsPick")}</legend>
              <p className="muted small">{t("word.contextsPickHint")}</p>
              <ul className="word-context-list">
                {contextDrafts.map((ctx, index) => (
                  <li key={`${ctx.sentence}-${index}`}>
                    <label className="word-context-list__item">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedContexts[index])}
                        onChange={(event) =>
                          setSelectedContexts((picked) => ({
                            ...picked,
                            [index]: event.target.checked,
                          }))
                        }
                      />
                      <span>{ctx.sentence}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>
          ) : null}

          <fieldset className="word-form__fieldset word-form__fieldset--extra">
            <legend>{t("word.extra")}</legend>
            <p className="muted small">{t("word.level")}</p>
            <div className="level-pick">
              {CEFR_LEVELS.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`course-pick-btn${form.level === item ? " selected" : ""}`}
                  onClick={() => update("level", item)}
                >
                  {item}
                </button>
              ))}
            </div>
            <p className="muted small" style={{ marginTop: 12 }}>{t("word.topic")}</p>
            <TopicPick
              value={form.topic}
              onChange={(next) => update("topic", next)}
              allowCustom
            />
            <label>{t("word.source")}</label>
            <input
              value={form.source}
              onChange={(e) => update("source", e.target.value)}
              onFocus={scrollFieldIntoView}
              placeholder="Article, course, conversation..."
            />
            <label>{t("word.notes")}</label>
            <textarea
              value={form.notes}
              onChange={(e) => update("notes", e.target.value)}
              onFocus={scrollFieldIntoView}
              rows={2}
              placeholder={t("word.notesPlaceholder")}
            />
          </fieldset>

          {error ? <p className="error">{error}</p> : null}

          <div className="form-actions word-form__actions">
            <button type="submit" className="primary">
              {t("word.save")}
            </button>
            <Link className="button" to="/vocabulary">
              {t("word.cancel")}
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
