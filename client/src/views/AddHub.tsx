import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import AddDecksTab from "../components/add/AddDecksTab";
import AddTextTab from "../components/add/AddTextTab";
import AddWordTab from "../components/add/AddWordTab";
import { useT } from "../i18n";

type SegmentId = "word" | "text" | "decks";

function SegmentIcon({ id }: { id: SegmentId }) {
  const common = { width: 20, height: 20, viewBox: "0 0 26 26", "aria-hidden": true as const };
  switch (id) {
    case "word":
      return (
        <svg {...common}>
          <path d="M13 7v12M7 13h12" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );
    case "text":
      return (
        <svg {...common}>
          <path
            d="M6 7h14M6 12h14M6 17h9"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
    case "decks":
      return (
        <svg {...common}>
          <path
            d="M5 8h16v12H5V8zm4-3h8v3H9V5z"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}

function parseTab(raw: string | null): SegmentId {
  if (raw === "text" || raw === "decks") return raw;
  return "word";
}

export default function AddHub() {
  const { t } = useT();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<SegmentId>(() => parseTab(params.get("tab")));

  useEffect(() => {
    setTab(parseTab(params.get("tab")));
  }, [params]);

  const segments: { id: SegmentId; label: string }[] = [
    { id: "word", label: t("add.tabWord") },
    { id: "text", label: t("add.tabText") },
    { id: "decks", label: t("add.tabDecks") },
  ];

  function selectTab(id: SegmentId) {
    setTab(id);
    setParams(id === "word" ? {} : { tab: id }, { replace: true });
  }

  return (
    <div className="proto-page hub-page">
      <div className="page-h">
        <h1>{t("add.title")}</h1>
      </div>
      <div className="seg" role="tablist" aria-label={t("add.title")}>
        {segments.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className={tab === item.id ? "on" : undefined}
            onClick={() => selectTab(item.id)}
          >
            <SegmentIcon id={item.id} />
            {item.label}
          </button>
        ))}
      </div>
      {tab === "word" ? <AddWordTab /> : null}
      {tab === "text" ? <AddTextTab /> : null}
      {tab === "decks" ? <AddDecksTab /> : null}
    </div>
  );
}
