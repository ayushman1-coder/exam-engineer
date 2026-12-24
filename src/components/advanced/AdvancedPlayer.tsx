"use client";

import clsx from "clsx";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AdvancedQuestionView } from "./AdvancedQuestionView";
import { PALETTE_COLORS } from "@/components/QuestionPalette";
import { Timer } from "@/components/Timer";
import {
  loadPractice,
  loadTest,
  savePractice,
  saveTest,
  type PracticeState,
  type TestState,
} from "@/lib/advanced-progress";
import { TYPE_LABEL } from "@/lib/advanced-types";
import type {
  AdvancedOutcome,
  AdvancedPublicChapter,
  AdvancedPublicPaper,
  AdvancedPublicQuestion,
  AdvancedResponse,
  AdvancedResult,
  AdvancedSubmitResult,
} from "@/lib/advanced-types";
import { apiGet, apiSend } from "@/lib/client-api";

type Mode = "practice" | "test";
/** Which section the paper belongs to. NEET papers use the same player. */
export type Exam = "advanced" | "neet";
const EXAM_NAME: Record<Exam, string> = { advanced: "JEE Advanced", neet: "NEET" };

/** What the player shows: one paper, or one chapter with questions from many papers. */
type QuestionSet = Pick<AdvancedPublicPaper, "passages" | "questions"> & {
  title: string;
  durationSeconds: number;
};

type Filter = { year: string; type: string; status: string };
const NO_FILTER: Filter = { year: "", type: "", status: "" };

/** "2025-paper-1" → "2025 Paper 1" */
const paperName = (paperId: string) => paperId.replace("-paper-", " Paper ");
const yearOf = (q: AdvancedPublicQuestion) => (q.paperId || "").slice(0, 4);

const OUTCOME_COLORS: Record<AdvancedOutcome, string> = {
  correct: "var(--palette-answered)",
  partial: "var(--warn)",
  incorrect: "var(--palette-not-answered)",
  unattempted: "var(--palette-not-visited)",
  cancelled: "var(--palette-answered-marked)",
};

const isAnswered = (r?: AdvancedResponse) => Boolean(r && (r.options?.length || r.value || r.matches));
const label = (subject: string) => subject.charAt(0).toUpperCase() + subject.slice(1);
const errorText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong");

function freshTest(seconds: number): TestState {
  const now = Date.now();
  return {
    startedAt: new Date(now).toISOString(),
    endsAt: new Date(now + seconds * 1000).toISOString(),
    responses: {},
    marked: {},
    visited: {},
  };
}

async function loadSet(id: string, chapter: boolean, exam: Exam): Promise<QuestionSet> {
  if (exam === "neet") {
    const { paper: p } = await apiGet<{ paper: AdvancedPublicPaper & { title: string } }>(`/api/neet/papers/${id}`);
    return p;
  }
  if (chapter) {
    const { chapter: c } = await apiGet<{ chapter: AdvancedPublicChapter }>(`/api/advanced/chapters/${id}`);
    return { ...c, title: c.name, durationSeconds: 0 };
  }
  const { paper: p } = await apiGet<{ paper: AdvancedPublicPaper }>(`/api/advanced/papers/${id}`);
  return { ...p, title: `JEE Advanced ${p.year} Paper ${p.paper}` };
}

