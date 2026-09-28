import { FormEvent, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../auth";
import { GoogleButton } from "../GoogleButton";
import { useT } from "../i18n";
import { PasswordField } from "../PasswordField";
import { safeNext } from "../safeNext";

export default function Login() {
  const { user, ready, login } = useAuth();
  const { t } = useT();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(googleError(params.get("error"), t));
  const [busy, setBusy] = useState(false);

  if (!ready) {
    return <p className="muted auth-loading">{t("auth.loading")}</p>;
  }
  if (user) {
    return <Navigate to={next || "/"} replace />;
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await login(email.trim(), password);
      navigate(next || "/");
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      if (message === "use_google") {
        setError(t("auth.useGoogle"));
      } else if (message === "NETWORK" || message === "Request failed" || message.startsWith("Request failed (")) {
        setError(t("auth.serverDown"));
      } else {
        setError(message || t("auth.signIn"));
      }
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
        <div className="eyebrow">{t("auth.welcome")}</div>
        <h1>{t("auth.signIn")}</h1>
        <p className="muted">{t("auth.signInHint")}</p>
        <form onSubmit={onSubmit}>
          <label>{t("auth.email")}</label>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@email.com"
            autoComplete="email"
            required
          />
          <label>{t("auth.password")}</label>
          <PasswordField
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Your password"
            autoComplete="current-password"
            required
          />
          {error ? <p className="error">{error}</p> : null}
          <div className="form-actions">
            <button className="primary" type="submit" disabled={busy}>
              {busy ? t("auth.signingIn") : t("auth.signInBtn")}
            </button>
          </div>
        </form>
        <GoogleButton from="login" />
        <p className="muted small auth-switch">
          {t("auth.newHere")}{" "}
          <Link to={next ? `/register?next=${encodeURIComponent(next)}` : "/register"}>
            {t("auth.createAccount")}
          </Link>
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
