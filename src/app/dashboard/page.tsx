"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { StatCard } from "@/components/StatCard";
import { formatDuration, formatPct } from "@/lib/client-api";

type Overview = {
  totalQuestionsSolved?: number;
  overallAccuracy?: number | null;
  totalTestsCompleted?: number;
  totalPracticeSessions?: number;
  totalCorrect?: number;
  totalIncorrect?: number;
  totalStudySeconds?: number;
  streak?: number;
  questionsSolvedToday?: number;
};

export default function DashboardPage() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [chapters, setChapters] = useState<any[]>([]);
  const [tests, setTests] = useState<any[]>([]);
  const [continuable, setContinuable] = useState<any[]>([]);
  const [bookmarks, setBookmarks] = useState<any[]>([]);
  const [recs, setRecs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const [o, c, t, a, b, r] = await Promise.all([
          fetch("/api/analytics/overview", { credentials: "include" }).then((x) => x.json()),
          fetch("/api/analytics/chapters", { credentials: "include" }).then((x) => x.json()),
          fetch("/api/analytics/tests?limit=8", { credentials: "include" }).then((x) => x.json()),
          fetch("/api/attempts?status=in_progress&limit=5", { credentials: "include" }).then((x) =>
            x.json(),
          ),
          fetch("/api/bookmarks", { credentials: "include" }).then((x) => x.json()),
          fetch("/api/recommendations", { credentials: "include" }).then((x) => x.json()),
        ]);
        setOverview(o);
        setChapters(c.chapters || []);
        setTests(t.tests || []);
        setContinuable(a.attempts || []);
        setBookmarks(b.bookmarks || []);
        setRecs(r.recommendations || []);
      } catch {
        setError("Could not load dashboard data.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return <p className="text-muted">Loading dashboard…</p>;
  if (error) return <p className="text-danger">{error}</p>;

  const fmt = (n: number | null | undefined, suffix = "") =>
    n == null || Number.isNaN(Number(n))
      ? "—"
      : `${Number(n).toFixed(Number.isInteger(Number(n)) ? 0 : 1)}${suffix}`;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-[family-name:var(--font-source-serif)] text-3xl font-semibold">
          Dashboard
        </h1>
        <p className="mt-1 text-muted">Live stats from your guest practice and test history.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Questions solved" value={fmt(overview?.totalQuestionsSolved)} />
        <StatCard label="Accuracy" value={formatPct(overview?.overallAccuracy ?? null)} />
        <StatCard label="Tests completed" value={fmt(overview?.totalTestsCompleted)} />
        <StatCard
          label="Current streak"
          value={fmt(overview?.streak)}
          hint={`Solved today: ${fmt(overview?.questionsSolvedToday)}`}
        />
        <StatCard label="Correct" value={fmt(overview?.totalCorrect)} />
        <StatCard label="Incorrect" value={fmt(overview?.totalIncorrect)} />
        <StatCard label="Practice sessions" value={fmt(overview?.totalPracticeSessions)} />
        <StatCard label="Study time" value={formatDuration(overview?.totalStudySeconds)} />
      </div>

      <section className="panel rounded-xl p-4">
        <h2 className="font-semibold">Continue last session</h2>
        {!continuable.length ? (
          <EmptyState
            title="Nothing in progress"
            body="Start a paper, chapter set, or custom test to resume it here."
          />
        ) : (
          <ul className="mt-3 space-y-2">
            {continuable.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 text-sm">
                <div>
                  <div className="font-medium">{a.title}</div>
                  <div className="text-muted capitalize">
                    {a.mode} · {a.source_type} · in progress
                  </div>
                </div>
                <Link className="btn btn-primary text-xs" href={`/attempt/${a.id}`}>
                  Continue
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="panel rounded-xl p-4">
          <h2 className="font-semibold">Recent tests</h2>
          {!tests.length ? (
            <EmptyState
              title="No tests yet"
              body="Start a year paper or custom test to see history here."
            />
          ) : (
            <ul className="mt-3 space-y-2">
              {tests.slice(0, 5).map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 text-sm">
                  <div>
                    <div className="font-medium">{a.title}</div>
                    <div className="text-muted">
                      {a.status} · {formatPct(a.accuracy)}
                    </div>
                  </div>
                  <Link className="btn btn-ghost text-xs" href={`/attempt/${a.id}`}>
                    Open
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="panel rounded-xl p-4">
          <h2 className="font-semibold">Weak chapters</h2>
          {!chapters.length ? (
            <EmptyState
              title="Not enough data"
              body="Chapter accuracy appears after you answer questions."
            />
          ) : (
            <ul className="mt-3 space-y-2">
              {chapters.slice(0, 5).map((c) => (
                <li key={c.chapter_id} className="flex items-center justify-between gap-3 text-sm">
                  <span>{c.chapter_name}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-muted">
                      {c.accuracy == null ? "—" : `${Number(c.accuracy).toFixed(0)}%`}
                    </span>
                    <Link className="btn btn-ghost text-xs" href={`/chapters/${c.chapter_id}`}>
                      Practise
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="panel rounded-xl p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold">Bookmarks</h2>
            <Link href="/bookmarks" className="btn btn-ghost text-xs">
              View all
            </Link>
          </div>
          {!bookmarks.length ? (
            <EmptyState title="No bookmarks" body="Bookmark questions while practising." />
          ) : (
            <ul className="mt-3 space-y-2 text-sm">
              {bookmarks.slice(0, 5).map((q) => (
                <li key={q.id} className="text-muted">
                  <span className="capitalize text-fg">{q.subject_id}</span> · {q.year || "—"} ·{" "}
                  {q.chapter_name || "Chapter"}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="panel rounded-xl p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold">Wrong questions</h2>
            <Link href="/revision" className="btn btn-ghost text-xs">
              Revision centre
            </Link>
          </div>
          <p className="mt-2 text-sm text-muted">
            Retry incorrect answers from the Revision Centre. Incorrect count so far:{" "}
            <strong className="text-fg">{fmt(overview?.totalIncorrect)}</strong>
          </p>
          <Link href="/revision" className="btn btn-secondary mt-3 text-xs">
            Open incorrect notebook
          </Link>
        </div>
      </section>

      <section className="panel rounded-xl p-4">
        <h2 className="font-semibold">Recommendations</h2>
        {!recs.length ? (
          <p className="mt-2 text-sm text-muted">
            Personalised recommendations unlock after about 10 answered questions.
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {recs.map((r, i) => (
              <li key={`${r.chapterId}-${i}`} className="rounded-lg border border-border p-3 text-sm">
                <div className="font-medium">{r.chapterName}</div>
                <p className="mt-1 text-muted">{r.reason}</p>
                <Link className="btn btn-secondary mt-2 text-xs" href={`/chapters/${r.chapterId}`}>
                  Practise chapter
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
