"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EmptyState } from "@/components/EmptyState";
import { StatCard } from "@/components/StatCard";
import { formatPct } from "@/lib/client-api";

const COLORS = ["#1f7a4d", "#c0392b", "#b7791f"];

export default function AnalyticsPage() {
  const [overview, setOverview] = useState<any>(null);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [activity, setActivity] = useState<any[]>([]);
  const [tests, setTests] = useState<any[]>([]);
  const [range, setRange] = useState("30");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      fetch("/api/analytics/overview", { credentials: "include" }).then((r) => r.json()),
      fetch("/api/analytics/subjects", { credentials: "include" }).then((r) => r.json()),
      fetch(`/api/analytics/activity?range=${range}`, { credentials: "include" }).then((r) =>
        r.json(),
      ),
      fetch("/api/analytics/tests", { credentials: "include" }).then((r) => r.json()),
    ])
      .then(([o, s, a, t]) => {
        setOverview(o);
        setSubjects(s.subjects || []);
        setActivity(a.activity || []);
        setTests((t.tests || []).filter((x: any) => x.status === "submitted"));
      })
      .finally(() => setLoading(false));
  }, [range]);

  const donut = [
    { name: "Correct", value: overview?.totalCorrect || 0 },
    { name: "Incorrect", value: overview?.totalIncorrect || 0 },
    { name: "Unattempted", value: overview?.totalUnattemptedInCompletedTests || 0 },
  ];
  const hasData = (overview?.totalQuestionsSolved || 0) > 0;

  if (loading && !overview) return <p className="text-muted">Loading analytics…</p>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-[family-name:var(--font-source-serif)] text-3xl font-semibold">
            Performance Analytics
          </h1>
          <p className="mt-1 text-muted">Charts use your real guest attempt data only.</p>
        </div>
        <select
          value={range}
          onChange={(e) => setRange(e.target.value)}
          className="rounded-md border border-border bg-elevated px-3 py-2 text-sm"
        >
          <option value="today">Today</option>
          <option value="7">Last 7 days</option>
          <option value="30">Last 30 days</option>
          <option value="90">Last 90 days</option>
          <option value="all">All time</option>
        </select>
      </div>

      {!hasData ? (
        <EmptyState title="No analytics yet" body="Complete practice or tests to unlock charts." />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Solved" value={String(overview.totalQuestionsSolved)} />
            <StatCard label="Accuracy" value={formatPct(overview.overallAccuracy)} />
            <StatCard label="Tests" value={String(overview.totalTestsCompleted)} />
            <StatCard
              label="Avg sec/Q"
              value={
                overview.averageSecondsPerQuestion == null
                  ? "—"
                  : Number(overview.averageSecondsPerQuestion).toFixed(0)
              }
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="panel h-80 rounded-xl p-4">
              <h2 className="mb-2 font-semibold">Correct vs Incorrect vs Unattempted</h2>
              <ResponsiveContainer width="100%" height="90%">
                <PieChart>
                  <Pie data={donut} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90}>
                    {donut.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="panel h-80 rounded-xl p-4">
              <h2 className="mb-2 font-semibold">Subject-wise accuracy</h2>
              {subjects.length ? (
                <ResponsiveContainer width="100%" height="90%">
                  <BarChart
                    data={subjects.map((s) => ({
                      subject: s.subject,
                      accuracy: s.accuracy || 0,
                    }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="subject" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="accuracy" fill="#0b5fff" name="Accuracy %" />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-sm text-muted">No subject breakdown yet.</p>
              )}
            </div>
            <div className="panel h-80 rounded-xl p-4">
              <h2 className="mb-2 font-semibold">Daily activity</h2>
              {activity.length ? (
                <ResponsiveContainer width="100%" height="90%">
                  <LineChart data={activity}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="activity_date" hide={activity.length > 14} />
                    <YAxis />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="questions_solved"
                      stroke="#0f8b8d"
                      name="Questions"
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-sm text-muted">No activity in this range.</p>
              )}
            </div>
            <div className="panel h-80 rounded-xl p-4">
              <h2 className="mb-2 font-semibold">Marks across tests</h2>
              {tests.length ? (
                <ResponsiveContainer width="100%" height="90%">
                  <LineChart
                    data={[...tests]
                      .reverse()
                      .map((t, i) => ({
                        i: i + 1,
                        marks: Number(t.marks_obtained || 0),
                        accuracy: Number(t.accuracy || 0),
                      }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="i" />
                    <YAxis />
                    <Tooltip />
                    <Line type="monotone" dataKey="marks" stroke="#0b5fff" name="Marks" />
                    <Line type="monotone" dataKey="accuracy" stroke="#b7791f" name="Accuracy" />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-sm text-muted">No submitted tests yet.</p>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