export function AdvancedPlayer({
  mode,
  chapter = false,
  exam = "advanced",
}: {
  mode: Mode;
  chapter?: boolean;
  exam?: Exam;
}) {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const isTest = mode === "test";
  const [paper, setPaper] = useState<QuestionSet | null>(null);
  const [practice, setPractice] = useState<PracticeState>({ responses: {}, checked: {} });
  const [test, setTest] = useState<TestState | null>(null);
  const [report, setReport] = useState<AdvancedSubmitResult | null>(null);
  const [results, setResults] = useState<Record<string, AdvancedResult>>({});
  const [index, setIndex] = useState(0);
  const [filter, setFilter] = useState<Filter>(NO_FILTER);
  // Chosen when a filter changes, so a question stays in the list after it is checked.
  const [filtered, setFiltered] = useState<number[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<"submit" | "reset" | null>(null);
  const [showPalette, setShowPalette] = useState(false);
  const submitting = useRef(false);
  const topRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    loadSet(id, chapter, exam)
      .then((loaded) => {
        if (!live) return;
        const saved = isTest ? loadTest(id) : loadPractice(id);
        const first = new URLSearchParams(window.location.search).get("subject");
        const at = loaded.questions.findIndex((q) => (first ? q.subject === first : q.id === saved?.current));
        const start = Math.max(0, at);
        setIndex(start);
        if (isTest) {
          const state = (saved as TestState | null) || freshTest(loaded.durationSeconds);
          setTest({ ...state, visited: { ...state.visited, [loaded.questions[start]!.id]: true } });
        } else if (saved) {
          setPractice(saved as PracticeState);
        }
        setPaper(loaded);
      })
      .catch((e) => live && setError(errorText(e)));
    return () => {
      live = false;
    };
  }, [id, isTest, chapter, exam]);

  const q = paper?.questions[index];
  const submitted = Boolean(test?.submitted);
  const responses = isTest ? test?.responses || {} : practice.responses;
  const response = (q && responses[q.id]) || {};
  const result = q ? (isTest ? (submitted ? results[q.id] : null) : results[q.id]) : null;

  useEffect(() => {
    if (paper && test) saveTest(id, { ...test, current: paper.questions[index]?.id });
  }, [id, paper, test, index]);
  useEffect(() => {
    if (paper && !isTest) savePractice(id, { ...practice, current: paper.questions[index]?.id });
  }, [id, paper, isTest, practice, index]);

  const loadReport = useCallback(
    async (state: TestState) => {
      const { result: marked } = await apiSend<{ result: AdvancedSubmitResult }>(
        `/api/${exam}/papers/${id}/submit`,
        "POST",
        { responses: state.responses },
      );
      setReport(marked);
      setResults(marked.results);
      return marked;
    },
    [id, exam],
  );

  // Reopening a finished test: build the report again from the saved answers.
  useEffect(() => {
    if (test?.submitted && !report && !submitting.current) {
      submitting.current = true;
      loadReport(test)
        .catch((e) => setError(errorText(e)))
        .finally(() => {
          submitting.current = false;
        });
    }
  }, [test, report, loadReport]);

  const check = useCallback(
    async (questionId: string, paperId: string, answer: AdvancedResponse) => {
      setBusy(true);
      setError(null);
      try {
        const { result: checked } = await apiSend<{ result: AdvancedResult }>(
          `/api/${exam}/papers/${paperId}/check`,
          "POST",
          { questionId, response: answer },
        );
        setResults((all) => ({ ...all, [questionId]: checked }));
        setPractice((p) => ({ ...p, checked: { ...p.checked, [questionId]: checked.outcome } }));
      } catch (e) {
        setError(errorText(e));
      } finally {
        setBusy(false);
      }
    },
    [exam],
  );

  // Practice: a question checked earlier shows its solution again.
  const needsSolution = Boolean(!isTest && q && practice.checked[q.id] && !results[q.id]);
  useEffect(() => {
    if (needsSolution && q) void check(q.id, q.paperId || id, practice.responses[q.id] || {});
  }, [needsSolution, q?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  function setResponse(next: AdvancedResponse) {
    if (!q) return;
    const merge = (all: Record<string, AdvancedResponse>) => {
      const copy = { ...all, [q.id]: next };
      if (!isAnswered(next)) delete copy[q.id];
      return copy;
    };
    if (isTest) setTest((t) => t && { ...t, responses: merge(t.responses) });
    else setPractice((p) => ({ ...p, responses: merge(p.responses) }));
  }

  function go(next: number) {
    const target = paper?.questions[next];
    if (!target) return;
    setIndex(next);
    setShowPalette(false);
    setError(null);
    if (isTest && !submitted) setTest((t) => t && { ...t, visited: { ...t.visited, [target.id]: true } });
    topRef.current?.scrollIntoView({ block: "start" });
  }

  function applyFilter(next: Filter) {
    if (!paper) return;
    setFilter(next);
    if (!next.year && !next.type && !next.status) return setFiltered(null);
    const list = paper.questions.flatMap((x, i) => {
      const outcome = practice.checked[x.id];
      const keep =
        (!next.year || yearOf(x) === next.year) &&
        (!next.type || x.type === next.type) &&
        (!next.status || (next.status === "new" ? !outcome : outcome === "incorrect" || outcome === "partial"));
      return keep ? [i] : [];
    });
    setFiltered(list);
    if (list.length && !list.includes(index)) setIndex(list[0]!);
  }

  function markAndNext() {
    if (!q) return;
    setTest((t) => {
      if (!t) return t;
      const marked = { ...t.marked };
      if (marked[q.id]) delete marked[q.id];
      else marked[q.id] = true;
      return { ...t, marked };
    });
    if (!test?.marked[q.id] && next != null) go(next);
  }

  function resetQuestion() {
    if (!q) return;
    const without = <T,>(all: Record<string, T>) => {
      const copy = { ...all };
      delete copy[q.id];
      return copy;
    };
    setResults(without);
    setPractice((p) => ({ ...p, responses: without(p.responses), checked: without(p.checked) }));
  }

  const submit = useCallback(async () => {
    if (submitting.current || !test || test.submitted) return;
    submitting.current = true;
    setBusy(true);
    setConfirm(null);
    setError(null);
    try {
      const marked = await loadReport(test);
      setTest({
        ...test,
        submitted: { at: new Date().toISOString(), marks: marked.marks, total: marked.total },
      });
      window.scrollTo({ top: 0 });
    } catch (e) {
      setError(`${errorText(e)}. Your answers are saved. Please press Submit again.`);
    } finally {
      setBusy(false);
      submitting.current = false;
    }
  }, [test, loadReport]);

  function restart() {
    setConfirm(null);
    setResults({});
    setReport(null);
    setError(null);
    setIndex(0);
    if (!paper) return;
    if (isTest) {
      setTest({ ...freshTest(paper.durationSeconds), visited: { [paper.questions[0]!.id]: true } });
    } else {
      setPractice({ responses: {}, checked: {} });
    }
  }

  const subjects = useMemo(() => {
    const map = new Map<string, number[]>();
    paper?.questions.forEach((x, i) => map.set(x.subject, [...(map.get(x.subject) || []), i]));
    return [...map.entries()];
  }, [paper]);

  // The filter can leave out questions between two that are shown.
  const shown = filtered || paper?.questions.map((_, i) => i) || [];
  const next = shown.find((i) => i > index);
  const previous = shown.findLast((i) => i < index);

  function colour(questionId: string) {
    if (isTest && !submitted) {
      const answered = isAnswered(responses[questionId]);
      const flagged = Boolean(test?.marked[questionId]);
      const status = flagged
        ? answered
          ? "answered_marked_for_review"
          : "marked_for_review"
        : answered
          ? "answered"
          : test?.visited[questionId]
            ? "not_answered"
            : "not_visited";
      return PALETTE_COLORS[status]!;
    }
    const outcome = isTest ? results[questionId]?.outcome : practice.checked[questionId];
    return OUTCOME_COLORS[outcome || "unattempted"];
  }

  if (error && !paper) {
    return (
      <div className="space-y-3 p-6">
        <p className="text-danger">{error}</p>
        <Link href={chapter ? `/${exam}/chapters` : `/${exam}`} className="btn btn-secondary">
          {chapter ? `All ${EXAM_NAME[exam]} chapters` : `All ${EXAM_NAME[exam]} papers`}
        </Link>
      </div>
    );
  }
  if (!paper || !q || (isTest && !test)) return <p className="p-6 text-muted">Loading questions…</p>;

  const answeredCount = paper.questions.filter((x) => isAnswered(responses[x.id])).length;
  const checkedCount = Object.keys(practice.checked).length;
  const passage = q.passageId ? paper.passages[q.passageId] : null;
  const legend: Array<[string, string]> =
    isTest && !submitted
      ? [
          [PALETTE_COLORS.not_visited!, "Not visited"],
          [PALETTE_COLORS.not_answered!, "Not answered"],
          [PALETTE_COLORS.answered!, "Answered"],
          [PALETTE_COLORS.marked_for_review!, "Marked for review"],
          [PALETTE_COLORS.answered_marked_for_review!, "Answered and marked"],
        ]
      : [
          [OUTCOME_COLORS.correct, "Correct"],
          [OUTCOME_COLORS.partial, "Partly correct"],
          [OUTCOME_COLORS.incorrect, "Incorrect"],
          [OUTCOME_COLORS.unattempted, isTest ? "Not attempted" : "Not checked yet"],
          [OUTCOME_COLORS.cancelled, "Cancelled question"],
        ];

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-[color-mix(in_oklab,var(--bg-elevated)_92%,transparent)] backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-2.5">
          <div>
            <div className="text-xs text-muted">
              {chapter
                ? "JEE Advanced chapter practice"
                : isTest
                  ? submitted
                    ? "Test result"
                    : "Test mode"
                  : "Practice mode"}
            </div>
            <div className="font-semibold">{paper.title}</div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isTest && !submitted ? <Timer endsAt={test!.endsAt} onExpire={submit} /> : null}
            {/* .btn sets display itself, so the wrapper hides it on wide screens. */}
            <div className="lg:hidden">
              <button
                type="button"
                className="btn btn-secondary text-sm"
                aria-expanded={showPalette}
                onClick={() => setShowPalette((v) => !v)}
              >
                Questions
              </button>
            </div>
            {isTest && !submitted ? (
              <button type="button" className="btn btn-primary text-sm" disabled={busy} onClick={() => setConfirm("submit")}>
                {busy ? "Submitting…" : "Submit"}
              </button>
            ) : null}
            <button type="button" className="btn btn-ghost text-sm" onClick={() => router.push(chapter ? `/${exam}/chapters` : `/${exam}/${id}`)}>
              Exit
            </button>
          </div>
        </div>
      </header>

      {confirm ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="panel w-full max-w-md rounded-xl p-5" role="dialog" aria-modal="true">
            <h2 className="font-[family-name:var(--font-source-serif)] text-xl font-semibold">
              {confirm === "submit" ? "Submit test?" : isTest ? "Take this test again?" : "Start again?"}
            </h2>
            <p className="mt-2 text-sm text-muted">
              {confirm === "submit"
                ? `You answered ${answeredCount} of ${paper.questions.length} questions. You cannot change answers after you submit.`
                : `Your saved answers for this ${chapter ? "chapter" : "paper"} will be cleared.`}
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className="btn btn-ghost" onClick={() => setConfirm(null)}>
                Cancel
              </button>
              <button type="button" className="btn btn-primary" onClick={confirm === "submit" ? submit : restart}>
                {confirm === "submit" ? "Submit" : "Clear and start"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <div className="mx-auto grid max-w-7xl gap-4 px-4 py-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <main className="min-w-0 space-y-4">
          {submitted && report ? (
            <section className="panel rounded-xl p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-sm text-muted">Your score</h1>
                  <div className="font-[family-name:var(--font-source-serif)] text-4xl font-semibold">
                    {report.marks} <span className="text-xl text-muted">/ {report.total}</span>
                  </div>
                </div>
                <button type="button" className="btn btn-secondary text-sm" onClick={() => setConfirm("reset")}>
                  Take it again
                </button>
              </div>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[30rem] text-left text-sm">
                  <thead className="text-muted">
                    <tr>
                      {["Subject", "Marks", "Correct", "Partly correct", "Incorrect", "Not attempted"].map((h) => (
                        <th key={h} className="border-b border-border py-2 pr-3 font-medium">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {report.subjects.map((s) => (
                      <tr key={s.subject}>
                        <td className="py-2 pr-3 font-medium">{label(s.subject)}</td>
                        <td className="py-2 pr-3">
                          {s.marks} / {s.total}
                        </td>
                        <td className="py-2 pr-3">{s.correct}</td>
                        <td className="py-2 pr-3">{s.partial}</td>
                        <td className="py-2 pr-3">{s.incorrect}</td>
                        <td className="py-2 pr-3">{s.unattempted}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-3 text-sm text-muted">
                Open any question below or in the question list to see its answer and solution.
              </p>
            </section>
          ) : null}
          {submitted && !report ? <p className="text-muted">Loading your result…</p> : null}

          <div ref={topRef} className="flex scroll-mt-36 flex-wrap gap-2">
            {chapter ? <ChapterFilter questions={paper.questions} filter={filter} onChange={applyFilter} /> : null}
            {(chapter ? [] : subjects).map(([subject, list]) => (
              <button
                key={subject}
                type="button"
                className={clsx("btn text-sm", q.subject === subject ? "btn-primary" : "btn-ghost")}
                onClick={() => go(list[0]!)}
              >
                {label(subject)} <span className="font-normal opacity-80">({list.length})</span>
              </button>
            ))}
          </div>

          {shown.length ? (
            <AdvancedQuestionView
              key={q.id}
              question={q}
              passage={passage}
              response={response}
              onChange={setResponse}
              result={result}
              number={chapter ? index + 1 : undefined}
              source={chapter ? `JEE Advanced ${paperName(q.paperId!)}, Q${q.number}` : undefined}
            />
          ) : (
            <div className="panel rounded-xl p-5">
              <p>No question matches these filters.</p>
              <button type="button" className="btn btn-secondary mt-3" onClick={() => applyFilter(NO_FILTER)}>
                Show all questions
              </button>
            </div>
          )}

          {error ? (
            <p className="text-sm text-danger" role="alert">
              {error}
            </p>
          ) : null}

          <div className={clsx("flex flex-wrap gap-2 pb-6", !shown.length && "hidden")}>
            <button type="button" className="btn btn-secondary" disabled={previous == null} onClick={() => go(previous!)}>
              Previous
            </button>
            {!isTest && !result && q.type === "descriptive" ? (
              <button type="button" className="btn btn-primary" disabled={busy} onClick={() => check(q.id, q.paperId || id, {})}>
                Show model answer
              </button>
            ) : null}
            {!isTest && !result && q.type !== "descriptive" ? (
              <>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={busy || !isAnswered(response)}
                  onClick={() => check(q.id, q.paperId || id, response)}
                >
                  Check answer
                </button>
                <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => check(q.id, q.paperId || id, {})}>
                  Show solution
                </button>
              </>
            ) : null}
            {!isTest && result && q.type !== "descriptive" ? (
              <button type="button" className="btn btn-ghost" onClick={resetQuestion}>
                Try again
              </button>
            ) : null}
            {isTest && !submitted ? (
              <>
                <button type="button" className="btn btn-ghost" onClick={markAndNext}>
                  {test!.marked[q.id] ? "Remove review mark" : "Mark for review and next"}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  disabled={!isAnswered(response)}
                  onClick={() => setResponse({})}
                >
                  Clear answer
                </button>
              </>
            ) : null}
            <button
              type="button"
              className={clsx("btn", isTest || result ? "btn-primary" : "btn-secondary")}
              disabled={next == null}
              onClick={() => go(next!)}
            >
              Next
            </button>
          </div>
        </main>

        <aside className={clsx("space-y-3 max-lg:order-first", !showPalette && "max-lg:hidden")}>
          <div className="panel space-y-4 rounded-xl p-3 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
            <div className="text-sm text-muted">
              {isTest
                ? `${answeredCount} of ${paper.questions.length} answered`
                : `${checkedCount} of ${paper.questions.length} checked`}
            </div>
            {subjects.map(([subject, list]) => (
              <div key={subject}>
                {chapter ? null : <div className="mb-2 text-sm font-semibold">{label(subject)}</div>}
                <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-10 lg:grid-cols-6">
                  {(filtered || list).map((i) => {
                    const x = paper.questions[i]!;
                    const plain = colour(x.id) === PALETTE_COLORS.not_visited;
                    return (
                      <button
                        key={x.id}
                        type="button"
                        aria-label={chapter ? `Question ${i + 1}` : `${label(subject)} question ${x.number}`}
                        aria-current={i === index}
                        onClick={() => go(i)}
                        className={clsx(
                          "h-9 rounded-md text-sm font-semibold",
                          plain ? "text-fg" : "text-white",
                          i === index && "ring-2 ring-brand ring-offset-1 ring-offset-elevated",
                        )}
                        style={{ background: colour(x.id) }}
                      >
                        {chapter ? i + 1 : x.number}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            <ul className="space-y-1 border-t border-border pt-3 text-xs text-muted">
              {legend.map(([bg, text]) => (
                <li key={text} className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-sm" style={{ background: bg }} />
                  {text}
                </li>
              ))}
            </ul>
            {!isTest && checkedCount ? (
              <button type="button" className="btn btn-ghost w-full text-sm" onClick={() => setConfirm("reset")}>
                Clear this practice
              </button>
            ) : null}
          </div>
        </aside>
      </div>
    </div>
  );
}

function ChapterFilter({
  questions,
  filter,
  onChange,
}: {
  questions: AdvancedPublicQuestion[];
  filter: Filter;
  onChange: (next: Filter) => void;
}) {
  const years = [...new Set(questions.map(yearOf))];
  const types = [...new Set(questions.map((q) => q.type))];
  const fields: Array<[keyof Filter, string, Array<[string, string]>]> = [
    ["year", "Year", [["", "All years"], ...years.map((y): [string, string] => [y, y])]],
    ["type", "Question type", [["", "All question types"], ...types.map((t): [string, string] => [t, TYPE_LABEL[t]])]],
    [
      "status",
      "Progress",
      [
        ["", "All questions"],
        ["new", "Not checked yet"],
        ["wrong", "Incorrect or partly correct"],
      ],
    ],
  ];
  return fields.map(([key, name, options]) => (
    <select
      key={key}
      aria-label={name}
      value={filter[key]}
      onChange={(e) => onChange({ ...filter, [key]: e.target.value })}
      className="h-10 max-w-full rounded-md border border-border bg-elevated px-3 text-sm"
    >
      {options.map(([value, text]) => (
        <option key={value} value={value}>
          {text}
        </option>
      ))}
    </select>
  ));
}
