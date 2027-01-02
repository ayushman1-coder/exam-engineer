"use client";

import clsx from "clsx";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BookmarkButton } from "@/components/BookmarkButton";
import { ReportLink } from "@/components/ReportLink";
import { QuestionTime, ResultSummary, typicalSeconds, type ResultItem } from "@/components/ResultSummary";
import { ExamFrame, SubjectButtons, useArrowKeys } from "@/components/ExamFrame";
import { AdvancedQuestionView } from "./AdvancedQuestionView";
import { PALETTE_COLORS, PALETTE_LEGEND, PaletteLegend, QuestionPalette, ReviewFlag } from "@/components/QuestionPalette";
import { Timer } from "@/components/Timer";
import { Dialog } from "@/components/ui/Dialog";
import { Loading } from "@/components/ui/Loading";
import {
  loadPractice,
  loadTest,
  loadTestLog,
  logTest,
  savePractice,
  saveTest,
  tallyOf,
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
import { isDeviceBookmarked, setDeviceBookmark } from "@/lib/attempt-state";
import { apiGet, apiSend } from "@/lib/client-api";
import { logAnswers } from "@/lib/day-log";
import { loadCustomSet } from "@/lib/custom-sets";
import { subjectLabel as label } from "@/lib/labels";
import { useQuestionTimes } from "@/lib/use-question-times";
import { useQuestionStats } from "@/lib/use-question-stats";
import { useReview } from "@/lib/use-review";

type Mode = "practice" | "test";
/** Which section the paper belongs to. NEET, BITSAT and NDA papers and custom tests use the same player. */
export type Exam = "advanced" | "neet" | "bitsat" | "nda" | "ssc" | "custom";
const EXAM_NAME: Record<Exam, string> = {
  advanced: "JEE Advanced",
  neet: "NEET",
  bitsat: "BITSAT",
  nda: "NDA",
  ssc: "SSC",
  custom: "Custom test",
};

/** What the player shows: one paper, or one chapter with questions from many papers. */
type QuestionSet = Pick<AdvancedPublicPaper, "passages" | "questions"> & {
  title: string;
  durationSeconds: number;
};

type Filter = { year: string; type: string; status: string };
const NO_FILTER: Filter = { year: "", type: "", status: "" };

/** "2025-paper-1" → "2025 Paper 1" */
const paperName = (paperId: string) => paperId.replace("-paper-", " Paper ");
const NO_YEAR = "practice";
// Paper ids carry the year: "2026-paper-2", "neet-2016-phase-1". Original practice papers have none.
const yearOf = (q: AdvancedPublicQuestion) => (q.paperId || "").match(/\d{4}/)?.[0] || NO_YEAR;

const OUTCOME_COLORS: Record<AdvancedOutcome, string> = {
  correct: "var(--palette-answered)",
  partial: "var(--warn)",
  incorrect: "var(--palette-not-answered)",
  unattempted: "var(--palette-not-visited)",
  cancelled: "var(--palette-answered-marked)",
};

const isAnswered = (r?: AdvancedResponse) => Boolean(r && (r.options?.length || r.value || r.matches));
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
  if (exam === "custom") {
    const set = loadCustomSet(id);
    if (!set) {
      throw new Error("This custom test is not saved in this browser. If you made it on another device, move your progress on the “Your data” page");
    }
    const body = await apiSend<Pick<QuestionSet, "passages" | "questions">>("/api/custom/questions", "POST", { ids: set.ids });
    return { ...body, title: set.title, durationSeconds: set.seconds };
  }
  if (chapter) {
    const { chapter: c } = await apiGet<{ chapter: AdvancedPublicChapter }>(`/api/${exam}/chapters/${id}`);
    return { ...c, title: c.name, durationSeconds: 0 };
  }
  if (exam === "neet" || exam === "bitsat" || exam === "nda" || exam === "ssc") {
    const { paper: p } = await apiGet<{ paper: AdvancedPublicPaper & { title: string } }>(`/api/${exam}/papers/${id}`);
    return p;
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
  const custom = exam === "custom";
  // These sets are numbered from 1: their questions come from many papers.
  const renumber = chapter || custom;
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
  const [confirm, setConfirm] = useState<"submit" | "reset" | "finish" | null>(null);
  // Bookmarks live in the browser's storage: this draws the button again after a change.
  const [, setBookmarkChanges] = useState(0);
  const [showPalette, setShowPalette] = useState(false);
  const submitting = useRef(false);
  const [reviewing, setReviewing] = useReview();
  // Practice answers counted for the site's averages in this visit: a second try is not counted again.
  const counted = useRef(new Set<string>());

  const shownId = paper?.questions[index]?.id;
  const {
    times,
    read: readTimes,
    clear: clearTimes,
  } = useQuestionTimes(
    `${mode}:${id}`,
    shownId,
    isTest ? Boolean(test && !test.submitted) : Boolean(shownId && !practice.checked[shownId]),
    isTest ? test?.endsAt : null,
  );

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
          if (!saved) clearTimes();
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
  }, [id, isTest, chapter, exam, clearTimes]);

  const raw = paper?.questions[index];
  const [lang, setLang] = useState<"en" | "hi">("en");
  useEffect(() => {
    try {
      if (localStorage.getItem("question-lang") === "hi") setLang("hi");
    } catch {
      /* storage can be blocked */
    }
  }, []);
  const chooseLang = (next: "en" | "hi") => {
    setLang(next);
    try {
      localStorage.setItem("question-lang", next);
    } catch {
      /* storage can be blocked */
    }
  };
  const hasHindi = useMemo(() => !!paper?.questions.some((x) => x.hi), [paper]);
  const q =
    raw && lang === "hi" && raw.hi
      ? {
          ...raw,
          stem: raw.hi.stem || raw.stem,
          options: raw.options.map((o, i) => ({ ...o, text: raw.hi!.options[i] ?? o.text })),
        }
      : raw;
  const submitted = Boolean(test?.submitted);
  const responses = isTest ? test?.responses || {} : practice.responses;
  const response = (q && responses[q.id]) || {};
  const result = q ? (isTest ? (submitted ? results[q.id] : null) : results[q.id]) : null;
  // The result has the summary first. Question by question is the analysis.
  const summary = submitted && !reviewing;
  const analysis = submitted && reviewing;
  const statIds = useMemo(
    () => (isTest ? (submitted && paper ? paper.questions.map((x) => x.id) : null) : raw && practice.checked[raw.id] ? [raw.id] : null),
    [isTest, submitted, paper, raw, practice.checked],
  );
  const stats = useQuestionStats(statIds);
  const items = useMemo<ResultItem[]>(
    () =>
      isTest && submitted && report && paper
        ? paper.questions.map((x, i) => ({
            id: x.id,
            number: renumber ? i + 1 : x.number,
            subject: x.subject,
            outcome: results[x.id]?.outcome || "unattempted",
          }))
        : [],
    [isTest, submitted, report, paper, results, renumber],
  );

  useEffect(() => {
    if (paper && test) saveTest(id, { ...test, current: paper.questions[index]?.id });
  }, [id, paper, test, index]);
  useEffect(() => {
    if (paper && !isTest) savePractice(id, { ...practice, current: paper.questions[index]?.id }, paper.questions);
  }, [id, paper, isTest, practice, index]);

  const loadReport = useCallback(
    async (state: TestState, more: { count?: boolean; seconds?: Record<string, number> } = {}) => {
      const { result: marked } = await apiSend<{ result: AdvancedSubmitResult }>(
        exam === "custom" ? "/api/custom/submit" : `/api/${exam}/papers/${id}/submit`,
        "POST",
        { responses: state.responses, ids: exam === "custom" ? loadCustomSet(id)?.ids : undefined, ...more },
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
    async (questionId: string, paperId: string, answer: AdvancedResponse, isNew = true) => {
      setBusy(true);
      setError(null);
      try {
        const { result: checked } = await apiSend<{ result: AdvancedResult }>(
          exam === "custom" ? "/api/custom/check" : `/api/${exam}/papers/${paperId}/check`,
          "POST",
          {
            questionId,
            response: answer,
            count: isNew && isAnswered(answer) && !counted.current.has(questionId),
            seconds: { [questionId]: readTimes()[questionId] || 0 },
          },
        );
        if (isNew) counted.current.add(questionId);
        setResults((all) => ({ ...all, [questionId]: checked }));
        if (isNew) logAnswers(1);
        setPractice((p) => ({ ...p, checked: { ...p.checked, [questionId]: checked.outcome } }));
      } catch (e) {
        setError(errorText(e));
      } finally {
        setBusy(false);
      }
    },
    [exam, readTimes],
  );

  // Practice: a question checked earlier shows its solution again.
  const needsSolution = Boolean(!isTest && q && practice.checked[q.id] && !results[q.id]);
  useEffect(() => {
    if (needsSolution && q) void check(q.id, q.paperId || id, practice.responses[q.id] || {}, false);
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
    window.scrollTo({ top: 0 });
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
      // Only the first try of a paper counts in the averages: later ones already know the answers.
      const marked = await loadReport(test, { count: !loadTestLog().some((t) => t.id === id), seconds: readTimes() });
      logAnswers(Object.keys(test.responses).length);
      const at = new Date().toISOString();
      if (paper) {
        const outcomes = Object.fromEntries(Object.entries(marked.results).map(([x, r]) => [x, r.outcome]));
        logTest({ id, title: paper.title, at, marks: marked.marks, total: marked.total, by: tallyOf(paper.questions, outcomes) });
      }
      setTest({
        ...test,
        submitted: {
          at,
          marks: marked.marks,
          total: marked.total,
          wrong: Object.entries(marked.results).flatMap(([x, r]) => (r.outcome === "incorrect" || r.outcome === "partial" ? [x] : [])),
          right: Object.entries(marked.results).flatMap(([x, r]) => (r.outcome === "correct" ? [x] : [])),
        },
      });
      setReviewing(false);
    } catch (e) {
      setError(`${errorText(e)}. Your answers are saved. Press Submit again.`);
    } finally {
      setBusy(false);
      submitting.current = false;
    }
  }, [test, loadReport, paper, id, readTimes, setReviewing]);

  function restart() {
    setConfirm(null);
    setResults({});
    setReport(null);
    setError(null);
    setIndex(0);
    clearTimes();
    if (!paper) return;
    setReviewing(false);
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

  useArrowKeys(
    () => !summary && previous != null && go(previous),
    () => !summary && next != null && go(next),
  );

  if (error && !paper) {
    return (
      <div className="mx-auto max-w-xl p-6">
        <h1>These questions could not be opened</h1>
        <p className="mt-2">{error}.</p>
        <Link href={custom ? "/custom-test" : chapter ? `/${exam}/chapters` : `/${exam}`} className="btn btn-primary mt-5">
          {custom ? "Build a custom test" : chapter ? `All ${EXAM_NAME[exam]} chapters` : `All ${EXAM_NAME[exam]} papers`}
        </Link>
      </div>
    );
  }
  if (!paper || !q || (isTest && !test)) {
    return (
      <div className="p-6">
        <Loading label="Loading questions" />
      </div>
    );
  }

  const source = chapter && exam === "advanced" ? `JEE Advanced ${paperName(q.paperId!)}, question ${q.number}` : q.source;
  const bookmarked = isDeviceBookmarked(q.id);
  const toggleBookmark = () => {
    const saved = setDeviceBookmark(
      { id: q.id, subject_id: q.subject, stem_latex: raw!.stem, source: source || `${paper.title}, question ${q.number}` },
      !bookmarked,
    );
    if (!saved && !bookmarked) setError("The bookmark was not saved. Your browser is blocking storage for this site");
    setBookmarkChanges((n) => n + 1);
  };
  const outcomes = Object.values(practice.checked);
  const rightCount = outcomes.filter((o) => o === "correct").length;
  const answeredCount = paper.questions.filter((x) => isAnswered(responses[x.id])).length;
  const checkedCount = Object.keys(practice.checked).length;
  const basePassage = q.passageId ? paper.passages[q.passageId] : null;
  const passage =
    basePassage && lang === "hi" && (raw?.hi?.passage || basePassage.textHi)
      ? { ...basePassage, text: raw?.hi?.passage || basePassage.textHi! }
      : basePassage;
  const written = q.type === "descriptive";
  // Review marks stay visible after the test is submitted.
  const flaggedIds = isTest && submitted ? paper.questions.filter((x) => test?.marked[x.id]).map((x) => x.id) : [];
  const flaggedAnswered = flaggedIds.filter((x) => isAnswered(responses[x])).length;
  const legend =
    isTest && !submitted
      ? PALETTE_LEGEND.map((row) => ({ colour: PALETTE_COLORS[row.status]!, label: row.label }))
      : [
          { colour: OUTCOME_COLORS.correct, label: "Correct" },
          { colour: OUTCOME_COLORS.partial, label: "Partly correct" },
          { colour: OUTCOME_COLORS.incorrect, label: "Incorrect" },
          { colour: OUTCOME_COLORS.cancelled, label: "Cancelled" },
          { colour: OUTCOME_COLORS.unattempted, label: isTest ? "Not attempted" : "Not checked yet" },
          ...(isTest && flaggedIds.length ? [{ colour: "", label: "Marked for review", flag: true }] : []),
        ];

  const palette = (
    <>
      <p className="font-semibold">
        {isTest
          ? `${answeredCount} of ${paper.questions.length} answered`
          : `${checkedCount} of ${paper.questions.length} checked`}
      </p>
      {flaggedIds.length ? (
        <p className="text-sm text-muted">
          {flaggedIds.length} marked for review: {flaggedAnswered} answered, {flaggedIds.length - flaggedAnswered} not answered
        </p>
      ) : null}
      <PaletteLegend rows={legend} />
      <QuestionPalette
        onPick={(key) => {
          go(Number(key));
          if (submitted) setReviewing(true);
        }}
        groups={(chapter
          ? // One list: a NEET chapter mixes "biology" (older papers) with "botany" or "zoology".
            ([["", paper.questions.map((_, i) => i)]] as Array<[string, number[]]>)
          : subjects
        ).map(([subject, list]) => ({
          label: chapter ? undefined : label(subject),
          items: (filtered || list).map((i) => {
            const x = paper.questions[i]!;
            const n = renumber ? i + 1 : x.number;
            return {
              key: String(i),
              text: n,
              name: chapter ? `Question ${n}` : `${label(subject)} question ${n}`,
              colour: colour(x.id),
              current: !summary && i === index,
              flagged: isTest && submitted && Boolean(test?.marked[x.id]),
            };
          }),
        }))}
      />
      {!isTest && checkedCount ? (
        <button
          type="button"
          className="btn btn-secondary w-full"
          onClick={() => {
            setShowPalette(false);
            setConfirm("reset");
          }}
        >
          Clear this practice
        </button>
      ) : null}
    </>
  );

  const leave = () => router.push(custom ? "/custom-test" : chapter ? `/${exam}/chapters` : `/${exam}/${id}`);

  const languages = hasHindi ? (
    <div role="group" aria-label="Language of the question" className="flex shrink-0 gap-1">
      {(
        [
          ["en", "English", "EN"],
          ["hi", "हिंदी", "हि"],
        ] as const
      ).map(([key, text, short]) => (
        <button key={key} type="button" lang={key} className="chip" data-tone="ssc" aria-label={text} aria-pressed={lang === key} onClick={() => chooseLang(key)}>
          <span className="max-sm:hidden">{text}</span>
          <span className="sm:hidden">{short}</span>
        </button>
      ))}
    </div>
  ) : null;

  const nextButton = (primary: boolean) => (
    <button
      type="button"
      className={clsx("btn ml-auto", primary ? "btn-primary" : "btn-secondary")}
      disabled={next == null}
      onClick={() => go(next!)}
    >
      Next <ArrowRight aria-hidden size={18} className="max-sm:hidden" />
    </button>
  );

  return (
    <>
      <ExamFrame
        title={paper.title}
        tone={q.subject}
        kind={
          chapter ? `${EXAM_NAME[exam]} chapter practice` : isTest ? (analysis ? "Test analysis" : submitted ? "Test result" : "Timed test") : "Practice"
        }
        position={summary ? `${paper.questions.length} questions` : `${index + 1} of ${paper.questions.length}`}
        timer={isTest && !submitted ? <Timer endsAt={test!.endsAt} onExpire={submit} /> : null}
        headerAction={
          isTest && !submitted ? (
            <button
              type="button"
              className="btn btn-primary px-3 sm:px-4"
              disabled={busy}
              onClick={() => setConfirm("submit")}
            >
              Submit
            </button>
          ) : analysis ? (
            <button type="button" className="btn btn-secondary px-3 sm:px-4" onClick={() => setReviewing(false)}>
              Summary
            </button>
          ) : !isTest ? (
            <button type="button" className="btn btn-secondary px-3 sm:px-4" onClick={() => setConfirm("finish")}>
              Finish
            </button>
          ) : null
        }
        onExit={leave}
        sections={
          summary ? null : (
            <div className="flex items-center justify-between gap-3">
              <div className={clsx("min-w-0 flex-1", hasHindi && "overflow-hidden [mask-image:linear-gradient(to_right,#000_calc(100%-1.5rem),transparent)]")}>
                {chapter ? (
                  <div className="flex flex-wrap gap-2">
                    <ChapterFilter questions={paper.questions} filter={filter} onChange={applyFilter} />
                  </div>
                ) : (
                  <SubjectButtons
                    onPick={(key) => go(subjects.find(([s]) => s === key)![1][0]!)}
                    items={subjects.map(([subject, list]) => ({
                      key: subject,
                      label: label(subject),
                      count: list.length,
                      active: q.subject === subject,
                    }))}
                  />
                )}
              </div>
              {languages}
            </div>
          )
        }
        palette={palette}
        paletteOpen={showPalette}
        onPaletteOpen={setShowPalette}
        actions={
          summary ? (
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setConfirm("reset")}>
                Take it again
              </button>
              <button
                type="button"
                className="btn btn-primary ml-auto"
                disabled={!report}
                onClick={() => {
                  go(0);
                  setReviewing(true);
                }}
              >
                Start analysis <ArrowRight aria-hidden size={18} />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="btn btn-secondary btn-icon"
                disabled={previous == null}
                onClick={() => go(previous!)}
                aria-label="Previous question"
              >
                <ArrowLeft aria-hidden size={20} />
              </button>
              {isTest && !submitted ? (
                <>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    aria-label={test!.marked[q.id] ? "Remove the review mark" : "Mark for review"}
                    onClick={markAndNext}
                  >
                    {test!.marked[q.id] ? "Unmark" : <>Mark <span className="max-sm:hidden">for review</span></>}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    aria-label="Clear answer"
                    disabled={!isAnswered(response)}
                    onClick={() => setResponse({})}
                  >
                    Clear <span className="max-sm:hidden">answer</span>
                  </button>
                  {nextButton(true)}
                </>
              ) : isTest || result ? (
                <>
                  {!isTest && !written ? (
                    <button type="button" className="btn btn-ghost" onClick={resetQuestion}>
                      Try again
                    </button>
                  ) : null}
                  {nextButton(true)}
                </>
              ) : (
                <>
                  {written ? (
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={busy}
                      onClick={() => check(q.id, q.paperId || id, {})}
                    >
                      Show model answer
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="btn btn-primary max-sm:flex-1"
                        disabled={busy || !isAnswered(response)}
                        onClick={() => check(q.id, q.paperId || id, response)}
                      >
                        Check answer
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        aria-label="Show solution"
                        disabled={busy}
                        onClick={() => check(q.id, q.paperId || id, {})}
                      >
                        <span className="max-sm:hidden">Show solution</span>
                        <span className="sm:hidden">Solution</span>
                      </button>
                    </>
                  )}
                  {nextButton(false)}
                </>
              )}
            </>
          )
        }
      >
        {summary && report ? (
          <ResultSummary
            rows={report.subjects}
            items={items}
            times={times}
            stats={stats}
            onOpen={(i) => {
              go(i);
              setReviewing(true);
            }}
          />
        ) : null}
        {submitted && !report ? <Loading label="Loading your result" rows={2} /> : null}

        {result ? (
          <QuestionTime
            seconds={times[q.id]}
            typical={analysis ? typicalSeconds(items, times, q.subject) : undefined}
            stats={stats?.[q.id]}
          />
        ) : null}
        {analysis && test?.marked[q.id] ? (
          <p className="flex items-center gap-2 text-sm font-medium">
            <ReviewFlag />
            You marked this question for review{isAnswered(responses[q.id]) ? " and answered it" : " and left it unanswered"}.
          </p>
        ) : null}
        {summary ? null : shown.length ? (
          <AdvancedQuestionView
            key={q.id}
            question={q}
            passage={passage}
            response={response}
            onChange={setResponse}
            result={result}
            number={renumber ? index + 1 : undefined}
            source={source}
            tools={
              <>
                <BookmarkButton on={bookmarked} onToggle={toggleBookmark} />
                <ReportLink questionId={q.id} where={source || `${paper.title}, question ${q.number}`} />
              </>
            }
          />
        ) : (
          <div className="panel rounded-xl p-5">
            <p>No question matches these filters.</p>
            <button type="button" className="btn btn-primary mt-4" onClick={() => applyFilter(NO_FILTER)}>
              Show all questions
            </button>
          </div>
        )}

        {error ? (
          <p className="text-danger" role="alert">
            {error}
          </p>
        ) : null}
      </ExamFrame>

      <Dialog
        open={confirm != null}
        onClose={() => setConfirm(null)}
        title={confirm === "submit" ? "Submit test?" : confirm === "finish" ? "Finish practice?" : isTest ? "Take this test again?" : "Clear this practice?"}
      >
        <p className="mt-2">
          {confirm === "submit"
            ? `You answered ${answeredCount} of ${paper.questions.length} questions. You cannot change answers after you submit.`
            : confirm === "finish"
              ? checkedCount
                ? `You checked ${checkedCount} of ${paper.questions.length} questions, and ${rightCount} ${rightCount === 1 ? "was" : "were"} correct. Your answers stay saved, so you can go on from here later.`
                : "You have not checked an answer yet. You can come back to these questions at any time."
              : `Your saved answers for this ${chapter ? "chapter" : custom ? "test" : "paper"} will be removed.`}
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={() => setConfirm(null)}>
            {confirm === "finish" || confirm === "submit" ? "Keep going" : "Cancel"}
          </button>
          <button type="button" className="btn btn-primary" onClick={confirm === "submit" ? submit : confirm === "finish" ? leave : restart}>
            {confirm === "submit" ? "Submit test" : confirm === "finish" ? "Finish practice" : isTest ? "Start again" : "Clear answers"}
          </button>
        </div>
      </Dialog>
    </>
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
    ["year", "Year", [["", "All years"], ...years.map((y): [string, string] => [y, y === NO_YEAR ? "Practice papers" : y])]],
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
      className="field w-auto max-w-full"
    >
      {options.map(([value, text]) => (
        <option key={value} value={value}>
          {text}
        </option>
      ))}
    </select>
  ));
}
