import { FormEvent, useState } from "react";
import { Avatar, readAvatarFile } from "../avatar";
import { COURSE_OPTIONS } from "../courses";
import { CourseFlag } from "../flag";
import { useT } from "../i18n";
import { NativeLangPick } from "../NativeLangPick";
import { useProfile } from "../profile";
import type { CefrLevel } from "../types";

const GOALS = [5, 10, 15, 20];

export default function Profiles() {
  const { t } = useT();
  const { profiles, current, create, update, remove } = useProfile();
  const [name, setName] = useState("");
  const [level, setLevel] = useState<CefrLevel>("B2");
  const [courseCode, setCourseCode] = useState("en");
  const [nativeLang, setNativeLang] = useState("ru");
  const [dailyGoal, setDailyGoal] = useState(10);
  const [avatar, setAvatar] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editLevel, setEditLevel] = useState<CefrLevel>("B2");
  const [editNativeLang, setEditNativeLang] = useState("ru");
  const [editCourseCode, setEditCourseCode] = useState("en");
  const [editDailyGoal, setEditDailyGoal] = useState(10);
  const [editAvatar, setEditAvatar] = useState("");
  const [error, setError] = useState("");

  async function pickFile(
    file: File | undefined,
    setter: (value: string) => void,
  ) {
    if (!file) return;
    try {
      setter(await readAvatarFile(file));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read image");
    }
  }

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      await create(name.trim(), level, avatar, courseCode, nativeLang, dailyGoal);
      setName("");
      setLevel("B2");
      setCourseCode("en");
      setNativeLang("ru");
      setDailyGoal(10);
      setAvatar("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create profile");
    }
  }

  async function onSave(id: number) {
    setError("");
    try {
      await update(id, {
        name: editName.trim(),
        level: editLevel,
        avatar: editAvatar,
        nativeLang: editNativeLang,
        dailyGoal: editDailyGoal,
        courseCode: editCourseCode,
      });
      setEditingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update profile");
    }
  }

  async function onDelete(id: number) {
    if (!window.confirm("Delete this profile and all of its words?")) return;
    setError("");
    try {
      await remove(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete profile");
    }
  }

  return (
    <>
      <div className="eyebrow">{t("profiles.eyebrow")}</div>
      <h1>{t("profiles.title")}</h1>
      <p className="muted">{t("profiles.nativeHint")}</p>

      <div className="card">
        <h2>{t("profiles.new")}</h2>
        <form onSubmit={onCreate}>
          <AvatarPicker
            name={name || "New"}
            avatar={avatar}
            onFile={(file) => pickFile(file, setAvatar)}
            onClear={() => setAvatar("")}
          />
          <div className="grid2">
            <div>
              <label>{t("profiles.name")}</label>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. Anton"
                required
              />
            </div>
            <div>
              <label>Level</label>
              <select value={level} onChange={(event) => setLevel(event.target.value as CefrLevel)}>
                <option>B1</option>
                <option>B2</option>
                <option>C1</option>
                <option>C2</option>
              </select>
            </div>
          </div>
          <label>{t("profiles.native")}</label>
          <NativeLangPick value={nativeLang} onChange={setNativeLang} />
          <p className="muted small">{t("profiles.nativeHint")}</p>
          <label>Daily goal</label>
          <select value={dailyGoal} onChange={(event) => setDailyGoal(Number(event.target.value))}>
            {GOALS.map((goal) => (
              <option key={goal} value={goal}>
                {goal} words a day
              </option>
            ))}
          </select>
          <label>Starting course</label>
          <div className="course-pick">
            {COURSE_OPTIONS.map((course) => (
              <button
                key={course.code}
                type="button"
                className={`course-pick-btn${courseCode === course.code ? " selected" : ""}`}
                onClick={() => setCourseCode(course.code)}
              >
                <CourseFlag code={course.code} size={28} />
                {course.name}
              </button>
            ))}
          </div>
          <div className="form-actions">
            <button className="primary" type="submit">
              {t("profiles.create")}
            </button>
          </div>
        </form>
      </div>

      {error ? <p className="error">{error}</p> : null}

      <div className="card table-card" style={{ marginTop: 18 }}>
        <table>
          <thead>
            <tr>
              <th>Profile</th>
              <th>Level</th>
              <th>{t("profiles.native")}</th>
              <th>Streak</th>
              <th>Course</th>
              <th>Words</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {profiles.map((profile) => (
              <tr key={profile.id}>
                <td>
                  {editingId === profile.id ? (
                    <>
                      <AvatarPicker
                        name={editName || profile.name}
                        avatar={editAvatar}
                        onFile={(file) => pickFile(file, setEditAvatar)}
                        onClear={() => setEditAvatar("")}
                      />
                      <input value={editName} onChange={(event) => setEditName(event.target.value)} />
                    </>
                  ) : (
                    <div className="profile-name">
                      <Avatar profile={profile} size={40} />
                      <span>
                        <strong>{profile.name}</strong>
                        {current?.id === profile.id ? (
                          <span className="muted small"> · {t("profiles.current")}</span>
                        ) : null}
                      </span>
                    </div>
                  )}
                </td>
                <td>
                  {editingId === profile.id ? (
                    <select
                      value={editLevel}
                      onChange={(event) => setEditLevel(event.target.value as CefrLevel)}
                    >
                      <option>B1</option>
                      <option>B2</option>
                      <option>C1</option>
                      <option>C2</option>
                    </select>
                  ) : (
                    <span className="badge">{profile.level}</span>
                  )}
                </td>
                <td>
                  {editingId === profile.id ? (
                    <>
                      <div>{profile.nativeLangName}</div>
                      <label className="small">Daily goal</label>
                      <select
                        value={editDailyGoal}
                        onChange={(event) => setEditDailyGoal(Number(event.target.value))}
                      >
                        {GOALS.map((goal) => (
                          <option key={goal} value={goal}>
                            {goal} / day
                          </option>
                        ))}
                      </select>
                    </>
                  ) : (
                    profile.nativeLangName
                  )}
                </td>
                <td>
                  {profile.streak ? `🔥 ${profile.streak}` : "—"}
                  <div className="muted small">
                    {profile.practiceToday}/{profile.dailyGoal} today
                  </div>
                </td>
                <td>
                  {editingId === profile.id ? (
                    <div className="course-pick">
                      {COURSE_OPTIONS.map((course) => (
                        <button
                          key={course.code}
                          type="button"
                          className={`course-pick-btn${editCourseCode === course.code ? " selected" : ""}`}
                          onClick={() => setEditCourseCode(course.code)}
                        >
                          <CourseFlag code={course.code} size={22} />
                          {course.name}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <span className="course-mini">
                      <CourseFlag code={profile.courseCode} size={22} />
                      {profile.courseName}
                    </span>
                  )}
                </td>
                <td>{profile.wordCount}</td>
                <td>
                  {editingId === profile.id ? (
                    <div className="form-actions">
                      <button className="primary" type="button" onClick={() => onSave(profile.id)}>
                        {t("common.save")}
                      </button>
                      <button type="button" onClick={() => setEditingId(null)}>
                        {t("common.cancel")}
                      </button>
                    </div>
                  ) : (
                    <div className="form-actions">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(profile.id);
                          setEditName(profile.name);
                          setEditLevel(profile.level);
                          setEditNativeLang(profile.nativeLang || "ru");
                          setEditCourseCode(profile.courseCode || "en");
                          setEditDailyGoal(profile.dailyGoal || 10);
                          setEditAvatar(profile.avatar);
                        }}
                      >
                        {t("common.edit")}
                      </button>
                      <button className="danger" type="button" onClick={() => onDelete(profile.id)}>
                        {t("common.delete")}
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function AvatarPicker({
  name,
  avatar,
  onFile,
  onClear,
}: {
  name: string;
  avatar: string;
  onFile: (file: File | undefined) => void;
  onClear: () => void;
}) {
  return (
    <div className="avatar-picker">
      <Avatar profile={{ name, avatar }} size={64} />
      <div>
        <label>Photo</label>
        <input
          type="file"
          accept="image/*"
          onChange={(event) => onFile(event.target.files?.[0])}
        />
        {avatar ? (
          <button type="button" onClick={onClear}>
            Remove photo
          </button>
        ) : null}
      </div>
    </div>
  );
}
