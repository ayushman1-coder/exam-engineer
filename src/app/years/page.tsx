"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EmptyState } from "@/components/EmptyState";

export default function YearsPage() {
  const [years, setYears] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/meta/years", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setYears(d.years || []))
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
      {loading ? (
        <p className="text-muted">Loading years…</p>
      ) : !years.length ? (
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
