import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth";
import { useT } from "../i18n";
import type { AdminAnalytics, AdminOverview, AdminUser } from "../types";
type AdminTab = "analytics" | "team";

const LOCALE: Record<string, string> = {
  en: "en-GB",
  ru: "ru-RU",
  uk: "uk-UA",
  pl: "pl-PL",
};

function formatAccountCreated(iso: string, lang: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(LOCALE[lang] || "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function mapAdminError(message: string, t: (key: string) => string) {
  if (message.includes("own admin")) return t("admin.err.selfDemote");
  if (message.includes("At least one admin")) return t("admin.err.lastAdmin");
  if (message.includes("User not found")) return t("admin.err.notFound");
  if (message.includes("bootstrap admin")) return t("admin.err.bootstrap");
  if (message.includes("valid email")) return t("admin.err.badEmail");
  return message;
}

export default function Admin() {
  const { t, lang } = useT();
  const { user } = useAuth();
  const [data, setData] = useState<AdminOverview | null>(null);
  const [accounts, setAccounts] = useState<AdminUser[]>([]);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [roleError, setRoleError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [addEmail, setAddEmail] = useState("");
  const [addBusy, setAddBusy] = useState(false);
  const [addOk, setAddOk] = useState("");
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [analyticsDays, setAnalyticsDays] = useState(7);
  const [analyticsCampaign, setAnalyticsCampaign] = useState("");
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get("tab");
  const tab: AdminTab = tabParam === "analytics" ? "analytics" : "team";

  function selectTab(next: AdminTab) {
    const params = new URLSearchParams(searchParams);
    if (next === "team") {
      params.delete("tab");
    } else {
      params.set("tab", next);
    }
    setSearchParams(params, { replace: true });
  }

  const loadOverview = useCallback(() => {
    return api.getAdminOverview().then(setData);
  }, []);

  const loadUsers = useCallback((q: string) => {
    return api.searchAdminUsers(q).then((res) => setAccounts(res.users));
  }, []);

  const loadAnalytics = useCallback(() => {
    return api.getAdminAnalytics(analyticsDays, analyticsCampaign).then(setAnalytics);
  }, [analyticsDays, analyticsCampaign]);

  useEffect(() => {
    loadOverview().catch((err: Error) => setError(err.message));
    loadUsers("").catch((err: Error) => setError(err.message));
  }, [loadOverview, loadUsers]);

  useEffect(() => {
    loadAnalytics().catch(() => setAnalytics(null));
  }, [loadAnalytics]);

  async function onSearch(event: React.FormEvent) {
    event.preventDefault();
    setRoleError("");
    try {
      await loadUsers(search);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  async function onAddAdmin(event: React.FormEvent) {
    event.preventDefault();
    setRoleError("");
    setAddOk("");
    setAddBusy(true);
    try {
      const email = addEmail.trim();
      await api.grantAdminByEmail(email);
      setAddOk(t("admin.addAdminDone", { email }));
      setAddEmail("");
      await loadOverview();
      await loadUsers(email);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setRoleError(mapAdminError(message, t));
    } finally {
      setAddBusy(false);
    }
  }

  async function revokePending(email: string) {
    setRoleError("");
    setAddOk("");
    try {
      await api.revokeAdminGrant(email);
      await loadOverview();
      await loadUsers(search);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setRoleError(mapAdminError(message, t));
    }
  }

  async function setRole(account: AdminUser, next: "admin" | "teacher" | "user") {
    setRoleError("");
    setBusyId(account.id);
    try {
      const { user: updated } = await api.setAdminUserRole(account.id, next);
      setAccounts((list) => list.map((row) => (row.id === updated.id ? updated : row)));
      await loadOverview();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setRoleError(mapAdminError(message, t));
    } finally {
      setBusyId(null);
    }
  }

  if (user?.role !== "admin") {
    return <Navigate to="/" replace />;
  }

  if (error && !data) {
    return <div className="card empty">{error}</div>;
  }

  if (!data) {
    return <p className="muted">{t("common.loading")}</p>;
  }

  return (
    <>
      <div className="eyebrow">{t("admin.eyebrow")}</div>
      <h1>{t("admin.title")}</h1>
      <p className="muted">{t("admin.hint")}</p>

      <div className="view-toggle admin-tabs" role="tablist" aria-label={t("admin.tabsLabel")}>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "team"}
          className={tab === "team" ? "selected" : ""}
          onClick={() => selectTab("team")}
        >
          {t("admin.tabTeam")}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "analytics"}
          className={tab === "analytics" ? "selected" : ""}
          onClick={() => selectTab("analytics")}
        >
          {t("admin.tabAnalytics")}
        </button>
      </div>

      {tab === "analytics" ? (
      <div className="card admin-tab-panel">
        <h2>{t("admin.analyticsTitle")}</h2>
        <p className="muted small">{t("admin.analyticsHint")}</p>
        <form
          className="admin-analytics-toolbar"
          onSubmit={(event) => {
            event.preventDefault();
            void loadAnalytics();
          }}
        >
          <label className="admin-field">
            <span className="admin-field-label">{t("admin.analyticsDays")}</span>
            <input
              type="number"
              min={1}
              max={90}
              value={analyticsDays}
              onChange={(event) => setAnalyticsDays(Number(event.target.value) || 7)}
            />
          </label>
          <label className="admin-field admin-field-grow">
            <span className="admin-field-label">{t("admin.analyticsCampaign")}</span>
            <input
              type="search"
              value={analyticsCampaign}
              onChange={(event) => setAnalyticsCampaign(event.target.value)}
              placeholder={t("admin.analyticsCampaignPlaceholder")}
            />
          </label>
          <button type="submit" className="button primary admin-toolbar-btn">
            {t("admin.analyticsRefresh")}
          </button>
        </form>
        {analytics ? (
          <>
            <div className="admin-metrics">
              <article className="admin-metric">
                <strong>{analytics.landings}</strong>
                <span className="muted">{t("admin.analyticsLandings")}</span>
              </article>
              <article className="admin-metric">
                <strong>{analytics.signups}</strong>
                <span className="muted">{t("admin.analyticsSignups")}</span>
              </article>
              <article className="admin-metric">
                <strong>{analytics.activatedPractice}</strong>
                <span className="muted">{t("admin.analyticsActivated")}</span>
              </article>
              <article className="admin-metric">
                <strong>{analytics.activationRate}%</strong>
                <span className="muted">{t("admin.analyticsActivationRate")}</span>
              </article>
            </div>
            {analytics.campaigns.length > 0 ? (
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>{t("admin.analyticsCampaignCol")}</th>
                    <th>{t("admin.analyticsSignups")}</th>
                    <th>{t("admin.analyticsActivated")}</th>
                  </tr>
                </thead>
                <tbody>
                  {analytics.campaigns.map((row) => (
                    <tr key={row.campaign}>
                      <td>{row.campaign}</td>
                      <td>{row.signups}</td>
                      <td>{row.practiced}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : null}
            {analytics.recentSignups.length > 0 ? (
              <>
                <h3 className="admin-subtitle">{t("admin.analyticsRecent")}</h3>
                <ul className="admin-signup-list">
                  {analytics.recentSignups.map((row) => (
                    <li key={row.email}>
                      <div className="admin-user-main">
                        <strong>{row.name}</strong>
                        <span className="muted small">{row.email}</span>
                        {row.campaign ? (
                          <span className="admin-signup-tag">{row.campaign}</span>
                        ) : null}
                      </div>
                      <div className="admin-signup-meta">
                        <time className="muted small" dateTime={row.createdAt}>
                          {formatAccountCreated(row.createdAt, lang)}
                        </time>
                        <span
                          className={
                            row.practiced ? "admin-signup-status ok" : "admin-signup-status muted small"
                          }
                        >
                          {row.practiced ? t("admin.analyticsDidPractice") : t("admin.analyticsNoPractice")}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </>
        ) : (
          <p className="muted small">{t("admin.analyticsEmpty")}</p>
        )}
      </div>
      ) : (
      <>
      <div className="admin-grid admin-tab-panel">
        <article className="card admin-stat">
          <strong>{data.users}</strong>
          <span className="muted">{t("admin.users")}</span>
        </article>
        <article className="card admin-stat">
          <strong>{data.profiles}</strong>
          <span className="muted">{t("admin.profiles")}</span>
        </article>
        <article className="card admin-stat">
          <strong>{data.words}</strong>
          <span className="muted">{t("admin.words")}</span>
        </article>
      </div>

      <div className="card" style={{ marginTop: 18 }}>
        <h2>{t("admin.addAdminTitle")}</h2>
        <p className="muted small">{t("admin.addAdminHint")}</p>
        <form className="admin-search" onSubmit={onAddAdmin}>
          <input
            type="email"
            value={addEmail}
            onChange={(event) => setAddEmail(event.target.value)}
            placeholder={t("admin.addAdminEmail")}
            aria-label={t("admin.addAdminEmail")}
            required
          />
          <button type="submit" className="button primary" disabled={addBusy}>
            {addBusy ? t("common.loading") : t("admin.addAdminBtn")}
          </button>
        </form>
        {addOk ? <p className="muted small">{addOk}</p> : null}
      </div>

      <div className="card" style={{ marginTop: 18 }}>
        <h2>{t("admin.manageTitle")}</h2>
        <p className="muted small">{t("admin.manageHint")}</p>
        <form className="admin-search" onSubmit={onSearch}>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("admin.searchPlaceholder")}
            aria-label={t("admin.searchPlaceholder")}
          />
          <button type="submit" className="button primary">
            {t("admin.search")}
          </button>
        </form>
        {roleError ? <p className="error">{roleError}</p> : null}
        <ul className="admin-user-list">
          {accounts.map((account) => (
            <li key={account.id}>
              <div className="admin-user-main">
                <strong>{account.name}</strong>
                <span className="muted small">{account.email}</span>
              </div>
              <div className="admin-user-actions admin-role-buttons">
                <span
                  className={`badge ${
                    account.role === "admin"
                      ? "admin-badge"
                      : account.role === "teacher"
                        ? "teacher-badge"
                        : ""
                  }`}
                >
                  {account.role === "admin"
                    ? t("account.roleAdmin")
                    : account.role === "teacher"
                      ? t("account.roleTeacher")
                      : t("account.roleUser")}
                </span>
                {account.role === "admin" && account.email === data.you.email ? (
                  <span className="muted small">{t("admin.youAreAdmin")}</span>
                ) : account.role === "admin" ? (
                  <button
                    type="button"
                    className="button"
                    disabled={busyId === account.id}
                    onClick={() => setRole(account, "user")}
                  >
                    {t("admin.removeAdmin")}
                  </button>
                ) : account.role === "teacher" ? (
                  <>
                    <button
                      type="button"
                      className="button"
                      disabled={busyId === account.id}
                      onClick={() => setRole(account, "user")}
                    >
                      {t("admin.removeTeacher")}
                    </button>
                    <button
                      type="button"
                      className="button"
                      disabled={busyId === account.id}
                      onClick={() => setRole(account, "admin")}
                    >
                      {t("admin.makeAdmin")}
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className="button"
                      disabled={busyId === account.id}
                      onClick={() => setRole(account, "teacher")}
                    >
                      {t("admin.makeTeacher")}
                    </button>
                    <button
                      type="button"
                      className="button"
                      disabled={busyId === account.id}
                      onClick={() => setRole(account, "admin")}
                    >
                      {t("admin.makeAdmin")}
                    </button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
        {accounts.length === 0 ? <p className="muted small">{t("admin.noUsers")}</p> : null}
      </div>

      <div className="card" style={{ marginTop: 18 }}>
        <h2>{t("admin.adminsTitle")}</h2>
        <ul className="admin-list">
          {data.admins.map((admin) => (
            <li key={admin.email}>
              <strong>{admin.name}</strong>
              <span className="muted small">{admin.email}</span>
            </li>
          ))}
        </ul>
        {data.pendingAdmins.length > 0 ? (
          <>
            <h3 className="admin-subtitle">{t("admin.pendingTitle")}</h3>
            <p className="muted small">{t("admin.pendingHint")}</p>
            <ul className="admin-list admin-pending-list">
              {data.pendingAdmins.map((row) => (
                <li key={row.email}>
                  <div>
                    <strong>{row.email}</strong>
                    <span className="muted small">{t("admin.pendingBadge")}</span>
                  </div>
                  <button type="button" className="button" onClick={() => revokePending(row.email)}>
                    {t("admin.revokePending")}
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </div>
      </>
      )}

      <p className="muted small" style={{ marginTop: 16 }}>
        {t("admin.signedInAs", { email: data.you.email })}
      </p>
      <p className="muted small">
        <Link to="/settings">{t("nav.settings")}</Link>
      </p>
    </>
  );
}
