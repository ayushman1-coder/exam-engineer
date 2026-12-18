"use client";


import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { MathText } from "@/components/MathText";
import { EmptyState } from "@/components/EmptyState";

function SearchInner() {
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") || "");
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  async function run(query = q) {
    if (!query.trim()) return;
    setLoading(true);
    const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
    const data = await res.json();
    setResults(data.results || data.questions || []);
    setLoading(false);
  }

  useEffect(() => {
    if (sp.get("q")) run(sp.get("q") || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-[family-name:var(--font-source-serif)] text-3xl font-semibold">Question Search</h1>
        <p className="mt-1 text-muted">Search by keywords, question ID, chapter, year or subject terms.</p>
      </div>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          run();
        }}
      >
        <input value={q} onChange={(e) => setQ(e.target.value)} className="min-w-[240px] flex-1 rounded-md border border-border bg-elevated px-3 py-2" placeholder="e.g. capacitance OR jee-main-2021..." />
        <button className="btn btn-primary" type="submit">Search</button>
      </form>
      {loading ? <p className="text-muted">Searching…</p> : null}
      {!loading && !results.length ? <EmptyState title="No results" body="Try another keyword or a question id." /> : null}
      <div className="space-y-3">
        {results.map((item) => (
          <div key={item.id} className="panel rounded-xl p-4">
            <div className="text-xs text-muted">{item.id} · {item.subject_id} · {item.year || "—"}</div>
            <div className="mt-2 text-sm"><MathText latex={(item.stem_latex || "").slice(0, 320)} /></div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function SearchClient() {
  return (
    <Suspense fallback={<p className="text-muted">Loading search…</p>}>
      <SearchInner />
    </Suspense>
  );
}
