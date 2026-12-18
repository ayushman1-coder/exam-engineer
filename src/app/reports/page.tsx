"use client";

import { useEffect, useState } from "react";
import { EmptyState } from "@/components/EmptyState";

export default function ReportsPage() {
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/reports?status=all", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setReports(d.reports || []))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p className="text-muted">Loading reports…</p>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-[family-name:var(--font-source-serif)] text-3xl font-semibold">
          My question reports
        </h1>
        <p className="mt-1 text-muted">
          Reports you have filed. Other visitors cannot see these.
        </p>
      </div>
      {!reports.length ? (
        <EmptyState title="No reports" body="Reported question issues will show here." />
      ) : (
        <div className="space-y-2">
          {reports.map((r) => (
            <div key={r.id} className="panel rounded-xl p-4 text-sm">
              <div className="font-medium">
                {r.category} · {r.status}
              </div>
              <div className="text-muted">
                {r.questionId}
                {r.subjectId ? ` · ${r.subjectId}` : ""}
                {r.year ? ` · ${r.year}` : ""}
                {r.chapterName ? ` · ${r.chapterName}` : ""}
              </div>
              <p className="mt-2">{r.details || "—"}</p>
              <div className="mt-1 text-xs text-muted">{r.createdAt}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
