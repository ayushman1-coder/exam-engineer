"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { QuestionPreview } from "@/components/QuestionPreview";
import { Loading } from "@/components/ui/Loading";
import { apiGet } from "@/lib/client-api";
import { count } from "@/lib/labels";
import { startAttempt } from "@/lib/start-attempt";
import { useRouter } from "next/navigation";

type Hit = { id: string; subject_id: string; chapter_name: string | null; year: number | null; stem_latex: string };

const TRY = [
  ["physics", "capacitor"],
  ["physics", "moment of inertia"],
  ["physics", "photoelectric"],
  ["chemistry", "benzene"],
  ["chemistry", "buffer solution"],
  ["chemistry", "hybridisation"],
  ["mathematics", "parabola"],
  ["mathematics", "probability"],
  ["mathematics", "determinant"],
] as const;

function SearchInner() {
  const sp = useSearchParams();
  const router = useRouter();
  const [q, setQ] = useState(sp.get("q") || "");
  const [done, setDone] = useState<{ q: string; total: number; hits: Hit[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(query: string) {
    const text = query.trim();
    if (text.length < 2) return setError("Type at least two letters.");
    setLoading(true);
    setError(null);
    window.history.replaceState(null, "", `?q=${encodeURIComponent(text)}`);
    try {
      const d = await apiGet<{ total: number; questions: Hit[] }>(`/api/search?q=${encodeURIComponent(text)}`);
      setDone({ q: text, total: d.total, hits: d.questions || [] });
    } catch {
      setError("Search is not working right now. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const first = sp.get("q");
    if (first) void run(first);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function open(ids: string[], title: string) {
    setError(null);
    try {
      router.push(
        await startAttempt({ mode: "practice", sourceType: "custom", title, questionIds: ids, count: ids.length, order: "q_no" }),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "The question did not open. Please try again.");
    }
  }

  return (
    <div className="space-y-6">
      <form
        role="search"
        className="flex max-w-2xl gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void run(q);
        }}
      >
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="field"
          placeholder="For example, capacitor"
          maxLength={100}
          aria-label="Search questions"
          autoFocus
        />
        <button className="btn btn-primary" type="submit" disabled={loading}>
          Search
        </button>
      </form>
      {error ? (
        <p role="alert" className="text-danger">
          {error}
        </p>
      ) : null}
      {loading ? <Loading label="Searching" /> : null}
      {!loading && !done && !error ? (
        <section>
          <h2>Words to try</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {TRY.map(([subject, word]) => (
              <li key={word}>
                <button
                  type="button"
                  data-tone={subject}
                  className="chip min-h-11 border-tone text-tone"
                  onClick={() => {
                    setQ(word);
                    void run(word);
                  }}
                >
                  {word}
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-5 max-w-[60ch] text-muted">
            Looking for a whole topic? The{" "}
            <Link href="/chapters" className="link">
              chapter lists
            </Link>{" "}
            have every question of it in one place.
          </p>
        </section>
      ) : null}
      {!loading && done ? (
        done.hits.length ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p aria-live="polite">
                {count(done.total, "question")} with “{done.q}”
                {done.total > done.hits.length ? `. Showing the first ${done.hits.length}` : ""}.
              </p>
              <button type="button" className="btn btn-secondary" onClick={() => open(done.hits.map((h) => h.id), `Search, ${done.q}`)}>
                Practise these {done.hits.length}
              </button>
            </div>
            <ul className="space-y-3">
              {done.hits.map((h) => (
                <QuestionPreview key={h.id} question={h}>
                  <button type="button" className="btn btn-ghost -mt-2 -mr-2 px-3 text-brand" onClick={() => open([h.id], `Search, ${done.q}`)}>
                    Open
                  </button>
                </QuestionPreview>
              ))}
            </ul>
          </>
        ) : (
          <p aria-live="polite">No question has “{done.q}” in it. Try one word, or a different spelling.</p>
        )
      ) : null}
    </div>
  );
}

export default function SearchClient() {
  return (
    <Suspense fallback={<Loading label="Loading search" />}>
      <SearchInner />
    </Suspense>
  );
}
