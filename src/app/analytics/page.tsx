"use client";

import { useEffect, useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { SubjectBars } from "@/components/DashboardView";
import { EmptyState } from "@/components/EmptyState";
import { Loading } from "@/components/ui/Loading";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTabs } from "@/components/ui/SectionTabs";
import { deviceStats, type DeviceStats } from "@/lib/attempt-state";
import { dateLabel, marks } from "@/lib/labels";
import { useAttempts } from "@/lib/use-attempts";

export default function AnalyticsPage() {
  const attempts = useAttempts();
  const [stats, setStats] = useState<DeviceStats | null>(null);
  useEffect(() => setStats(deviceStats()), []);

  const tests = (attempts || [])
    .filter((a) => a.mode === "test" && a.status !== "in_progress" && a.total_marks)
    .reverse()
    .map((a, i) => ({
      n: i + 1,
      title: a.title,
      date: dateLabel(a.submitted_at || a.started_at),
      score: Math.round((Number(a.marks_obtained || 0) / Number(a.total_marks)) * 100),
      marks: `${marks(a.marks_obtained)} of ${a.total_marks}`,
    }));

  return (
    <div className="space-y-6">
      <PageHeader title="Analytics">How your JEE Main answers are going, from the sets saved in this browser.</PageHeader>
      <SectionTabs set="progress" active="/analytics" />
      {!attempts || !stats ? (
        <Loading label="Loading analytics" />
      ) : !stats.solved ? (
        <EmptyState
          title="No answers to show yet"
          body="Check a few questions in practice, or finish a test, and your results by subject will appear here."
          action={{ href: "/chapters", label: "Practise a chapter" }}
        />
      ) : (
        <div className="grid items-start gap-10 lg:grid-cols-2">
          <section>
            <h2>All answers</h2>
            <p className="mt-2 text-lg">
              {Math.round((stats.correct / stats.solved) * 100)}% correct: {stats.correct} right and {stats.incorrect} wrong
            </p>
            <div
              className="mt-3 flex h-6 gap-0.5 overflow-hidden rounded-md"
              role="img"
              aria-label={`${stats.correct} correct, ${stats.incorrect} incorrect`}
            >
              <div style={{ flexGrow: stats.correct, background: "var(--palette-answered)" }} />
              <div style={{ flexGrow: stats.incorrect, background: "var(--palette-not-answered)" }} />
            </div>
          </section>
          {stats.subjects.length ? (
            <section>
              <h2 className="mb-4">Correct answers by subject</h2>
              <SubjectBars subjects={stats.subjects} />
            </section>
          ) : null}
          <section className="lg:col-span-2">
            <h2>Test scores, as a percentage of full marks</h2>
            {tests.length > 1 ? (
              <div className="panel mt-4 h-72 rounded-xl p-4 pl-0">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={tests} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
                    <CartesianGrid vertical={false} stroke="var(--border)" />
                    <XAxis dataKey="n" tickLine={false} stroke="var(--control)" tick={{ fill: "var(--muted)" }} />
                    <YAxis tickLine={false} axisLine={false} tick={{ fill: "var(--muted)" }} unit="%" />
                    <Tooltip
                      content={({ active, payload }) => {
                        const t = active ? (payload?.[0]?.payload as (typeof tests)[number] | undefined) : undefined;
                        return t ? (
                          <div className="panel max-w-64 rounded-lg p-3 text-sm" style={{ boxShadow: "var(--shadow)" }}>
                            <p className="font-semibold">{t.title}</p>
                            <p>
                              {t.marks} marks, {t.score}%
                            </p>
                            <p className="text-muted">{t.date}</p>
                          </div>
                        ) : null;
                      }}
                    />
                    <Line
                      type="linear"
                      dataKey="score"
                      stroke="var(--brand)"
                      strokeWidth={2}
                      dot={{ r: 4, fill: "var(--brand)", strokeWidth: 0 }}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="mt-2">
                {tests.length ? `Your first test: ${tests[0]!.marks} marks. ` : ""}Finish two timed tests to see how your
                score changes.
              </p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
