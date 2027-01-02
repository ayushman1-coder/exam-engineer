"use client";

import clsx from "clsx";
import { ArrowLeft, ArrowRight, Download, Flag } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { BookmarkButton } from "@/components/BookmarkButton";
import { ExamFrame, SubjectButtons, useArrowKeys } from "@/components/ExamFrame";
import { MathText } from "@/components/MathText";
import { OptionList } from "@/components/OptionList";
import { QuestionCard } from "@/components/QuestionCard";
import { PALETTE_COLORS, PALETTE_LEGEND, PaletteLegend, QuestionPalette } from "@/components/QuestionPalette";
import { ReportDialog } from "@/components/ReportDialog";
import { ReportLink } from "@/components/ReportLink";
import { QuestionTime, ResultSummary, typicalSeconds, type ResultItem } from "@/components/ResultSummary";
import type { ScoreRow } from "@/components/ScoreBoard";
import { Tick } from "@/components/Tick";
import { Timer } from "@/components/Timer";
import { Dialog } from "@/components/ui/Dialog";
import { Loading } from "@/components/ui/Loading";
import {
  isDeviceBookmarked,
  loadAttemptState,
  rememberAttemptResponse,
  rememberSubjects,
  setDeviceBookmark,
} from "@/lib/attempt-state";
import { logAnswers } from "@/lib/day-log";
import { subjectLabel } from "@/lib/labels";
import { downloadAttemptPdf } from "@/lib/pdf-report";
import { sumTimes } from "@/lib/question-times";
import { useQuestionStats } from "@/lib/use-question-stats";
import { useQuestionTimes } from "@/lib/use-question-times";
import { useReview } from "@/lib/use-review";

type AttemptQuestion = {
  id: string;
  question_id: string;
  position: number;
  selected_option: string | null;
  numerical_value: number | null;
  is_correct: boolean | null;
  status: string;
  active_seconds: number;
  question?: any;
};

