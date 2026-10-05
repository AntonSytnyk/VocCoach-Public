import { useT } from "../i18n";
import { VOCAB_TOPICS } from "../topics";

type Props = {
  value: string;
  onChange: (topic: string) => void;
  /** Empty option labeled “any topic” (Suggest). */
  allowAny?: boolean;
  /** Free-text field for custom topics (Word form). */
  allowCustom?: boolean;
};

export default function TopicPick({ value, onChange, allowAny = false, allowCustom = false }: Props) {
  const { t } = useT();
  const known = (VOCAB_TOPICS as readonly string[]).includes(value);
  const custom = value === "other" || (Boolean(value) && !known);

  return (
    <div className="topic-pick">
      <div className="topic-pick__grid" role="listbox" aria-label={t("suggest.topic")}>
        {allowAny ? (
          <button
            type="button"
            role="option"
            aria-selected={value === ""}
            className={`topic-pick__btn${value === "" ? " selected" : ""}`}
            onClick={() => onChange("")}
          >
            {t("suggest.anyTopic")}
          </button>
        ) : null}
        {VOCAB_TOPICS.map((item) => (
          <button
            key={item}
            type="button"
            role="option"
            aria-selected={value === item}
            className={`topic-pick__btn${value === item ? " selected" : ""}`}
            onClick={() => onChange(item)}
          >
            {t(`suggest.topics.${item}`)}
          </button>
        ))}
        {allowCustom ? (
          <button
            type="button"
            role="option"
            aria-selected={custom}
            className={`topic-pick__btn${custom ? " selected" : ""}`}
            onClick={() => onChange(known || !value ? "other" : value)}
          >
            {t("suggest.topics.other")}
          </button>
        ) : null}
      </div>
      {allowCustom && custom ? (
        <input
          className="topic-pick__custom"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={t("word.topicCustom")}
          autoFocus
        />
      ) : null}
    </div>
  );
}
