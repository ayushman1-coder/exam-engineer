"use client";

import { useEffect, useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { Loading } from "@/components/ui/Loading";
import { PageHeader } from "@/components/ui/PageHeader";

export default function ReportsPage() {
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/reports?status=all", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setReports(d.reports || []))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Loading label="Loading reports" />;

  return (
    <div className="space-y-6">
      <PageHeader title="My question reports">Mistakes you have reported. Other visitors cannot see these.</PageHeader>
      {!reports.length ? (
        <EmptyState title="No reports" body="When you report a mistake in a question, it is listed here." />
      ) : (
        <div className="space-y-2">
          {reports.map((r) => (
            <div key={r.id} className="panel rounded-xl p-4 text-sm">
              <div className="font-medium">
                {r.category}, {r.status}
              </div>
              <div className="text-muted">
                {r.questionId}
                {r.subjectId ? `, ${r.subjectId}` : ""}
                {r.year ? `, ${r.year}` : ""}
                {r.chapterName ? `, ${r.chapterName}` : ""}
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
