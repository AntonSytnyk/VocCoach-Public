import { useT } from "../i18n";

const WEEK_KEYS = [
  "dash.weekWed",
  "dash.weekThu",
  "dash.weekFri",
  "dash.weekSat",
  "dash.weekSun",
  "dash.weekMon",
  "dash.weekTue",
];

/** Wednesday = 0 … Tuesday = 6 (как в prototype.html). */
export function weekDayIndex(date = new Date()) {
  return (date.getDay() + 4) % 7;
}

export function weekStreakOn(streak: number, practicedToday: boolean, date = new Date()) {
  const today = weekDayIndex(date);
  const on = Array(7).fill(false);
  let left = practicedToday ? streak : Math.max(0, streak - 1);
  for (let i = today; i >= 0 && left > 0; i--) {
    on[i] = true;
    left--;
  }
  return on;
}

export default function WeekStreak({
  streak,
  practicedToday,
}: {
  streak: number;
  practicedToday: boolean;
}) {
  const { t } = useT();
  const today = weekDayIndex();
  const on = weekStreakOn(streak, practicedToday);

  return (
    <div className="week" role="list">
      {WEEK_KEYS.map((key, index) => {
        const isToday = index === today;
        const lit = on[index];
        return (
          <div
            key={key}
            role="listitem"
            className={`day${lit ? " on" : ""}${isToday ? " today" : ""}`}
          >
            <i aria-hidden="true">🔥</i>
            <span>{t(key)}</span>
          </div>
        );
      })}
    </div>
  );
}
