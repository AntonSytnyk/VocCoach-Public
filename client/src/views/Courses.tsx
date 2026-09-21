import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import { CourseFlag } from "../flag";
import { useT } from "../i18n";
import { useProfile } from "../profile";
import type { Course } from "../types";

export default function Courses() {
  const navigate = useNavigate();
  const { t } = useT();
  const { current, startCourse } = useProfile();
  const [courses, setCourses] = useState<Course[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .getCourses()
      .then(setCourses)
      .catch((err: Error) => setError(err.message));
  }, [current?.id, current?.courseCode]);

  async function choose(course: Course) {
    if (course.current) {
      navigate("/");
      return;
    }
    setError("");
    setBusy(course.code);
    try {
      await startCourse(course.code);
      navigate("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start course");
    } finally {
      setBusy(null);
    }
  }

  const learning = courses.filter((course) => course.enrolled);
  const available = courses.filter((course) => !course.enrolled);

  return (
    <>
      <div className="eyebrow">{t("courses.eyebrow")}</div>
      <h1>{t("courses.title")}</h1>
      <p className="muted">
        {current
          ? `Courses for ${current.name}. Switch anytime — each language keeps its own words and progress.`
          : "Pick a course to start learning."}
      </p>

      {error ? <p className="error">{error}</p> : null}

      {learning.length ? (
        <section className="course-section">
          <h2>{t("courses.yours")}</h2>
          <div className="course-grid">
            {learning.map((course) => (
              <CourseCard
                key={course.code}
                course={course}
                busy={busy === course.code}
                onChoose={() => choose(course)}
              />
            ))}
          </div>
        </section>
      ) : null}

      {available.length ? (
        <section className="course-section">
          <h2>{t("courses.more")}</h2>
          <div className="course-grid">
            {available.map((course) => (
              <CourseCard
                key={course.code}
                course={course}
                busy={busy === course.code}
                onChoose={() => choose(course)}
              />
            ))}
          </div>
        </section>
      ) : null}

      {!courses.length && !error ? <p className="muted">Loading courses…</p> : null}
    </>
  );
}

function CourseCard({
  course,
  busy,
  onChoose,
}: {
  course: Course;
  busy: boolean;
  onChoose: () => void;
}) {
  const { t } = useT();
  const label = course.current ? t("courses.continue") : course.enrolled ? t("courses.switch") : t("courses.start");
  const ring = Math.min(100, course.masteryPercent);

  return (
    <button
      type="button"
      className={`course-card${course.current ? " current" : ""}`}
      onClick={onChoose}
      disabled={busy}
    >
      <span
        className="course-flag-ring"
        style={{
          background: `conic-gradient(var(--accent) ${ring}%, var(--border) 0)`,
        }}
      >
        <span className="course-flag">
          <CourseFlag code={course.code} size={80} />
        </span>
      </span>
      <strong>{course.name}</strong>
      <span className="muted small">{course.nativeName}</span>
      <span className="course-tagline">{course.tagline}</span>
      {course.enrolled ? (
        <span className="muted small">
          {course.wordCount} words · {course.masteryPercent}% mastered
        </span>
      ) : (
        <span className="muted small">New course</span>
      )}
      {course.current ? <span className="badge">Learning now</span> : null}
      <span className={course.current ? "button primary" : "button"}>{busy ? "…" : label}</span>
    </button>
  );
}
