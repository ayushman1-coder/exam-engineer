"use client";

import clsx from "clsx";
import { ArrowLeft, ArrowRight, Bookmark, Download, Flag } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ExamFrame, SubjectButtons, useArrowKeys } from "@/components/ExamFrame";
import { MathText } from "@/components/MathText";
import { OptionList } from "@/components/OptionList";
import { QuestionCard } from "@/components/QuestionCard";
import { PALETTE_COLORS, PALETTE_LEGEND, PaletteLegend, QuestionPalette } from "@/components/QuestionPalette";
import { ReportDialog } from "@/components/ReportDialog";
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
import { formatPct } from "@/lib/client-api";
import { marks, subjectLabel } from "@/lib/labels";
import { downloadAttemptPdf } from "@/lib/pdf-report";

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
  ) {
    const prev =
      previousQuestionId !== undefined ? previousQuestionId : currentIdRef.current;
    if (!prev && !nextQuestionId) return;
    const seconds = Math.max(0, Math.round((Date.now() - startedRef.current) / 1000));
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
    currentIdRef.current = target.question_id;
    startedRef.current = Date.now();
    setIndex(questions.findIndex((x) => x.position === position));
    void flushTime(target.question_id, previousId);
  }

  async function saveAnswer(
    extra: { markForReview?: boolean; clear?: boolean; andNext?: boolean } = {},
  ) {
    if (!current || !q || submitted) return;
    setBusy(true);
    setError(null);
    const seconds = Math.max(0, Math.round((Date.now() - startedRef.current) / 1000));
    const body: Record<string, unknown> = {
      questionId: current.question_id,
      activeSecondsDelta: seconds,
      state: loadAttemptState(id),
    };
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
    const res = await fetch(`/api/attempts/${id}/answer`, {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await res.json();
    if (!res.ok) {
      setBusy(false);
      setError(json.error || "Save failed");
      return;
    }
    rememberAttemptResponse(id, json);
    if (isPractice) logAnswers(1);
    startedRef.current = Date.now();
    await reload();
    setBusy(false);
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
        });
      }
      setIndex((i) => i + 1);
    }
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
    try {
      await flushTime(null);
      const res = await fetch(`/api/attempts/${id}/submit`, {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ state: loadAttemptState(id) }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Submit failed");
        return;
      }
      rememberAttemptResponse(id, json);
      if (isTest) logAnswers(questions.filter((x) => x.selected_option || x.numerical_value != null).length);
      await reload();
    } finally {
      setBusy(false);
      submittingRef.current = false;
    }
  }

  const onExpire = useCallback(() => {
    submit(true);
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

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
        timeSeconds: 0,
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
        timeSeconds: row.activeSeconds,
        solution: null,
      })),
    });
  }

  const bookmarked = Boolean(q && (q.bookmarked || isDeviceBookmarked(q.id)));

  const go = (position: number) => {
    setPaletteOpen(false);
    void jump(position);
    window.scrollTo({ top: 0 });
  };
  useArrowKeys(
    () => index > 0 && !busy && go(index),
    () => index < questions.length - 1 && !busy && go(index + 2),
  );

  if (error && !data) {
    return (
      <div className="mx-auto max-w-xl p-6">
        <h1>This set could not be opened</h1>
        <p className="mt-2">
          {error}. Sets open only in the browser where they were started, and the oldest ones are removed to save space.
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
  const legend = showsMarks
    ? [
        { colour: PALETTE_COLORS.answered!, label: "Correct" },
        { colour: PALETTE_COLORS.not_answered!, label: "Incorrect" },
        { colour: PALETTE_COLORS.not_visited!, label: submitted ? "Not attempted" : "Not checked yet" },
      ]
    : PALETTE_LEGEND.map((row) => ({ colour: PALETTE_COLORS[row.status]!, label: row.label }));

  const palette = (
    <>
      <p className="font-semibold">
        {doneCount} of {questions.length} {isPractice ? "checked" : "answered"}
      </p>
      <PaletteLegend rows={legend} />
      <QuestionPalette
        onPick={(key) => go(Number(key))}
        groups={(sections.length ? sections : [{ key: "", items: questions }]).map((section) => ({
          label: sections.length > 1 ? subjectLabel(section.key) : undefined,
          items: section.items.map((x) => ({
            key: String(x.position),
            text: x.position,
            name: `Question ${x.position}`,
            colour: colourOf(x),
            current: x.position === current.position,
          })),
        }))}
      />
    </>
  );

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
      Next <ArrowRight aria-hidden size={18} />
    </button>
  );

  return (
    <>
      <ExamFrame
        title={attempt.title}
        tone={q.subject_id}
        kind={submitted ? "Result" : isTest ? "Timed test" : "Practice"}
        position={`${current.position} of ${questions.length}`}
        timer={isTest && !submitted ? <Timer endsAt={attempt.expires_at} onExpire={onExpire} /> : null}
        headerAction={
          submitted ? (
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
          <SubjectButtons
            onPick={(key) => go(sections.find((s) => s.key === key)!.items[0]!.position)}
            items={sections.map((s) => ({
              key: s.key,
              label: subjectLabel(s.key),
              count: s.items.length,
              active: (q.subject_id || "").toLowerCase() === s.key,
            }))}
          />
        }
        palette={palette}
        paletteOpen={paletteOpen}
        onPaletteOpen={setPaletteOpen}
        actions={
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
                  className="btn btn-secondary px-3 sm:px-4"
                  disabled={busy}
                  onClick={() => saveAnswer({ markForReview: true, andNext: true })}
                >
                  Mark for review
                </button>
                <button
                  type="button"
                  className="btn btn-ghost px-3 max-sm:order-last max-sm:w-full"
                  disabled={busy || (selected == null && numerical === "")}
                  onClick={() => saveAnswer({ clear: true })}
                >
                  Clear answer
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
        }
      >
        {submitted ? (
          <section className="panel rounded-xl p-4 sm:p-6">
            <h2>Your score</h2>
            <p className="mt-1 font-display text-4xl font-extrabold">
              {marks(attempt.marks_obtained)}{" "}
              <span className="text-xl font-semibold text-muted">out of {attempt.total_marks ?? 0}</span>
            </p>
            <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {[
                ["Correct", attempt.correct_count],
                ["Incorrect", attempt.incorrect_count],
                ["Not attempted", attempt.unattempted_count],
                ["Accuracy", formatPct(attempt.accuracy)],
              ].map(([name, value]) => (
                <div key={name}>
                  <dt className="text-sm text-muted">{name}</dt>
                  <dd className="font-display text-xl font-bold">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4">Open any question to see its answer and solution.</p>
          </section>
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
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                aria-pressed={bookmarked}
                aria-label={bookmarked ? "Remove bookmark" : "Bookmark this question"}
                title={bookmarked ? "Remove bookmark" : "Bookmark this question"}
                onClick={toggleBookmark}
              >
                <Bookmark aria-hidden size={20} fill={bookmarked ? "currentColor" : "none"} />
              </button>
              {/* Reports need a database. Without one the server returns the attempt itself. */}
              {data.state ? null : (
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
              onChange={(e) => setNumerical(e.target.value)}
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
                <div className="mt-2 max-w-[78ch] overflow-x-auto leading-7">
                  <MathText latex={feedback.solution} />
                </div>
              </div>
            ) : (
              <p className="mt-2">A worked solution is not available for this question yet.</p>
            )}
          </section>
        ) : null}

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