export default function AttemptClient() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [data, setData] = useState<any>(null);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [numerical, setNumerical] = useState("");
  const [feedback, setFeedback] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  // Bookmarks live in the browser's storage: this draws the button again after a change.
  const [, setBookmarkChanges] = useState(0);
  const startedRef = useRef(0);
  const currentIdRef = useRef<string | null>(null);
  const submittingRef = useRef(false);
  const [reviewing, setReviewing] = useReview();

  const reload = useCallback(async () => {
    const state = loadAttemptState(id);
    const res = state
      ? await fetch(`/api/attempts/${id}`, {
          method: "POST",
          credentials: "include",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ state }),
        })
      : await fetch(`/api/attempts/${id}`, { credentials: "include" });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || "Failed to load attempt");
    rememberAttemptResponse(id, json);
    rememberSubjects((json.items || []).map((i: any) => [i.question?.id, i.question?.subject_id]));
    setData(json);
    return json;
  }, [id]);

  useEffect(() => {
    reload().catch((e) => setError(String(e.message || e)));
  }, [reload]);

  const questions: AttemptQuestion[] = (data?.items || []).map((item: any) => ({
    id:
      item.response?.position != null
        ? `${item.question.id}:${item.response.position}`
        : item.question.id,
    question_id: item.question.id,
    position: item.response?.position ?? 0,
    selected_option: item.response?.selectedOption ?? null,
    numerical_value: item.response?.numericalValue ?? null,
    is_correct: item.response?.isCorrect ?? null,
    status: item.response?.status ?? "not_visited",
    active_seconds: item.response?.activeSeconds ?? 0,
    question: item.question,
  }));
  const attempt = data?.attempt;
  const current = questions[index];
  const q = current?.question;
  const isTest = attempt?.mode === "test";
  const isPractice = attempt?.mode === "practice";
  const submitted = attempt?.status === "submitted" || attempt?.status === "expired";
  const answeredCurrent =
    current != null &&
    (current.is_correct != null ||
      (current.selected_option != null && current.selected_option !== "") ||
      current.numerical_value != null);
  const reveal =
    Boolean(data?.answersRevealed) ||
    submitted ||
    (isPractice && answeredCurrent);
  const practiceLocked = Boolean(isPractice && answeredCurrent && !submitted);
  const canCheckPractice =
    Boolean(isPractice && !submitted && !practiceLocked) &&
    (q?.type === "numerical" ? numerical.trim() !== "" : Boolean(selected));

  const { times: measured, read: readTimes } = useQuestionTimes(
    `attempt:${id}`,
    current?.question_id,
    Boolean(attempt && !submitted && !practiceLocked),
    isTest ? attempt?.expires_at : null,
  );
  // Sets from before the times were measured in the browser have the seconds that the server kept.
  const times = sumTimes(measured)
    ? measured
    : Object.fromEntries(questions.filter((x) => x.active_seconds).map((x) => [x.question_id, x.active_seconds]));
  const summary = submitted && !reviewing;
  const stats = useQuestionStats(
    submitted ? questions.map((x) => x.question_id) : practiceLocked && current ? [current.question_id] : null,
  );

  const markVisitedLocal = useCallback((questionIds: Array<string | null | undefined>) => {
    const ids = new Set(questionIds.filter(Boolean) as string[]);
    if (!ids.size) return;
    setData((prev: any) => {
      if (!prev?.items) return prev;
      let changed = false;
      const items = prev.items.map((item: any) => {
        if (!ids.has(item.question?.id)) return item;
        const status = item.response?.status ?? "not_visited";
        if (status !== "not_visited") return item;
        changed = true;
        return {
          ...item,
          response: {
            ...(item.response || {}),
            status: "not_answered",
          },
        };
      });
      return changed ? { ...prev, items } : prev;
    });
  }, []);

  useEffect(() => {
    if (!current) return;
    setSelected(current.selected_option);
    setNumerical(current.numerical_value != null ? String(current.numerical_value) : "");
    if (reveal) {
      setFeedback({
        isCorrect: current.is_correct,
        correctOption: q?.correct_option,
        correctValue: q?.correct_value,
        solution: q?.solution_latex,
      });
    } else {
      setFeedback(null);
    }
    startedRef.current = Date.now();
    currentIdRef.current = current.question_id;
  }, [current?.question_id, reveal, data]); // eslint-disable-line react-hooks/exhaustive-deps

  // Mark the open question as visited immediately (palette turns red without waiting to answer).
  useEffect(() => {
    if (!current || submitted || !attempt || attempt.status !== "in_progress") return;
    markVisitedLocal([current.question_id]);
    void fetch(`/api/attempts/${id}/navigate`, {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        previousQuestionId: null,
        nextQuestionId: current.question_id,
        activeSecondsDelta: 0,
        state: loadAttemptState(id),
      }),
    })
      .then((r) => r.json())
      .then((payload) => rememberAttemptResponse(id, payload))
      .catch(() => undefined);
  }, [current?.question_id, attempt?.id, attempt?.status, submitted, id, markVisitedLocal]); // eslint-disable-line react-hooks/exhaustive-deps

  async function flushTime(
    nextQuestionId?: string | null,
    previousQuestionId?: string | null,
    since = startedRef.current,
  ) {
    const prev =
      previousQuestionId !== undefined ? previousQuestionId : currentIdRef.current;
    if (!prev && !nextQuestionId) return;
    const seconds = Math.max(0, Math.round((Date.now() - since) / 1000));
    markVisitedLocal([prev, nextQuestionId]);
    const navRes = await fetch(`/api/attempts/${id}/navigate`, {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        previousQuestionId: prev,
        nextQuestionId: nextQuestionId ?? null,
        activeSecondsDelta: seconds,
        state: loadAttemptState(id),
      }),
    });
    rememberAttemptResponse(id, await navRes.json().catch(() => null));
    startedRef.current = Date.now();
  }

  async function jump(position: number) {
    const target = questions.find((x) => x.position === position);
    if (!target || target.position === current?.position) return;
    const previousId = currentIdRef.current;
    // Instant UI: switch question + paint visited colour before the network round-trip.
    markVisitedLocal([previousId, target.question_id]);
    const since = startedRef.current;
    currentIdRef.current = target.question_id;
    startedRef.current = Date.now();
    setIndex(questions.findIndex((x) => x.position === position));
    void flushTime(target.question_id, previousId, since).catch(() => undefined);
  }

  async function saveAnswer(
    extra: { markForReview?: boolean; clear?: boolean; andNext?: boolean } = {},
  ): Promise<boolean> {
    if (!current || !q || submitted) return false;
    setBusy(true);
    setError(null);
    const seconds = Math.max(0, Math.round((Date.now() - startedRef.current) / 1000));
    const body: Record<string, unknown> = {
      questionId: current.question_id,
      activeSecondsDelta: seconds,
      state: loadAttemptState(id),
      count: isPractice,
      seconds: isPractice ? { [current.question_id]: readTimes()[current.question_id] || 0 } : undefined,
    };
    if (!extra.clear && q.type === "numerical" && numerical !== "" && !Number.isFinite(Number(numerical))) {
      setBusy(false);
      setError("Enter a number, such as 12 or -0.5.");
      return false;
    }
    if (extra.clear) {
      body.selectedOption = null;
      body.numericalValue = null;
      body.markedForReview = false;
    } else {
      body.selectedOption = q.type === "numerical" ? null : selected;
      body.numericalValue =
        q.type === "numerical" ? (numerical === "" ? null : Number(numerical)) : null;
      // Explicit true/false so Save & Next clears a previous "marked for review" colour.
      body.markedForReview = Boolean(extra.markForReview);
    }
    try {
      const res = await fetch(`/api/attempts/${id}/answer`, {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Save failed");
      rememberAttemptResponse(id, json);
      if (isPractice) logAnswers(1);
      startedRef.current = Date.now();
      await reload();
    } catch (e) {
      setError(
        e instanceof TypeError
          ? "Your answer was not saved. Check your internet connection and try again."
          : `${e instanceof Error ? e.message : "Your answer was not saved"}. Please try again.`,
      );
      return false;
    } finally {
      setBusy(false);
    }
    if (extra.andNext && index < questions.length - 1) {
      const next = questions[index + 1];
      if (next) {
        markVisitedLocal([next.question_id]);
        currentIdRef.current = next.question_id;
        void fetch(`/api/attempts/${id}/navigate`, {
          method: "POST",
          credentials: "include",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            previousQuestionId: current.question_id,
            nextQuestionId: next.question_id,
            activeSecondsDelta: 0,
            state: loadAttemptState(id),
          }),
        }).catch(() => undefined);
      }
      setIndex((i) => i + 1);
      window.scrollTo({ top: 0 });
    }
    return true;
  }

  /** In a test, an answer that was chosen but not saved yet is kept before the question is left. */
  async function keepChoice() {
    if (!isTest || submitted || !current || !q) return;
    const changed =
      q.type === "numerical"
        ? numerical.trim() !== (current.numerical_value != null ? String(current.numerical_value) : "")
        : selected !== current.selected_option;
    if (changed) await saveAnswer({ markForReview: /marked/.test(current.status) });
  }

  async function submit(auto = false) {
    if (submittingRef.current || submitted) return;
    if (!auto && !confirmSubmit) {
      setConfirmSubmit(true);
      return;
    }
    submittingRef.current = true;
    setBusy(true);
    setConfirmSubmit(false);
    setError(null);
    try {
      await keepChoice();
      await flushTime(null);
      const res = await fetch(`/api/attempts/${id}/submit`, {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ state: loadAttemptState(id), count: true, seconds: readTimes() }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(`${json.error || "The set was not submitted"}. Your answers are saved. Please try again.`);
        return;
      }
      rememberAttemptResponse(id, json);
      if (isTest) logAnswers(questions.filter((x) => x.selected_option || x.numerical_value != null).length);
      await reload();
      setReviewing(false);
    } catch {
      setError("The set was not submitted. Your answers are saved. Check your internet connection and try again.");
    } finally {
      setBusy(false);
      submittingRef.current = false;
    }
  }

  // The timer calls the newest submit, which knows the answer that is on the screen.
  const submitRef = useRef(submit);
  useEffect(() => {
    submitRef.current = submit;
  });
  const onExpire = useCallback(() => void submitRef.current(true), []);

  async function toggleBookmark() {
    if (!q) return;
    const on = !bookmarked;
    if (!setDeviceBookmark(q, on) && on) {
      setError("The bookmark was not saved. Your browser is blocking storage for this site");
      return;
    }
    setBookmarkChanges((n) => n + 1);
    // Also kept on the server when it has a database.
    await fetch("/api/bookmarks", {
      method: on ? "POST" : "DELETE",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ questionId: q.id }),
    }).catch(() => undefined);
  }

  async function downloadPdf() {
    const state = loadAttemptState(id);
    const res = state
      ? await fetch(`/api/attempts/${id}/report`, {
          method: "POST",
          credentials: "include",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ state }),
        })
      : await fetch(`/api/attempts/${id}/report`, { credentials: "include" });
    const payload = await res.json();
    if (!res.ok) {
      setError(payload.error || "Report unavailable");
      return;
    }
    const r = payload.report;
    downloadAttemptPdf({
      title: r.title,
      startedAt: r.startedAt,
      submittedAt: r.submittedAt,
      durationSeconds: r.durationSeconds ?? r.totalActiveSeconds,
      totalMarks: r.summary?.totalMarks,
      marksObtained: r.summary?.marksObtained,
      correct: r.summary?.correctCount,
      incorrect: r.summary?.incorrectCount,
      unattempted: r.summary?.unattemptedCount,
      accuracy: r.summary?.accuracy,
      subjects: (r.bySubject || []).map((s: any) => ({
        subject: s.subjectId,
        correct: s.correct,
        incorrect: s.incorrect,
        unattempted: s.unattempted,
        marks: s.marks,
        timeSeconds: Math.round(
          questions.reduce((n, x) => n + (x.question?.subject_id === s.subjectId ? times[x.question_id] || 0 : 0), 0),
        ),
      })),
      questions: (r.questions || []).map((row: any) => ({
        position: row.position,
        subject: row.subjectId,
        chapter: row.chapterName,
        selected:
          row.selectedOption ?? (row.numericalValue != null ? String(row.numericalValue) : null),
        correctAnswer:
          row.correctOption ?? (row.correctValue != null ? String(row.correctValue) : null),
        result:
          row.isCorrect === true
            ? "Correct"
            : row.isCorrect === false
              ? "Incorrect"
              : "Unattempted",
        timeSeconds: Math.round(times[row.questionId] || 0),
        solution: null,
      })),
    });
  }

  const bookmarked = Boolean(q && (q.bookmarked || isDeviceBookmarked(q.id)));

  const go = (position: number) => {
    setPaletteOpen(false);
    void keepChoice().then(() => jump(position));
    window.scrollTo({ top: 0 });
  };
  useArrowKeys(
    () => !summary && index > 0 && !busy && go(index),
    () => !summary && index < questions.length - 1 && !busy && go(index + 2),
  );

  if (error && !data) {
    return (
      <div className="mx-auto max-w-xl p-6">
        <h1>This set could not be opened</h1>
        <p className="mt-2">
          {loadAttemptState(id) ? (
            "Check your internet connection, then open this page again. Your answers are still saved in this browser."
          ) : (
            <>
              It is not saved in this browser. The oldest sets are removed to save space. If you started it on another
              device, move your progress on the <Link href="/your-data" className="link">Your data</Link> page.
            </>
          )}
        </p>
        <Link href="/years" className="btn btn-primary mt-5">
          Choose a paper
        </Link>
      </div>
    );
  }
  if (!data || !current || !q) {
    return (
      <div className="p-6">
        <Loading label="Loading questions" />
      </div>
    );
  }

  const stemImages = (q.assets || [])
    .filter((a: any) => a.role === "stem_figure" || a.role === "figure" || a.role === "stem")
    .map((a: any, i: number) => ({
      url: a.url,
      // Practice attempts use position 1…N — don't show paper Q numbers in alt text.
      alt: a.alt && !/^figure for q\d+/i.test(String(a.alt)) ? a.alt : i === 0 ? "Figure" : `Figure ${i + 1}`,
    }));

  const sections = ["physics", "chemistry", "mathematics"]
    .map((key) => ({ key, items: questions.filter((x) => (x.question?.subject_id || "").toLowerCase() === key) }))
    .filter((s) => s.items.length > 0);
  const isDone = (x: AttemptQuestion) =>
    x.is_correct != null || (x.selected_option != null && x.selected_option !== "") || x.numerical_value != null;
  const doneCount = questions.filter(isDone).length;
  // Once answers are out, the list shows right and wrong instead of the exam states.
  const showsMarks = isPractice || submitted;
  const colourOf = (x: AttemptQuestion) =>
    showsMarks
      ? x.is_correct === true
        ? PALETTE_COLORS.answered!
        : x.is_correct === false
          ? PALETTE_COLORS.not_answered!
          : PALETTE_COLORS.not_visited!
      : PALETTE_COLORS[x.status] || PALETTE_COLORS.not_visited!;
  // Review marks stay visible once the test is submitted.
  const isFlagged = (x: AttemptQuestion) => Boolean(isTest && submitted && /marked/.test(x.status || ""));
  const flagged = questions.filter(isFlagged);
  const flaggedAnswered = flagged.filter(isDone).length;
  const legend = showsMarks
    ? [
        { colour: PALETTE_COLORS.answered!, label: "Correct" },
        { colour: PALETTE_COLORS.not_answered!, label: "Incorrect" },
        { colour: PALETTE_COLORS.not_visited!, label: submitted ? "Not attempted" : "Not checked yet" },
        ...(flagged.length ? [{ colour: "", label: "Marked for review", flag: true }] : []),
      ]
    : PALETTE_LEGEND.map((row) => ({ colour: PALETTE_COLORS[row.status]!, label: row.label }));

  const palette = (
    <>
      <p className="font-semibold">
        {doneCount} of {questions.length} {isPractice ? "checked" : "answered"}
      </p>
      {flagged.length ? (
        <p className="text-sm text-muted">
          {flagged.length} marked for review: {flaggedAnswered} answered, {flagged.length - flaggedAnswered} not answered
        </p>
      ) : null}
      <PaletteLegend rows={legend} />
      <QuestionPalette
        onPick={(key) => {
          go(Number(key));
          if (submitted) setReviewing(true);
        }}
        groups={(sections.length ? sections : [{ key: "", items: questions }]).map((section) => ({
          label: sections.length > 1 ? subjectLabel(section.key) : undefined,
          items: section.items.map((x) => ({
            key: String(x.position),
            text: x.position,
            name: `Question ${x.position}`,
            colour: colourOf(x),
            current: !summary && x.position === current.position,
            flagged: isFlagged(x),
          })),
        }))}
      />
    </>
  );

  const scoreRows: ScoreRow[] = sections.map((section) => {
    const n = (right: boolean | null) => section.items.filter((x) => x.is_correct === right).length;
    const own = (data.items || []).filter((x: any) => (x.question?.subject_id || "").toLowerCase() === section.key);
    return {
      subject: section.key,
      marks: own.reduce((sum: number, x: any) => sum + Number(x.response?.marksAwarded || 0), 0),
      total: own.reduce((sum: number, x: any) => sum + Number(x.question?.marks ?? 4), 0),
      correct: n(true),
      incorrect: n(false),
      unattempted: n(null),
    };
  });

  const results: ResultItem[] = questions.map((x) => ({
    id: x.question_id,
    number: x.position,
    subject: (x.question?.subject_id || "").toLowerCase(),
    outcome: x.is_correct === true ? "correct" : x.is_correct === false ? "incorrect" : "unattempted",
  }));

  const checked = Boolean(
    feedback && reveal && (current.selected_option != null || current.numerical_value != null || submitted),
  );
  const last = index >= questions.length - 1;
  const nextButton = (primary: boolean) => (
    <button
      type="button"
      className={clsx("btn ml-auto", primary ? "btn-primary" : "btn-secondary")}
      disabled={busy || last}
      onClick={() => go(current.position + 1)}
    >
      Next <ArrowRight aria-hidden size={18} className="max-sm:hidden" />
    </button>
  );

  return (
    <>
      <ExamFrame
        title={attempt.title}
        tone={q.subject_id}
        kind={submitted ? (summary ? "Result" : "Analysis") : isTest ? "Timed test" : "Practice"}
        position={summary ? `${questions.length} questions` : `${current.position} of ${questions.length}`}
        timer={isTest && !submitted ? <Timer endsAt={attempt.expires_at} onExpire={onExpire} /> : null}
        headerAction={
          submitted && reviewing ? (
            <button type="button" className="btn btn-secondary px-3 sm:px-4" onClick={() => setReviewing(false)}>
              Summary
            </button>
          ) : submitted ? (
            <button type="button" className="btn btn-secondary px-3" onClick={downloadPdf} aria-label="Download PDF report">
              <Download aria-hidden size={18} /> <span className="max-sm:hidden">PDF report</span>
            </button>
          ) : (
            <button
              type="button"
              className={clsx("btn px-3 sm:px-4", isTest ? "btn-primary" : "btn-secondary")}
              disabled={busy}
              onClick={() => submit(false)}
            >
              {isTest ? "Submit" : "Finish"}
            </button>
          )
        }
        onExit={() => router.push(attempt.paper_id ? `/papers/${attempt.paper_id}` : "/dashboard")}
        sections={
          summary ? null : (
            <SubjectButtons
              onPick={(key) => go(sections.find((s) => s.key === key)!.items[0]!.position)}
              items={sections.map((s) => ({
                key: s.key,
                label: subjectLabel(s.key),
                count: s.items.length,
                active: (q.subject_id || "").toLowerCase() === s.key,
              }))}
            />
          )
        }
        palette={palette}
        paletteOpen={paletteOpen}
        onPaletteOpen={setPaletteOpen}
        actions={
          summary ? (
            <button
              type="button"
              className="btn btn-primary ml-auto"
              onClick={() => {
                go(1);
                setReviewing(true);
              }}
            >
              Start analysis <ArrowRight aria-hidden size={18} />
            </button>
          ) : (
            <>
              <button
                type="button"
                className="btn btn-secondary btn-icon"
                disabled={busy || index === 0}
                onClick={() => go(current.position - 1)}
                aria-label="Previous question"
              >
                <ArrowLeft aria-hidden size={20} />
              </button>
              {submitted || practiceLocked ? (
                nextButton(true)
              ) : isPractice ? (
                <>
                  <button
                    type="button"
                    className="btn btn-primary max-sm:flex-1"
                    disabled={busy || !canCheckPractice}
                    onClick={() => saveAnswer({})}
                  >
                    Check answer
                  </button>
                  {nextButton(false)}
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={busy}
                    aria-label="Mark for review and go to the next question"
                    onClick={() => saveAnswer({ markForReview: true, andNext: true })}
                  >
                    Mark <span className="max-sm:hidden">for review</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    aria-label="Clear answer"
                    disabled={busy || (selected == null && numerical === "")}
                    onClick={() => saveAnswer({ clear: true })}
                  >
                    Clear <span className="max-sm:hidden">answer</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary ml-auto max-sm:flex-1"
                    disabled={busy}
                    onClick={() => saveAnswer({ andNext: true })}
                  >
                    {last ? "Save" : "Save and next"}
                  </button>
                </>
              )}
            </>
          )
        }
      >
        {summary ? (
          <ResultSummary
            rows={scoreRows}
            items={results}
            times={times}
            stats={stats}
            practice={isPractice}
            onOpen={(i) => {
              go(results[i]!.number);
              setReviewing(true);
            }}
          />
        ) : (
          <>
            {checked ? (
              <QuestionTime
                seconds={times[current.question_id]}
                typical={submitted ? typicalSeconds(results, times, (q.subject_id || "").toLowerCase()) : undefined}
                stats={stats?.[current.question_id]}
              />
            ) : null}
            <QuestionCard
              qNo={current.position}
              subject={q.subject_id}
              chapter={q.chapter_name}
              type={q.type}
              stem={q.stem_latex}
              images={stemImages}
              tools={
                <>
                  <BookmarkButton on={bookmarked} onToggle={toggleBookmark} />
                  {/* Stored reports need a database. Without one the report goes by email. */}
                  {data.state ? (
                    <ReportLink questionId={current.question_id} />
                  ) : (
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      aria-label="Report a mistake in this question"
                      title="Report a mistake"
                      onClick={() => setReportOpen(true)}
                    >
                      <Flag aria-hidden size={20} />
                    </button>
                  )}
                </>
              }
            />

            {q.type === "numerical" ? (
              <label className="panel block rounded-xl p-4 font-semibold sm:px-6">
                Your answer
                <input
                  value={numerical}
                  disabled={submitted || practiceLocked}
                  onChange={(e) => setNumerical(e.target.value.replace("−", "-").replace(/[^0-9.\-]/g, "").slice(0, 16))}
                  className="field mt-2 max-w-xs text-lg font-normal"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="Enter a number"
                />
              </label>
            ) : (
              <OptionList
                options={q.options || []}
                selected={selected}
                disabled={submitted || practiceLocked}
                onSelect={setSelected}
                revealCorrect={Boolean(feedback) && reveal && (current.selected_option != null || submitted)}
                correctOption={feedback?.correctOption}
              />
            )}

            {checked ? (
              <section className="panel rounded-xl p-4 sm:p-6" aria-live="polite">
                <h2
                  className={clsx(
                    "flex items-center gap-2 text-2xl",
                    feedback.isCorrect ? "text-ok" : feedback.isCorrect === false ? "text-danger" : undefined,
                  )}
                >
                  {feedback.isCorrect ? <Tick /> : null}
                  {feedback.isCorrect === true
                    ? "Correct"
                    : feedback.isCorrect === false
                      ? "Incorrect"
                      : feedback.correctOption || feedback.correctValue != null
                        ? "Not attempted"
                        : "No marks: this question was dropped"}
                </h2>
                {feedback.correctOption ? <p className="mt-1">Correct option: {feedback.correctOption}</p> : null}
                {feedback.correctValue != null ? <p className="mt-1">Correct answer: {feedback.correctValue}</p> : null}
                {feedback.solution ? (
                  <div className="mt-5">
                    <h3>Solution</h3>
                    <div className="mt-2 max-w-[78ch] scroll-x leading-7">
                      <MathText latex={feedback.solution} />
                    </div>
                  </div>
                ) : (
                  <p className="mt-2">A worked solution is not available for this question yet.</p>
                )}
              </section>
            ) : null}
          </>
        )}

        {error ? (
          <p className="text-danger" role="alert">
            {error}
          </p>
        ) : null}
      </ExamFrame>

      <Dialog
        open={confirmSubmit}
        onClose={() => setConfirmSubmit(false)}
        title={isPractice ? "Finish practice?" : "Submit test?"}
      >
        <p className="mt-2">
          {isPractice
            ? `You checked ${doneCount} of ${questions.length} questions. You can still read every solution afterwards.`
            : `You answered ${doneCount} of ${questions.length} questions. You cannot change answers after you submit.`}
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <button className="btn btn-ghost" type="button" onClick={() => setConfirmSubmit(false)}>
            Keep going
          </button>
          <button className="btn btn-primary" type="button" disabled={busy} onClick={() => submit(true)}>
            {isPractice ? "Finish practice" : "Submit test"}
          </button>
        </div>
      </Dialog>
      <ReportDialog open={reportOpen} questionId={current.question_id} onClose={() => setReportOpen(false)} />
    </>
  );
}
