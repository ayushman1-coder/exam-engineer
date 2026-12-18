"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { MathText } from "@/components/MathText";

export default function BookmarksPage() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function load() {
    const d = await fetch("/api/bookmarks", { credentials: "include" }).then((r) => r.json());
    setItems(d.bookmarks || []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function remove(questionId: string) {
    setBusyId(questionId);
    await fetch("/api/bookmarks", {
      method: "DELETE",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ questionId }),
    });
    await load();
    setBusyId(null);
  }

  if (loading) return <p className="text-muted">Loading bookmarks…</p>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-[family-name:var(--font-source-serif)] text-3xl font-semibold">
          Bookmarks
        </h1>
        <p className="mt-1 text-muted">Questions saved for later revision.</p>
      </div>
      {!items.length ? (
        <EmptyState title="No bookmarks" body="Bookmark questions from Practice or Test Mode." />
      ) : (
        <div className="space-y-3">
          {items.map((q) => (
            <div key={q.id} className="panel rounded-xl p-4">
              <div className="text-xs capitalize text-muted">
                {q.subject_id} · {q.year || "—"} · {q.chapter_name || "—"}
              </div>
              <div className="mt-2 text-sm">
                <MathText latex={(q.stem_latex || "").slice(0, 280)} />
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link className="btn btn-ghost text-xs" href={`/search?q=${encodeURIComponent(q.id)}`}>
                  Find in search
                </Link>
                <button
                  className="btn btn-danger text-xs"
                  type="button"
                  disabled={busyId === q.id}
                  onClick={() => remove(q.id)}
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      <Link href="/revision" className="btn btn-secondary">
        Practise bookmarked set
      </Link>
    </div>
  );
}
