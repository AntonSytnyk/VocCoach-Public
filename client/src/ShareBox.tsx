import { useState } from "react";
import { api } from "./api";
import { useT } from "./i18n";

export function ShareBox() {
  const { t } = useT();
  const [url, setUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function ensure(rotate = false) {
    setBusy(true);
    setError("");
    setCopied(false);
    try {
      const { token } = await api.createShare(rotate);
      const next = `${window.location.origin}/share/${token}`;
      setUrl(next);
      return next;
    } catch (err) {
      setError(err instanceof Error ? err.message : t("share.error"));
      return "";
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    const next = url || (await ensure());
    if (!next) return;
    try {
      await navigator.clipboard.writeText(next);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="share-box">
      <p className="muted">{t("share.hint")}</p>
      {url ? <input readOnly value={url} onFocus={(event) => event.target.select()} /> : null}
      {error ? <p className="error">{error}</p> : null}
      <div className="form-actions">
        <button className="primary" type="button" disabled={busy} onClick={() => void copy()}>
          {busy ? t("share.creating") : copied ? t("share.copied") : t("share.copy")}
        </button>
        {url ? (
          <button type="button" disabled={busy} onClick={() => void ensure(true)}>
            {t("share.rotate")}
          </button>
        ) : null}
      </div>
    </div>
  );
}
