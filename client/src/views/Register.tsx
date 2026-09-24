import { FormEvent, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../auth";
import { GoogleButton } from "../GoogleButton";
import { useT } from "../i18n";
import { type NativeLang } from "../languages";
import { NativeLangPick } from "../NativeLangPick";
import { PasswordField } from "../PasswordField";
import { safeNext } from "../safeNext";

export default function Register() {
  const { user, ready, register } = useAuth();
  const { t, lang, setUiLang } = useT();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [nativeLang, setNativeLang] = useState(lang);
  const [error, setError] = useState(googleError(params.get("error"), t));
  const [busy, setBusy] = useState(false);

  if (!ready) {
    return <p className="muted auth-loading">{t("auth.loading")}</p>;
  }
  if (user) {
    return <Navigate to={next || "/"} replace />;
  }

  function pickNative(code: NativeLang) {
    setNativeLang(code);
    setUiLang(code);
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (password !== confirm) {
      setError(t("auth.passwordsMismatch"));
      return;
    }
    setBusy(true);
    try {
      await register(name.trim(), email.trim(), password, nativeLang);
      navigate(next || "/");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("auth.registerTitle"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <Link to="/" className="brand">
        Vocabulary <span>Coach</span>
      </Link>
      <div className="card auth-card">
        <div className="eyebrow">{t("auth.getStarted")}</div>
        <h1>{t("auth.registerTitle")}</h1>
        <p className="muted">{t("auth.registerHint")}</p>
        <form onSubmit={onSubmit}>
          <label>{t("auth.name")}</label>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="e.g. Anton"
            autoComplete="name"
            required
          />
          <label>{t("auth.email")}</label>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@email.com"
            autoComplete="email"
            required
          />
          <label>{t("auth.native")}</label>
          <NativeLangPick value={nativeLang} onChange={pickNative} />
          <p className="muted small">{t("auth.nativeHint")}</p>
          <label>{t("auth.password")}</label>
          <PasswordField
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="At least 8 characters"
            autoComplete="new-password"
            minLength={8}
            required
          />
          <label>{t("auth.confirm")}</label>
          <PasswordField
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            placeholder="Repeat password"
            autoComplete="new-password"
            minLength={8}
            required
          />
          {error ? <p className="error">{error}</p> : null}
          <div className="form-actions">
            <button className="primary" type="submit" disabled={busy}>
              {busy ? t("auth.creating") : t("auth.createBtn")}
            </button>
          </div>
        </form>
        <GoogleButton nativeLang={nativeLang} from="register" />
        <p className="muted small auth-switch">
          {t("auth.haveAccount")}{" "}
          <Link to={next ? `/login?next=${encodeURIComponent(next)}` : "/login"}>{t("auth.signIn")}</Link>
        </p>
      </div>
    </div>
  );
}

function googleError(code: string | null, t: (key: string) => string) {
  if (code === "google") return t("auth.googleError");
  if (code === "google_off") return t("auth.googleOff");
  return "";
}
