"use client";

import clsx from "clsx";
import { ArrowRight } from "lucide-react";
import { useMemo, useState } from "react";
import { PALETTE_COLORS } from "@/components/QuestionPalette";
import { ScoreBoard, type ScoreRow } from "@/components/ScoreBoard";
import type { AdvancedOutcome } from "@/lib/advanced-types";
import { spentText } from "@/lib/duration";
import { subjectLabel } from "@/lib/labels";
import { sumTimes, type Times } from "@/lib/question-times";
import type { QuestionStats } from "@/lib/use-question-stats";

export type ResultItem = { id: string; number: number; subject: string; outcome: AdvancedOutcome };

const OUTCOMES: Record<AdvancedOutcome, { label: string; group: string; colour: string }> = {
  correct: { label: "Correct", group: "Correct answers", colour: PALETTE_COLORS.answered! },
  partial: { label: "Partly correct", group: "Partly correct answers", colour: "var(--warn)" },
  incorrect: { label: "Incorrect", group: "Incorrect answers", colour: PALETTE_COLORS.not_answered! },
  unattempted: { label: "Not attempted", group: "Questions left blank", colour: PALETTE_COLORS.not_visited! },
  cancelled: { label: "Cancelled", group: "Cancelled questions", colour: PALETTE_COLORS.answered_marked_for_review! },
};
const ORDER = Object.keys(OUTCOMES) as AdvancedOutcome[];

type Show = "all" | AdvancedOutcome;
type Order = "paper" | "time";

