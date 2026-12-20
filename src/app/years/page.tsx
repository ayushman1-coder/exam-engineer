"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EmptyState } from "@/components/EmptyState";

export default function YearsPage() {
  const [years, setYears] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/meta/years", { credentials: "include" })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Failed to load years");
        setYears(d.years || []);
      })
      .catch((e) => setError(String(e.message || e)))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-[family-name:var(--font-source-serif)] text-3xl font-semibold">
          PYQ by Year
        </h1>
        <p className="mt-1 text-muted">
          Browse official JEE Main papers by year, session, date and shift.
        </p>
      </div>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {loading ? (
        <p className="text-muted">Loading years…</p>
      ) : error ? null : !years.length ? (
        <EmptyState title="No papers yet" body="Import the PYQ dataset to populate years." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {years.map((y) => (
            <Link
              key={y.year}
              href={`/years/${y.year}`}
              className="panel rounded-xl p-4 transition hover:-translate-y-0.5"
            >
              <div className="font-[family-name:var(--font-source-serif)] text-3xl font-semibold">
                {y.year}
              </div>
              <div className="mt-2 text-sm text-muted">
                {y.paperCount} papers · {y.questionCount} questions
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
