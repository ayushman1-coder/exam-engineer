"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { EmptyState } from "@/components/EmptyState";

function shiftLabel(shift: number | null | undefined) {
  if (shift == null) return "Shift not specified";
  if (shift === 1) return "Shift 1 (Morning)";
  if (shift === 2) return "Shift 2 (Afternoon)";
  return `Shift ${shift}`;
}

function sessionHeading(label: string | null | undefined) {
  const raw = (label || "").trim();
  if (!raw) return "Session";
  if (/session$/i.test(raw)) return raw;
  return `${raw} session`;
}

export default function YearClient() {
  const params = useParams<{ year: string }>();
  const year = params.year;
  const [tree, setTree] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    fetch("/api/meta/years", { credentials: "include" })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || d.detail || "Failed to load years");
        setTree((d.years || []).find((y: any) => String(y.year) === String(year)) || null);
      })
      .catch((e) => setError(String(e.message || e)))
      .finally(() => setLoading(false));
  }, [year]);

  if (loading) return <p className="text-muted">Loading {year}…</p>;
  if (error) return <p className="text-danger">{error}</p>;
  if (!tree) {
    return (
      <EmptyState title={`No data for ${year}`} body="This year has no imported papers yet." />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link href="/years" className="text-sm text-brand">
          ← All years
        </Link>
        <h1 className="mt-2 font-[family-name:var(--font-source-serif)] text-3xl font-semibold">
          {year}
        </h1>
        <p className="mt-1 text-sm text-muted">
          {tree.paperCount} papers · {tree.questionCount} questions
        </p>
      </div>
      {(tree.sessions || []).map((session: any) => (
        <section key={String(session.label ?? "session")} className="panel rounded-xl p-4">
          <h2 className="text-lg font-semibold">{sessionHeading(session.label)}</h2>
          <div className="mt-3 space-y-4">
            {(session.dates || []).map((date: any) => (
              <div key={String(date.examDate ?? "date")}>
                <div className="text-sm font-medium text-muted">
                  Exam date: {date.examDate || "—"}
                </div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {(date.shifts || []).map((shift: any) => (
                    <Link
                      key={shift.paperId}
                      href={`/papers/${shift.paperId}`}
                      className="rounded-lg border border-border bg-elevated p-3 hover:border-brand"
                    >
                      <div className="font-semibold">{shiftLabel(shift.shift)}</div>
                      <div className="text-sm text-muted">{shift.questionCount} questions</div>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
