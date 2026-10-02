import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../api";
import { useT } from "../i18n";
import type { AdminTeacher, AdminTeacherRoster } from "../types";

type LinkableStudent = { id: number; email: string; name: string };

export default function AdminTeachers() {
  const { t } = useT();
  const [teachers, setTeachers] = useState<AdminTeacher[]>([]);
  const [teacherId, setTeacherId] = useState<number | null>(null);
  const [roster, setRoster] = useState<AdminTeacherRoster | null>(null);
  const [allCandidates, setAllCandidates] = useState<LinkableStudent[]>([]);
  const [pickSearch, setPickSearch] = useState("");
  const [studentId, setStudentId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [addOk, setAddOk] = useState("");
  const [busy, setBusy] = useState(false);
  const [candidatesBusy, setCandidatesBusy] = useState(false);

  const loadTeachers = useCallback(() => api.getAdminTeachers().then((r) => setTeachers(r.teachers)), []);

  const loadRoster = useCallback((id: number) => api.getAdminTeacherStudents(id).then(setRoster), []);

  const loadCandidates = useCallback((id: number) => {
    setCandidatesBusy(true);
    return api
      .getAdminTeacherLinkableStudents(id, "")
      .then((r) => setAllCandidates(r.students))
      .finally(() => setCandidatesBusy(false));
  }, []);

  const candidates = useMemo(() => {
    const q = pickSearch.trim().toLowerCase();
    if (!q) return allCandidates;
    return allCandidates.filter(
      (student) =>
        student.name.toLowerCase().includes(q) || student.email.toLowerCase().includes(q),
    );
  }, [allCandidates, pickSearch]);

  useEffect(() => {
    loadTeachers().catch((err: Error) => setError(err.message));
  }, [loadTeachers]);

  useEffect(() => {
    if (!teacherId) {
      setRoster(null);
      setAllCandidates([]);
      setStudentId(null);
      setPickSearch("");
      return;
    }
    setStudentId(null);
    setPickSearch("");
    loadRoster(teacherId).catch((err: Error) => setError(err.message));
    loadCandidates(teacherId).catch((err: Error) => setError(err.message));
  }, [teacherId, loadRoster, loadCandidates]);

  useEffect(() => {
    if (studentId && !candidates.some((row) => row.id === studentId)) {
      setStudentId(null);
    }
  }, [candidates, studentId]);

  async function onAdd(event: React.FormEvent) {
    event.preventDefault();
    if (!teacherId || !studentId) return;
    setError("");
    setAddOk("");
    setBusy(true);
    try {
      const result = await api.addAdminTeacherStudent(teacherId, { studentId });
      setAddOk(t("admin.teachers.addLinked", { email: result.email }));
      setStudentId(null);
      await Promise.all([loadRoster(teacherId), loadCandidates(teacherId)]);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function removeStudent(id: number) {
    if (!teacherId) return;
    setError("");
    try {
      await api.removeAdminTeacherStudent(teacherId, id);
      await Promise.all([loadRoster(teacherId), loadCandidates(teacherId)]);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  async function revokeInvite(inviteEmail: string) {
    if (!teacherId) return;
    setError("");
    try {
      await api.revokeAdminTeacherInvite(teacherId, inviteEmail);
      await loadRoster(teacherId);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  const selected = teachers.find((row) => row.id === teacherId) ?? null;

  return (
    <div className="admin-tab-panel">
      <p className="muted small">{t("admin.teachers.hint")}</p>
      {error ? <p className="error">{error}</p> : null}

      <div className="card">
        <h2>{t("admin.teachers.pickTitle")}</h2>
        {teachers.length === 0 ? (
          <p className="muted small">{t("admin.teachers.noTeachers")}</p>
        ) : (
          <label className="admin-field">
            <span className="admin-field-label">{t("admin.teachers.pickLabel")}</span>
            <select
              value={teacherId ?? ""}
              onChange={(event) => setTeacherId(event.target.value ? Number(event.target.value) : null)}
            >
              <option value="">{t("admin.teachers.pickPlaceholder")}</option>
              {teachers.map((teacher) => (
                <option key={teacher.id} value={teacher.id}>
                  {teacher.name} ({teacher.email})
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {selected && roster ? (
        <>
          <div className="card" style={{ marginTop: 18 }}>
            <h2>{t("admin.teachers.rosterTitle", { name: selected.name })}</h2>
            <p className="muted small">{t("admin.teachers.pickStudentHint")}</p>
            <label className="admin-field" style={{ marginTop: 12 }}>
              <span className="admin-field-label">{t("admin.teachers.filterStudents")}</span>
              <input
                type="search"
                value={pickSearch}
                onChange={(event) => setPickSearch(event.target.value)}
                placeholder={t("admin.teachers.filterStudentsPlaceholder")}
                aria-label={t("admin.teachers.filterStudents")}
                autoComplete="off"
              />
            </label>
            <form className="admin-search" autoComplete="off" onSubmit={(event) => void onAdd(event)}>
              <select
                value={studentId ?? ""}
                onChange={(event) =>
                  setStudentId(event.target.value ? Number(event.target.value) : null)
                }
                required
                aria-label={t("admin.teachers.pickStudent")}
                disabled={candidatesBusy}
              >
                <option value="">
                  {candidatesBusy
                    ? t("common.loading")
                    : t("admin.teachers.pickStudentPlaceholder")}
                </option>
                {candidates.map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.name} — {student.email}
                  </option>
                ))}
              </select>
              <button type="submit" className="button primary" disabled={busy || !studentId || candidatesBusy}>
                {busy ? t("common.loading") : t("admin.teachers.addBtn")}
              </button>
            </form>
            {!candidatesBusy && candidates.length === 0 ? (
              <p className="muted small">{t("admin.teachers.noCandidates")}</p>
            ) : null}
            {addOk ? <p className="muted small">{addOk}</p> : null}
          </div>

          {roster.pendingStudents.length > 0 ? (
            <div className="card" style={{ marginTop: 18 }}>
              <h3 className="admin-subtitle">{t("admin.teachers.pendingTitle")}</h3>
              <ul className="admin-list admin-pending-list">
                {roster.pendingStudents.map((row) => (
                  <li key={row.email}>
                    <div>
                      <strong>{row.email}</strong>
                      <span className="muted small">{t("admin.teachers.pendingBadge")}</span>
                    </div>
                    <button type="button" className="button" onClick={() => void revokeInvite(row.email)}>
                      {t("admin.teachers.revokeInvite")}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="card" style={{ marginTop: 18 }}>
            <h3 className="admin-subtitle">{t("admin.teachers.listTitle")}</h3>
            {roster.students.length === 0 ? (
              <p className="muted small">{t("admin.teachers.empty")}</p>
            ) : (
              <ul className="admin-list">
                {roster.students.map((student) => (
                  <li key={student.id}>
                    <div>
                      <strong>{student.name}</strong>
                      <span className="muted small">{student.email}</span>
                    </div>
                    <button type="button" className="button" onClick={() => void removeStudent(student.id)}>
                      {t("admin.teachers.remove")}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
