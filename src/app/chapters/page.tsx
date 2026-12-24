"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EmptyState } from "@/components/EmptyState";

function subjectLabel(subject: string) {
  return subject.charAt(0).toUpperCase() + subject.slice(1);
}

export default function ChaptersPage() {
  const [subjects, setSubjects] = useState<string[]>([]);
  const [subject, setSubject] = useState("physics");
  const [chapters, setChapters] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/meta/filters", { credentials: "include" })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Failed to load subjects");
        const list = d.subjects || ["physics", "chemistry", "mathematics"];
        setSubjects(list);
        if (list.length && !list.includes(subject)) setSubject(list[0]);
      })
      .catch((e) => setError(String(e.message || e)));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!subject) return;
    setLoading(true);
    setError(null);
    fetch(`/api/meta/chapters?subject=${encodeURIComponent(subject)}`, {
      credentials: "include",
    })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Failed to load chapters");
        setChapters(d.chapters || []);
      })
      .catch((e) => {
        setChapters([]);
        setError(String(e.message || e));
      })
      .finally(() => setLoading(false));
  }, [subject]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-[family-name:var(--font-source-serif)] text-3xl font-semibold">
          Chapter-wise Practice
        </h1>
        <p className="mt-1 text-muted">
          Choose Physics, Chemistry or Mathematics, then open a chapter to practise. These are JEE Main
          questions.
        </p>
        <Link href="/advanced/chapters" className="mt-2 inline-block text-sm font-medium text-brand">
          JEE Advanced chapter-wise PYQs →
        </Link>
      </div>
      <div className="flex flex-wrap gap-2">
        {(subjects.length ? subjects : ["physics", "chemistry", "mathematics"]).map((s) => (
          <button
            key={s}
            className={`btn ${subject === s ? "btn-primary" : "btn-secondary"}`}
            onClick={() => setSubject(s)}
            type="button"
          >
            {subjectLabel(s)}
          </button>
        ))}
      </div>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {loading ? (
        <p className="text-muted">Loading {subjectLabel(subject)} chapters…</p>
      ) : !chapters.length ? (
        <EmptyState title="No chapters" body="Import PYQ data to populate chapter lists." />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {chapters.map((c) => (
            <Link
              key={c.id}
              href={`/chapters/${encodeURIComponent(c.id)}`}
              className="panel rounded-xl p-4 transition hover:-translate-y-0.5"
            >
              <div className="text-xs font-medium tracking-wide text-muted uppercase">
                {subjectLabel(c.subject_id || subject)}
              </div>
              <div className="mt-1 font-semibold">{c.name}</div>
              <div className="mt-1 text-sm text-muted">
                {c.questionCount ?? c.question_count ?? 0} questions
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