/** The result of a finished set: score, time by subject and by outcome, and every question with its time. */
export function ResultSummary({
  rows,
  items,
  times,
  stats,
  practice,
  actions,
  onOpen,
}: {
  rows: ScoreRow[];
  items: ResultItem[];
  times: Times;
  /** What other visitors did, when it is known. */
  stats: Record<string, QuestionStats> | null;
  practice?: boolean;
  actions?: React.ReactNode;
  /** Opens the analysis of one question: its place in `items`. */
  onOpen: (index: number) => void;
}) {
  const [show, setShow] = useState<Show>("all");
  const [order, setOrder] = useState<Order>("paper");
  const total = sumTimes(times);
  const withOthers = Boolean(stats && items.some((x) => stats[x.id]));
  const scored = useMemo(
    () =>
      rows.map((r) => ({
        ...r,
        seconds: total ? items.reduce((n, x) => n + (x.subject === r.subject ? times[x.id] || 0 : 0), 0) : undefined,
      })),
    [rows, items, times, total],
  );
  const groups = ORDER.map((key) => {
    const list = items.filter((x) => x.outcome === key);
    return { key, n: list.length, seconds: list.reduce((n, x) => n + (times[x.id] || 0), 0) };
  }).filter((g) => g.n);
  const listed = items
    .map((x, index) => ({ ...x, index }))
    .filter((x) => show === "all" || x.outcome === show)
    .sort((a, b) => (order === "time" ? (times[b.id] || 0) - (times[a.id] || 0) : 0) || a.index - b.index);

  return (
    <div className="space-y-6">
      <ScoreBoard rows={scored} practice={practice} actions={actions} />

      {total ? (
        <section className="panel rounded-xl px-5 py-5 sm:px-8 sm:py-6">
          <h2>Where your time went</h2>
          <ul className="mt-4 space-y-4">
            {groups.map((g) => (
              <li key={g.key}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                  <span>
                    <span className="font-semibold">{OUTCOMES[g.key].group}</span> <span className="text-muted">({g.n})</span>
                  </span>
                  <span className="font-semibold tabular-nums">{spentText(g.seconds)}</span>
                </div>
                <div aria-hidden className="mt-1.5 h-3 overflow-hidden rounded-full bg-rule">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${(g.seconds / total) * 100}%`,
                      background: g.key === "unattempted" ? "var(--control)" : OUTCOMES[g.key].colour,
                    }}
                  />
                </div>
                {g.key === "unattempted" ? null : (
                  <p className="mt-1 text-sm text-muted">{spentText(g.seconds / g.n)} for each question</p>
                )}
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <p className="panel rounded-xl px-5 py-4 sm:px-8">
          The time on each question was not measured in this {practice ? "practice" : "test"}. It is measured in every set you start from
          now on.
        </p>
      )}

      <section className="panel overflow-hidden rounded-xl">
        <div className="px-5 pt-5 sm:px-8 sm:pt-6">
          <h2>Every question</h2>
          <p className="mt-1 text-muted">Open a question to see its answer, solution and time.</p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {(["all", ...groups.map((g) => g.key)] as Show[]).map((key) => (
              <button key={key} type="button" className="chip" aria-pressed={show === key} onClick={() => setShow(key)}>
                {key === "all" ? "All" : OUTCOMES[key].label}{" "}
                <span className="opacity-90">{key === "all" ? items.length : groups.find((g) => g.key === key)!.n}</span>
              </button>
            ))}
            {total ? (
              <select
                aria-label="Order of the questions"
                className="field w-auto sm:ml-auto"
                value={order}
                onChange={(e) => setOrder(e.target.value as Order)}
              >
                <option value="paper">In the order of the paper</option>
                <option value="time">Most time first</option>
              </select>
            ) : null}
          </div>
        </div>
        <table className="mt-4 w-full text-left">
          <thead className="text-sm text-muted">
            <tr className="border-b border-rule">
              <th scope="col" className="py-2 pr-2 pl-5 font-semibold sm:pl-8">
                No.
              </th>
              <th scope="col" className="px-2 py-2 font-semibold">
                Result
              </th>
              <th scope="col" className="px-2 py-2 text-right font-semibold max-sm:pr-5">
                Your time
              </th>
              {withOthers ? (
                <>
                  <th scope="col" className="px-2 py-2 text-right font-semibold max-sm:hidden">
                    Average time
                  </th>
                  <th scope="col" className="px-2 py-2 text-right font-semibold max-sm:hidden">
                    Others correct
                  </th>
                </>
              ) : null}
              <th scope="col" className="w-14 py-2 pr-5 max-sm:hidden sm:pr-8">
                <span className="sr-only">Open</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-rule">
            {listed.map((x) => {
              const other = stats?.[x.id];
              return (
                <tr key={x.id} data-tone={x.subject} className="relative hover:bg-brand-tint focus-within:bg-brand-tint">
                  <td className="py-3 pr-2 pl-5 align-top sm:pl-8">
                    <button
                      type="button"
                      onClick={() => onOpen(x.index)}
                      aria-label={`Open question ${x.number}, ${subjectLabel(x.subject)}`}
                      className="font-display text-lg leading-6 font-extrabold tabular-nums after:absolute after:inset-0"
                    >
                      {x.number}
                    </button>
                  </td>
                  <td className="px-2 py-3 align-top leading-6">
                    <span className="flex items-center gap-2 font-semibold">
                      <span aria-hidden className="size-3 shrink-0 rounded-full" style={{ background: OUTCOMES[x.outcome].colour }} />
                      {OUTCOMES[x.outcome].label}
                    </span>
                    <span className="text-sm text-tone">{subjectLabel(x.subject)}</span>
                  </td>
                  <td className="px-2 py-3 text-right align-top leading-6 tabular-nums max-sm:pr-5">
                    {times[x.id] ? spentText(times[x.id]!) : <span className="text-muted">{total ? "Not opened" : "Not measured"}</span>}
                  </td>
                  {withOthers ? (
                    <>
                      <td className="px-2 py-3 text-right align-top leading-6 tabular-nums max-sm:hidden">
                        {other?.seconds ? spentText(other.seconds) : <span className="text-muted">Not known yet</span>}
                      </td>
                      <td className="px-2 py-3 text-right align-top leading-6 tabular-nums max-sm:hidden">
                        {other ? `${other.right}%` : <span className="text-muted">Not known yet</span>}
                      </td>
                    </>
                  ) : null}
                  <td className={clsx("py-3 pr-5 align-top max-sm:hidden sm:pr-8")}>
                    <ArrowRight aria-hidden size={18} className="ml-auto text-muted" />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}

/** The time of one question, beside the subject's average in this set and what others needed. */
export function QuestionTime({
  seconds,
  typical,
  stats,
}: {
  seconds?: number;
  /** Your average for an answered question of the same subject. */
  typical?: number;
  stats?: QuestionStats;
}) {
  const facts: Array<[string, string]> = [];
  if (seconds) facts.push(["Your time", spentText(seconds)]);
  if (typical) facts.push(["Your average in this subject", spentText(typical)]);
  if (stats?.seconds) facts.push(["Average time of others", spentText(stats.seconds)]);
  if (stats) facts.push(["Others who got it right", `${stats.right}%`], ["Others who left it blank", `${stats.skipped}%`]);
  if (!facts.length) return null;
  return (
    <section aria-label="Time and difficulty" className="panel rounded-xl px-5 py-4 sm:px-6">
      <dl className="flex flex-wrap gap-x-10 gap-y-3 max-sm:grid max-sm:grid-cols-2 max-sm:gap-x-4">
        {facts.map(([name, value]) => (
          <div key={name} className="flex flex-col-reverse">
            <dt className="text-sm text-muted">{name}</dt>
            <dd className="font-display text-xl font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {stats ? <p className="mt-2 text-sm text-muted">From {stats.answers.toLocaleString("en-IN")} answers on this site.</p> : null}
    </section>
  );
}

/** Average seconds of the answered questions of a subject, or nothing when fewer than three were timed. */
export function typicalSeconds(items: ResultItem[], times: Times, subject: string) {
  const list = items.flatMap((x) =>
    x.subject === subject && x.outcome !== "unattempted" && x.outcome !== "cancelled" && times[x.id] ? [times[x.id]!] : [],
  );
  return list.length >= 3 ? list.reduce((n, s) => n + s, 0) / list.length : undefined;
}
