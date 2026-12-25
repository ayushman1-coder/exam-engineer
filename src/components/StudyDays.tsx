"use client";

import { Flame } from "lucide-react";
import { count, dateLabel } from "@/lib/labels";
import { dayKey, parseDays, streakOf, useDayLog } from "@/lib/day-log";

const WEEKS = 18;
const level = (n: number) => (n === 0 ? 0 : n < 5 ? 1 : n < 15 ? 2 : n < 40 ? 3 : 4);
const FILL = [
  "var(--palette-not-visited)",
  "color-mix(in oklab, var(--brand-fill) 38%, var(--bg-elevated))",
  "color-mix(in oklab, var(--brand-fill) 65%, var(--bg-elevated))",
  "var(--brand-fill)",
  "var(--mathematics)",
];

/** A square for each day of the last weeks, darker with more questions. */
export function StudyDays() {
  const text = useDayLog();
  if (text == null) return null;
  const log = parseDays(text);
  const streak = streakOf(log);
  const today = log[dayKey()] || 0;

  const start = new Date();
  // Weeks run from Monday; the last column is this week.
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7) - (WEEKS - 1) * 7);
  const days = Array.from({ length: WEEKS * 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    return dayKey(d);
  }).filter((d) => d <= dayKey());
  const total = days.reduce((n, d) => n + (log[d] || 0), 0);

  return (
    <section className="panel grid items-center gap-6 rounded-xl p-5 sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-10 sm:p-6">
      <div>
        <p className="flex items-center gap-2 font-display text-4xl font-extrabold">
          <Flame aria-hidden size={34} className={streak ? "text-[var(--mathematics)]" : "text-muted"} fill={streak ? "currentColor" : "none"} />
          {count(streak, "day")}
        </p>
        <p className="mt-1">{streak ? "in a row" : "Solve one question to begin a streak"}</p>
        <p className="mt-3 text-muted">{today ? `${count(today, "question")} today` : "Nothing yet today"}</p>
      </div>
      <div className="min-w-0">
        <h2 className="text-base">{count(total, "question")} in the last {WEEKS} weeks</h2>
        <div
          className="mt-3 grid max-w-xl grid-flow-col grid-rows-7 gap-1"
          style={{ gridTemplateColumns: `repeat(${WEEKS}, minmax(0, 1fr))` }}
          role="img"
          aria-label={`${total} questions on ${days.filter((d) => log[d]).length} days in the last ${WEEKS} weeks`}
        >
          {days.map((d) => (
            <span
              key={d}
              title={`${dateLabel(d)}: ${count(log[d] || 0, "question")}`}
              className="aspect-square rounded-[0.2rem]"
              style={{ background: FILL[level(log[d] || 0)] }}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

/** One line for the home page, once there is a streak. */
export function StreakLine() {
  const text = useDayLog();
  const streak = text == null ? 0 : streakOf(parseDays(text));
  if (!streak) return null;
  return (
    <p className="flex items-center gap-2 font-semibold">
      <Flame aria-hidden size={20} fill="currentColor" className="text-[var(--mathematics)]" />
      {count(streak, "day")} in a row. Keep it going.
    </p>
  );
}
