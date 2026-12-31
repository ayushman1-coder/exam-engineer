"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { QuestionPreview } from "@/components/QuestionPreview";
import { Loading } from "@/components/ui/Loading";
import { apiGet } from "@/lib/client-api";
import { EXAM_PLACES } from "@/lib/exams";
import { count, subjectLabel } from "@/lib/labels";
import { openQuestions } from "@/lib/open-questions";
import type { SearchExam, SearchResult } from "@/lib/search-types";

const PAGE = 30;
/** The most questions that one practice set opens from here. */
const MAX_SET = 100;

const TRY = [
  ["physics", "capacitor"],
  ["physics", "moment of inertia"],
  ["chemistry", "benzene"],
  ["chemistry", "buffer solution"],
  ["mathematics", "parabola"],
  ["mathematics", "probability"],
  ["biology", "photosynthesis"],
  ["biology", "human heart"],
  ["reasoning", "blood relation"],
  ["quantitative_aptitude", "compound interest"],
  ["general_awareness", "Mughal emperor"],
  ["english", "synonym"],
] as const;

type Choice = { q: string; exam: SearchExam | null; subject: string | null };
const n = (x: number) => x.toLocaleString("en-IN");

function SearchInner() {
  const sp = useSearchParams();
  const router = useRouter();
  const [q, setQ] = useState(sp.get("q") || "");
  const [choice, setChoice] = useState<Choice | null>(null);
  const [done, setDone] = useState<SearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Only the newest search may answer: a slow older one is ignored.
  const latest = useRef(0);

  const run = useCallback(async (next: Choice, offset = 0) => {
    const text = next.q.trim();
    if (text.length < 2) return setError("Type at least two letters.");
    const mine = ++latest.current;
    const query = new URLSearchParams({ q: text });
    if (next.exam) query.set("exam", next.exam);
    if (next.subject) query.set("subject", next.subject);
    if (!offset) window.history.replaceState(null, "", `?${query}`);
    setChoice({ ...next, q: text });
    setLoading(true);
    setError(null);
    query.set("offset", String(offset));
    query.set("limit", String(PAGE));
    try {
      const d = await apiGet<SearchResult>(`/api/search?${query}`);
      if (mine !== latest.current) return;
      setDone((before) => (offset && before ? { ...d, questions: [...before.questions, ...d.questions] } : d));
    } catch {
      if (mine === latest.current) setError("The search did not work. Check your internet connection and try again.");
    } finally {
      if (mine === latest.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const first = sp.get("q");
    if (!first) return;
    const exam = EXAM_PLACES.find((e) => e.key === sp.get("exam"))?.key ?? null;
    void run({ q: first, exam, subject: sp.get("subject") });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function open(ids: string[]) {
    setError(null);
    setBusy(true);
    try {
      router.push(await openQuestions(ids, `Search, ${choice?.q}`));
    } catch (e) {
      setError(e instanceof Error ? e.message : "The question did not open. Please try again.");
      setBusy(false);
    }
  }

  const found = done ? Object.values(done.exams).reduce((a, b) => a + b, 0) : 0;
  const subjects = done ? Object.entries(done.subjects).sort((a, b) => b[1] - a[1]) : [];
  const shown = done?.questions || [];

  return (
    <div className="space-y-6">
      <form
        role="search"
        className="flex max-w-2xl gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void run({ q, exam: choice?.exam ?? null, subject: null });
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
        <button className="btn btn-primary" type="submit">
          Search
        </button>
      </form>
      {error ? (
        <p role="alert" className="text-danger">
          {error}
        </p>
      ) : null}

      {!done && !loading && !error ? (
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
                    void run({ q: word, exam: null, subject: null });
                  }}
                >
                  {word}
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-5 max-w-[62ch] text-muted">
            Every word you type must be in the question, in any order. You can also search the SSC questions in Hindi. For a whole
            topic, the{" "}
            <Link href="/chapters" className="link">
              chapter lists
            </Link>{" "}
            are better.
          </p>
        </section>
      ) : null}

      {done && choice && found ? (
        <div className="space-y-3">
          <div role="group" aria-label="Exam" className="flex flex-wrap gap-2">
            <button
              type="button"
              className="chip min-h-11"
              aria-pressed={!choice.exam}
              onClick={() => run({ ...choice, exam: null, subject: null })}
            >
              All exams <span className="opacity-75">{n(found)}</span>
            </button>
            {EXAM_PLACES.filter((e) => done.exams[e.key]).map((e) => (
              <button
                key={e.key}
                type="button"
                data-tone={e.key}
                className="chip min-h-11"
                aria-pressed={choice.exam === e.key}
                onClick={() => run({ ...choice, exam: e.key, subject: null })}
              >
                {e.label} <span className="opacity-75">{n(done.exams[e.key]!)}</span>
              </button>
            ))}
          </div>
          {subjects.length > 1 || choice.subject ? (
            <div role="group" aria-label="Subject" className="flex flex-wrap gap-x-5">
              {[null, ...subjects.map(([s]) => s)].map((s) => (
                <button
                  key={s ?? "all"}
                  type="button"
                  aria-pressed={choice.subject === s}
                  className={`min-h-11 font-semibold ${choice.subject === s ? "chalk-line bg-[position:center_bottom_0.2rem] text-fg" : "text-muted hover:text-fg"}`}
                  onClick={() => run({ ...choice, subject: s })}
                >
                  {s ? subjectLabel(s) : "All subjects"}
                  {s ? <span className="font-normal"> {n(done.subjects[s]!)}</span> : null}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {loading && !shown.length ? <Loading label="Searching" /> : null}
      {done && !(loading && !shown.length) ? (
        shown.length ? (
          <div className={loading ? "opacity-60" : undefined}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <p aria-live="polite">
                {count(done.total, "question")} with “{done.q}”
                {done.total > shown.length ? `. The newest ${shown.length} are shown` : ""}.
              </p>
              <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => open(shown.slice(0, MAX_SET).map((h) => h.id))}>
                Practise {shown.length > MAX_SET ? `the first ${MAX_SET}` : shown.length === 1 ? "this question" : `these ${shown.length}`}
              </button>
            </div>
            <ul className="space-y-3">
              {shown.map((h) => (
                <QuestionPreview
                  key={h.id}
                  question={{ id: h.id, subject_id: h.subject, chapter_name: h.chapter, source: h.source, stem_latex: h.stem }}
                >
                  <button type="button" disabled={busy} className="btn btn-ghost -mt-2 -mr-2 px-3 text-brand" onClick={() => open([h.id])}>
                    Open
                  </button>
                </QuestionPreview>
              ))}
            </ul>
            {done.total > shown.length && choice ? (
              <button type="button" className="btn btn-secondary mt-5" disabled={loading} onClick={() => run(choice, shown.length)}>
                Show {Math.min(PAGE, done.total - shown.length)} more
              </button>
            ) : null}
          </div>
        ) : (
          <div className="panel rounded-xl p-5 sm:p-6" aria-live="polite">
            <h2>No question has “{done.q}” in it</h2>
            <p className="mt-1 max-w-[60ch] text-muted">Every word must be in the question. Use fewer words, or check the spelling.</p>
          </div>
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
