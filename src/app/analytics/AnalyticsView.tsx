"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { EmptyState } from "@/components/EmptyState";
import { SubjectBars } from "@/components/ResultBars";
import { Loading } from "@/components/ui/Loading";
import { EXAM_PLACES } from "@/lib/exams";
import { chapterLabel, count, dateLabel, marks } from "@/lib/labels";
import { answered, loadResults, percent, sum, zero, type ResultExam, type Results, type TestScore } from "@/lib/results";
import type { SavedSet } from "@/lib/saved-sets";

const EXAM_NAME = Object.fromEntries(EXAM_PLACES.map((e) => [e.key, e.label])) as Record<ResultExam, string>;
/** Fewer answers than this say little about a chapter. */
const ENOUGH = 5;
const score = (t: TestScore) => Math.round((t.marks / t.total) * 100);

export function AnalyticsView({ sets }: { sets: SavedSet[] }) {
  const [results, setResults] = useState<Results | null>(null);
  const [exam, setExam] = useState<ResultExam | null>(null);
  useEffect(() => setResults(loadResults(sets)), [sets]);
  if (!results) return <Loading label="Loading analytics" />;

  const used = EXAM_PLACES.filter((e) => results.exams[e.key] || results.tests.some((t) => t.exam === e.key));
  if (!used.length && !results.tests.length) {
    return (
      <EmptyState
        title="No answers to show yet"
        body="Check a few questions in practice, or finish a test, and your results by exam, subject and chapter appear here. Choose an exam to begin."
        exams
      />
    );
  }

  const chosen = exam && used.some((e) => e.key === exam) ? exam : used.length === 1 ? used[0]!.key : null;
  const total = chosen ? results.exams[chosen] || zero() : sum(Object.values(results.exams));
  const tests = results.tests.filter((t) => !chosen || t.exam === chosen);
  const chapters = results.chapters
    .filter((c) => (!chosen || c.exam === chosen) && answered(c) >= ENOUGH && percent(c) < 80)
    .sort((a, b) => percent(a) - percent(b) || answered(b) - answered(a))
    .slice(0, 6);
  const subjects: Record<string, ReturnType<typeof zero>> = {};
  for (const [key, rows] of Object.entries(results.subjects)) {
    if (chosen && key !== chosen) continue;
    for (const [s, c] of Object.entries(rows)) subjects[s] = sum([subjects[s] || zero(), c]);
  }

  return (
    <div className="space-y-10">
      {used.length > 1 ? (
        <div role="group" aria-label="Exam" className="flex flex-wrap gap-2">
          <button type="button" className="chip min-h-11" aria-pressed={!chosen} onClick={() => setExam(null)}>
            All exams
          </button>
          {used.map((e) => (
            <button key={e.key} type="button" data-tone={e.key} className="chip min-h-11" aria-pressed={chosen === e.key} onClick={() => setExam(e.key)}>
              {e.label}
            </button>
          ))}
        </div>
      ) : null}

      <section aria-label="Totals">
        <dl className="flex flex-wrap gap-x-12 gap-y-5">
          {[
            ["Answers", answered(total).toLocaleString("en-IN")],
            ["Correct", answered(total) ? `${percent(total)}%` : "None yet"],
            ["Tests finished", String(tests.length)],
          ].map(([name, value]) => (
            <div key={name} className="flex flex-col-reverse">
              <dt className="text-muted">{name}</dt>
              <dd className="font-display text-3xl font-extrabold">{value}</dd>
            </div>
          ))}
        </dl>
        {answered(total) ? (
          <>
            <div aria-hidden className="mt-5 flex h-4 gap-0.5 overflow-hidden rounded-[4px]">
              {[
                [total.right, "var(--palette-answered)"],
                [total.partial, "var(--warn)"],
                [total.wrong, "var(--palette-not-answered)"],
              ].map(([n, colour]) => (n ? <span key={colour} style={{ flexGrow: Number(n), background: String(colour) }} /> : null))}
            </div>
            <p className="mt-2 text-muted">
              {total.right} correct{total.partial ? `, ${total.partial} partly correct` : ""}, {total.wrong} incorrect
            </p>
          </>
        ) : null}
      </section>

      {!chosen && used.length > 1 ? (
        <section>
          <h2 className="mb-3">By exam</h2>
          <div className="scroll-x">
            <table className="w-full text-left">
              <thead className="text-sm text-muted">
                <tr className="border-b-2 border-fg">
                  {["Exam", "Answers", "Correct", "Tests", "Best"].map((h, i) => (
                    <th key={h} scope="col" className={`pb-2 font-semibold ${i ? "text-right" : ""}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {used.map((e) => {
                  const c = results.exams[e.key] || zero();
                  const own = results.tests.filter((t) => t.exam === e.key);
                  return (
                    <tr key={e.key} data-tone={e.key} className="border-b border-rule">
                      <th scope="row">
                        <button type="button" className="year min-h-12 text-lg whitespace-nowrap hover:underline sm:text-xl" onClick={() => setExam(e.key)}>
                          {e.label}
                        </button>
                      </th>
                      <td className="text-right tabular-nums">{answered(c)}</td>
                      <td className="text-right font-semibold tabular-nums">{answered(c) ? `${percent(c)}%` : "None"}</td>
                      <td className="text-right tabular-nums">{own.length}</td>
                      <td className="text-right tabular-nums">{own.length ? `${Math.max(...own.map(score))}%` : "None"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <div className="grid items-start gap-x-14 gap-y-10 lg:grid-cols-2">
        {Object.keys(subjects).length ? (
          <section>
            <h2 className="mb-4">Correct answers by subject</h2>
            <SubjectBars subjects={subjects} />
          </section>
        ) : null}
        <section>
          <h2>Chapters to practise again</h2>
          {chapters.length ? (
            <ul className="mt-3 border-t-2 border-fg">
              {chapters.map((c) => (
                <li key={`${c.exam}-${c.key}`} data-tone={c.exam} className="border-b border-rule">
                  <Link href={c.href} className="row -mx-3 rounded-none px-3">
                    <span className="min-w-0">
                      <span className="block font-semibold">{chapterLabel(c.name)}</span>
                      <span className="block text-sm font-semibold text-tone">{EXAM_NAME[c.exam]}</span>
                    </span>
                    <span className="shrink-0 text-right">
                      {percent(c)}% <span className="text-muted">({c.right} of {answered(c)})</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 max-w-[48ch] text-muted">
              Practise at least {ENOUGH} questions of a chapter. The ones where fewer than 8 in 10 answers are right are listed here,
              weakest first.
            </p>
          )}
        </section>
      </div>

      <section>
        <h2>Test scores</h2>
        {tests.length ? (
          <>
            {chosen && tests.length > 1 ? <ScoreChart tests={tests} /> : null}
            {!chosen && used.length > 1 ? (
              <p className="mt-1 text-muted">Choose one exam above to see its scores on a chart.</p>
            ) : null}
            <ul className="mt-4 border-t-2 border-fg">
              {tests
                .slice(-10)
                .reverse()
                .map((t) => (
                  <li key={`${t.id}-${t.at}`} data-tone={t.exam || undefined} className="border-b border-rule">
                    <Link href={t.href} className="row -mx-3 rounded-none px-3">
                      <span className="min-w-0">
                        <span className="block font-semibold">{t.title}</span>
                        <span className="block text-sm text-muted">{dateLabel(t.at)}</span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="font-semibold">{score(t)}%</span>{" "}
                        <span className="text-muted">
                          ({marks(t.marks)} of {t.total})
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
            </ul>
            {tests.length > 10 ? <p className="mt-2 text-muted">The last 10 of {count(tests.length, "test")}.</p> : null}
          </>
        ) : (
          <p className="mt-2 max-w-[52ch] text-muted">Finish a timed test to see its score here, and two of one exam to see how your score changes.</p>
        )}
      </section>
    </div>
  );
}

/** The scores of one exam in the order they were taken. */
function ScoreChart({ tests }: { tests: TestScore[] }) {
  const data = tests.map((t, i) => ({ n: i + 1, score: score(t), test: t }));
  const low = Math.min(0, ...data.map((d) => d.score));
  return (
    <figure className="mt-4">
      <figcaption className="text-muted">Marks as a percentage of full marks, from the first test to the last</figcaption>
      <div className="panel mt-2 h-72 rounded-xl p-4 pl-0">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="n" tickLine={false} stroke="var(--control)" tick={{ fill: "var(--muted)" }} allowDecimals={false} />
            <YAxis tickLine={false} axisLine={false} tick={{ fill: "var(--muted)" }} unit="%" domain={[low, 100]} />
            <Tooltip
              content={({ active, payload }) => {
                const t = active ? (payload?.[0]?.payload as (typeof data)[number] | undefined)?.test : undefined;
                return t ? (
                  <div className="panel max-w-64 rounded-lg p-3 text-sm" style={{ boxShadow: "var(--shadow)" }}>
                    <p className="font-semibold">{t.title}</p>
                    <p>
                      {marks(t.marks)} of {t.total} marks, {score(t)}%
                    </p>
                    <p className="text-muted">{dateLabel(t.at)}</p>
                  </div>
                ) : null;
              }}
            />
            <Line
              type="linear"
              dataKey="score"
              stroke="var(--brand)"
              strokeWidth={2}
              dot={{ r: 4, fill: "var(--brand)", stroke: "var(--bg-elevated)", strokeWidth: 2 }}
              activeDot={{ r: 6 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
