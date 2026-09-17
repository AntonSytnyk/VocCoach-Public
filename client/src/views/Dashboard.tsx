import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import type { Stats } from "../types";

export default function Dashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .getStats()
      .then(setStats)
      .catch((err: Error) => setError(err.message));
  }, []);

  if (error) {
    return <div className="card empty">{error}</div>;
  }

  if (!stats) {
    return <p className="muted">Loading dashboard…</p>;
  }

  return (
    <>
      <div className="eyebrow">Your learning space</div>
      <h1>Build vocabulary you can actually use.</h1>
      <p className="muted">
        Learn, retrieve, practise and turn passive words into active vocabulary.
      </p>

      <div className="grid">
        <div className="card">
          <div className="stat">{stats.total}</div>
          <div className="statlabel">Total words</div>
        </div>
        <div className="card">
          <div className="stat">{stats.due}</div>
          <div className="statlabel">Ready to practise</div>
        </div>
        <div className="card">
          <div className="stat">{stats.mastered}</div>
          <div className="statlabel">Mastered</div>
        </div>
        <div className="card">
          <div className="stat">{stats.masteryPercent}%</div>
          <div className="statlabel">Mastery</div>
        </div>
      </div>

      <div className="grid2">
        <div className="card">
          <h2>Progress</h2>
          <div className="progress">
            <div style={{ width: `${stats.masteryPercent}%` }} />
          </div>
          <p className="muted small">
            {stats.mastered} of {stats.total} words mastered.
          </p>
        </div>
        <div className="card">
          <h2>Quick practice</h2>
          <p className="muted">Review words that are due today.</p>
          <Link className="button primary" to="/practice">
            Start practice
          </Link>
        </div>
      </div>
    </>
  );
}
