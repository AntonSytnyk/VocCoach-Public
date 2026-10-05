import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth";
import { useT } from "../i18n";
import { PasswordField } from "../PasswordField";
import { openWalkthrough } from "../walkthrough";

export default function Account() {
  const { t } = useT();
  const { user, updateAccount, deleteAccount, logout } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [confirmEmail, setConfirmEmail] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (!user) return null;
  const passwordLogin = user.hasPassword !== false;

  async function onSave(event: FormEvent) {
    event.preventDefault();
    setError("");
    setSaved("");
    if (newPassword && newPassword !== confirm) {
      setError(t("auth.passwordsMismatch"));
      return;
    }
    setBusy(true);
    try {
      await updateAccount({
        name: name.trim(),
        email: passwordLogin ? email.trim() : undefined,
        currentPassword: currentPassword || undefined,
        newPassword: newPassword || undefined,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirm("");
      setSaved(t("account.saved"));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("account.saveError"));
    } finally {
      setBusy(false);
    }
  }

  async function onDelete() {
    if (!window.confirm(t("account.confirmDelete"))) return;
    setError("");
    setDeleting(true);
    try {
      await deleteAccount({
        currentPassword: passwordLogin ? currentPassword : undefined,
        confirmEmail: passwordLogin ? undefined : confirmEmail.trim(),
      });
      navigate("/login", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : t("account.deleteError"));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <div className="eyebrow">{t("account.eyebrow")}</div>
      <h1>{t("account.title")}</h1>
      <p className="muted">
        {t("account.role")}:{" "}
        {user.isAdmin ? <span className="badge admin-badge">{t("account.roleAdmin")}</span> : null}
        {user.isTeacher ? <span className="badge teacher-badge">{t("account.roleTeacher")}</span> : null}
        {!user.isAdmin && !user.isTeacher ? <span className="badge">{t("account.roleUser")}</span> : null}
      </p>
      <p className="muted">{t("account.hint")}</p>
      <p className="muted small">
        {t("account.profilesLink")} <Link to="/profiles">{t("nav.profiles")}</Link>
      </p>

      <div className="account-mobile-links">
        <Link className="button" to="/profiles">{t("nav.profiles")}</Link>
        {user.isAdmin ? (
          <Link className="button" to="/admin">{t("nav.admin")}</Link>
        ) : null}
        {user.isTeacher ? (
          <Link className="button" to="/teacher">{t("nav.teacher")}</Link>
        ) : null}
        <button type="button" onClick={() => void logout()}>
          {t("nav.logout")}
        </button>
      </div>

      <div className="card">
        <form onSubmit={(event) => void onSave(event)}>
          <label>{t("account.name")}</label>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="name"
            required
          />
          <label>{t("account.email")}</label>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            disabled={!passwordLogin}
            required
          />
          {passwordLogin ? null : <p className="muted small">{t("account.emailLocked")}</p>}
          {passwordLogin ? (
            <>
              <label>{t("account.current")}</label>
              <PasswordField
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                autoComplete="current-password"
                placeholder={t("account.currentHint")}
              />
              <label>{t("account.new")}</label>
              <PasswordField
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                autoComplete="new-password"
                placeholder={t("account.passwordHint")}
              />
              <label>{t("account.confirm")}</label>
              <PasswordField
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
                autoComplete="new-password"
              />
            </>
          ) : (
            <p className="muted">{t("account.googleHint")}</p>
          )}
          {error ? <p className="error">{error}</p> : null}
          {saved ? <p className="feedback ok">{saved}</p> : null}
          <div className="form-actions">
            <button className="primary" type="submit" disabled={busy || deleting}>
              {busy ? t("account.saving") : t("account.save")}
            </button>
          </div>
        </form>
      </div>

      <div className="card" style={{ marginTop: 18 }}>
        <h2>{t("walkthrough.replayTitle")}</h2>
        <p className="muted">{t("walkthrough.replayHint")}</p>
        <div className="form-actions">
          <button
            type="button"
            className="button"
            onClick={() => openWalkthrough()}
          >
            {t("walkthrough.replay")}
          </button>
        </div>
      </div>

      <div className="card" style={{ marginTop: 18 }}>
        <h2>{t("account.danger")}</h2>
        <p className="muted">{t("account.dangerHint")}</p>
        {passwordLogin ? (
          <p className="muted small">{t("account.deleteNeedPassword")}</p>
        ) : (
          <>
            <label>{t("account.confirmEmail")}</label>
            <input
              type="email"
              value={confirmEmail}
              onChange={(event) => setConfirmEmail(event.target.value)}
              autoComplete="off"
            />
          </>
        )}
        <div className="form-actions">
          <button type="button" disabled={busy || deleting} onClick={() => void onDelete()}>
            {deleting ? t("account.deleting") : t("account.delete")}
          </button>
        </div>
      </div>
    </>
  );
}
