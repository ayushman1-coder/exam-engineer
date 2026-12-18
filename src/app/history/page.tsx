"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { formatPct } from "@/lib/client-api";

export default function HistoryPage() {
  const [attempts, setAttempts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        // Prefer full attempt history; fall back to analytics tests list.
        const res = await fetch("/api/attempts?limit=100", { credentials: "include" });
        const data = await res.json();
        if (res.ok && Array.isArray(data.attempts)) {
          setAttempts(data.attempts);
        } else {
          const t = await fetch("/api/analytics/tests?limit=100", { credentials: "include" }).then(
            (r) => r.json(),
          );
          setAttempts(t.tests || []);
        }
      } catch {
        setError("Could not load history.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return <p className="text-muted">Loading history…</p>;
  if (error) return <p className="text-danger">{error}</p>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-[family-name:var(--font-source-serif)] text-3xl font-semibold">
          My Test History
        </h1>
        <p className="mt-1 text-muted">Every attempt keeps its own record.</p>
      </div>
      {!attempts.length ? (
        <EmptyState title="No history" body="Completed practice and tests will appear here." />
      ) : (
        <div className="panel overflow-x-auto rounded-xl">
          <table className="min-w-full text-sm">
            <thead className="border-b border-border text-left text-muted">
              <tr>
                <th className="px-3 py-2">Title</th>
                <th className="px-3 py-2">Mode</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Marks</th>
                <th className="px-3 py-2">Accuracy</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {attempts.map((a) => (
                <tr key={a.id} className="border-b border-border/70">
                  <td className="px-3 py-2 font-medium">{a.title}</td>
                  <td className="px-3 py-2 capitalize">{a.mode}</td>
                  <td className="px-3 py-2">{a.status}</td>
                  <td className="px-3 py-2">
                    {a.marks_obtained ?? "—"}/{a.total_marks ?? "—"}
                  </td>
                  <td className="px-3 py-2">{formatPct(a.accuracy)}</td>
                  <td className="px-3 py-2">
                    <Link className="btn btn-ghost text-xs" href={`/attempt/${a.id}`}>
                      Open
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
