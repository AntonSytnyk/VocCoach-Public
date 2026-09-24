import { FormEvent, useState } from "react";
import { Avatar, readAvatarFile } from "../avatar";
import { COURSE_OPTIONS } from "../courses";
import { CourseFlag } from "../flag";
import { useT } from "../i18n";
import { detectBrowserLang, parseNativeLang, type NativeLang } from "../languages";
import { NativeLangPick } from "../NativeLangPick";
import { useProfile } from "../profile";
import { ShareBox } from "../ShareBox";
import { CEFR_LEVELS, type CefrLevel, type Profile } from "../types";

const GOALS = [5, 10, 15, 20];

export default function Profiles() {
  const { t } = useT();
  const { profiles, current, create, update, remove } = useProfile();
  const [name, setName] = useState("");
  const [level, setLevel] = useState<CefrLevel>("B2");
  const [courseCode, setCourseCode] = useState("en");
  const [nativeLang, setNativeLang] = useState<NativeLang>(detectBrowserLang);
  const [dailyGoal, setDailyGoal] = useState(10);
  const [avatar, setAvatar] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editLevel, setEditLevel] = useState<CefrLevel>("B2");
  const [editNativeLang, setEditNativeLang] = useState<NativeLang>("ru");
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

  function startEdit(profile: Profile) {
    setEditingId(profile.id);
    setEditName(profile.name);
    setEditLevel(profile.level);
    setEditNativeLang(parseNativeLang(profile.nativeLang, "ru"));
    setEditCourseCode(profile.courseCode || "en");
    setEditDailyGoal(profile.dailyGoal || 10);
    setEditAvatar(profile.avatar);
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
              <label>{t("profiles.level")}</label>
              <select value={level} onChange={(event) => setLevel(event.target.value as CefrLevel)}>
                {CEFR_LEVELS.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </div>
          </div>
          <label>{t("profiles.native")}</label>
          <NativeLangPick value={nativeLang} onChange={setNativeLang} />
          <p className="muted small">{t("profiles.nativeHint")}</p>
          <label>{t("profiles.goal")}</label>
          <select value={dailyGoal} onChange={(event) => setDailyGoal(Number(event.target.value))}>
            {GOALS.map((goal) => (
              <option key={goal} value={goal}>
                {t("profiles.goalN", { n: goal })}
              </option>
            ))}
          </select>
          <label>{t("profiles.course")}</label>
          <CoursePick value={courseCode} onChange={setCourseCode} />
          <div className="form-actions">
            <button className="primary" type="submit">
              {t("profiles.create")}
            </button>
          </div>
        </form>
      </div>

      {error ? <p className="error">{error}</p> : null}

      <div className="profile-list">
        {profiles.map((profile) => {
          const editing = editingId === profile.id;
          return (
            <article key={profile.id} className={`card profile-card${current?.id === profile.id ? " is-current" : ""}`}>
              {editing ? (
                <>
                  <AvatarPicker
                    name={editName || profile.name}
                    avatar={editAvatar}
                    onFile={(file) => pickFile(file, setEditAvatar)}
                    onClear={() => setEditAvatar("")}
                  />
                  <div className="grid2">
                    <div>
                      <label>{t("profiles.name")}</label>
                      <input value={editName} onChange={(event) => setEditName(event.target.value)} />
                    </div>
                    <div>
                      <label>{t("profiles.level")}</label>
                      <select
                        value={editLevel}
                        onChange={(event) => setEditLevel(event.target.value as CefrLevel)}
                      >
                        {CEFR_LEVELS.map((item) => (
                          <option key={item}>{item}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <label>{t("profiles.native")}</label>
                  <NativeLangPick value={editNativeLang} onChange={setEditNativeLang} />
                  <p className="muted small">{t("profiles.nativeHint")}</p>
                  <label>{t("profiles.goal")}</label>
                  <select
                    value={editDailyGoal}
                    onChange={(event) => setEditDailyGoal(Number(event.target.value))}
                  >
                    {GOALS.map((goal) => (
                      <option key={goal} value={goal}>
                        {t("profiles.goalN", { n: goal })}
                      </option>
                    ))}
                  </select>
                  <label>{t("profiles.course")}</label>
                  <CoursePick value={editCourseCode} onChange={setEditCourseCode} />
                  <div className="form-actions">
                    <button className="primary" type="button" onClick={() => void onSave(profile.id)}>
                      {t("common.save")}
                    </button>
                    <button type="button" onClick={() => setEditingId(null)}>
                      {t("common.cancel")}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="profile-card-head">
                    <div className="profile-name">
                      <Avatar profile={profile} size={88} />
                      <span>
                        <strong>{profile.name}</strong>
                        {current?.id === profile.id ? (
                          <span className="muted small"> · {t("profiles.current")}</span>
                        ) : null}
                      </span>
                    </div>
                    <span className="badge">{profile.level}</span>
                  </div>
                  <div className="profile-meta">
                    <span>{profile.nativeLangName}</span>
                    <span>{profile.streak ? `🔥 ${profile.streak}` : "—"}</span>
                    <span>
                      {profile.practiceToday}/{profile.dailyGoal}
                    </span>
                    <span className="course-mini">
                      <CourseFlag code={profile.courseCode} size={20} />
                      {profile.courseName}
                    </span>
                    <span>
                      {profile.wordCount} {t("profiles.words")}
                    </span>
                  </div>
                  {current?.id === profile.id ? (
                    <>
                      <h3>{t("share.boxTitle")}</h3>
                      <ShareBox />
                    </>
                  ) : null}
                  <div className="form-actions">
                    <button type="button" onClick={() => startEdit(profile)}>
                      {t("common.edit")}
                    </button>
                    <button className="danger" type="button" onClick={() => void onDelete(profile.id)}>
                      {t("common.delete")}
                    </button>
                  </div>
                </>
              )}
            </article>
          );
        })}
      </div>
    </>
  );
}

function CoursePick({ value, onChange }: { value: string; onChange: (code: string) => void }) {
  return (
    <div className="course-pick">
      {COURSE_OPTIONS.map((course) => (
        <button
          key={course.code}
          type="button"
          className={`course-pick-btn${value === course.code ? " selected" : ""}`}
          onClick={() => onChange(course.code)}
        >
          <CourseFlag code={course.code} size={22} />
          {course.name}
        </button>
      ))}
    </div>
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
  const { t } = useT();
  return (
    <div className="avatar-picker">
      <Avatar profile={{ name, avatar }} size={120} />
      <div>
        <label className="file-btn">
          {t("profiles.photo")}
          <input type="file" accept="image/*" onChange={(event) => onFile(event.target.files?.[0])} />
        </label>
        {avatar ? (
          <button type="button" onClick={onClear}>
            {t("common.delete")}
          </button>
        ) : null}
        <p className="muted small">{t("profiles.tapPhoto")}</p>
      </div>
    </div>
  );
}
