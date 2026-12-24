"use client";


import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { OptionList } from "@/components/OptionList";
import { QuestionCard } from "@/components/QuestionCard";
import {
  PaletteLegend,
  QuestionPalette,
} from "@/components/QuestionPalette";
import { ReportDialog } from "@/components/ReportDialog";
import { Timer } from "@/components/Timer";
import { MathText } from "@/components/MathText";
import { downloadAttemptPdf } from "@/lib/pdf-report";
import { loadAttemptState, rememberAttemptResponse } from "@/lib/attempt-state";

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
  const [activeSubject, setActiveSubject] = useState<string>("physics");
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
    if (!current) return;
    const method = q?.bookmarked ? "DELETE" : "POST";
    await fetch("/api/bookmarks", {
      method,
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ questionId: current.question_id }),
    });
    await reload();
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

  const palette = useMemo(
    () =>
      questions.map((x) => ({
        position: x.position,
        status: x.status,
        subjectId: x.question?.subject_id ?? null,
      })),
    [questions],
  );

  const subjectSections = useMemo(() => {
    const order = ["physics", "chemistry", "mathematics"];
    return order
      .map((id) => ({
        id,
        label: id.charAt(0).toUpperCase() + id.slice(1),
        items: questions.filter((q) => (q.question?.subject_id || "").toLowerCase() === id),
      }))
      .filter((s) => s.items.length > 0);
  }, [questions]);

  useEffect(() => {
    const sub = (current?.question?.subject_id || "").toLowerCase();
    if (sub) setActiveSubject(sub);
  }, [current?.question?.subject_id]);

  if (error && !data) {
    return <div className="p-6 text-danger">{error}</div>;
  }
  if (!data || !current || !q) {
    return <div className="p-6 text-muted">Loading attempt…</div>;
  }

  const stemImages = (q.assets || [])
    .filter((a: any) => a.role === "stem_figure" || a.role === "figure" || a.role === "stem")
    .map((a: any, i: number) => ({
      url: a.url,
      // Practice attempts use position 1…N — don't show paper Q numbers in alt text.
      alt:
        a.alt && !/^figure for q\d+/i.test(String(a.alt))
          ? a.alt
          : i === 0
            ? "Figure"
            : `Figure ${i + 1}`,
    }));

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-[color-mix(in_oklab,var(--bg-elevated)_90%,transparent)] backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <div className="text-xs tracking-wide text-muted uppercase">{attempt.mode} mode</div>
            <div className="font-semibold">{attempt.title}</div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isTest && !submitted ? (
              <Timer endsAt={attempt.expires_at} onExpire={onExpire} />
            ) : null}
            <span className="text-sm text-muted capitalize">
              {(q.subject_id || "section").replace(/_/g, " ")} · Q {current.position}/
              {questions.length}
            </span>
            {!submitted && isTest ? (
              <button className="btn btn-primary" disabled={busy} onClick={() => submit(false)} type="button">
                Submit
              </button>
            ) : null}
            {!submitted && isPractice ? (
              <button className="btn btn-secondary" disabled={busy} onClick={() => submit(false)} type="button">
                Finish practice
              </button>
            ) : null}
            {submitted ? (
              <>
                <button className="btn btn-secondary" onClick={downloadPdf} type="button">
                  Download PDF
                </button>
                <Link href="/history" className="btn btn-ghost">
                  History
                </Link>
              </>
            ) : null}
            <button className="btn btn-ghost" onClick={() => router.push("/dashboard")} type="button">
              Exit
            </button>
          </div>
        </div>
      </header>

      {confirmSubmit ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="panel w-full max-w-md rounded-xl p-5">
            <h2 className="font-[family-name:var(--font-source-serif)] text-xl font-semibold">
              {isPractice ? "Finish practice?" : "Submit test?"}
            </h2>
            <p className="mt-2 text-sm text-muted">
              {isPractice
                ? "This ends the practice session and saves your result to history. You can still review answers you already checked."
                : "You cannot change answers after submission. Unanswered questions will be marked unattempted."}
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button className="btn btn-ghost" type="button" onClick={() => setConfirmSubmit(false)}>
                Cancel
              </button>
              <button className="btn btn-primary" type="button" disabled={busy} onClick={() => submit(true)}>
                {isPractice ? "Finish" : "Confirm submit"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <ReportDialog
        open={reportOpen}
        questionId={current.question_id}
        onClose={() => setReportOpen(false)}
      />

      <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)] gap-4 px-4 py-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-4">
          {subjectSections.length > 1 ? (
            <div className="flex flex-wrap gap-2">
              {subjectSections.map((section) => (
                <button
                  key={section.id}
                  type="button"
                  className={
                    activeSubject === section.id ? "btn btn-primary" : "btn btn-ghost"
                  }
                  onClick={() => {
                    setActiveSubject(section.id);
                    const first = section.items[0];
                    if (first) void jump(first.position);
                  }}
                >
                  {section.label}
                  <span className="ml-2 text-xs opacity-80">({section.items.length})</span>
                </button>
              ))}
            </div>
          ) : null}

          <QuestionCard
            qNo={current.position}
            subject={q.subject_id}
            chapter={q.chapter_name}
            type={q.type}
            stem={q.stem_latex}
            images={stemImages}
          />

          {q.type === "numerical" ? (
            <div className="panel rounded-xl p-4">
              <label className="text-sm font-medium">
                Numerical answer
                <input
                  value={numerical}
                  disabled={submitted || practiceLocked}
                  onChange={(e) => setNumerical(e.target.value)}
                  className="mt-2 w-full max-w-xs rounded-md border border-border bg-elevated px-3 py-2"
                  inputMode="decimal"
                />
              </label>
            </div>
          ) : (
            <OptionList
              options={q.options || []}
              selected={selected}
              disabled={submitted || practiceLocked}
              onSelect={setSelected}
              revealCorrect={Boolean(feedback) && reveal && current.selected_option != null}
              correctOption={feedback?.correctOption}
            />
          )}

          {feedback && reveal && (current.selected_option != null || current.numerical_value != null || submitted) ? (
            <div className="panel rounded-xl p-4 text-sm">
              <div
                className={
                  feedback.isCorrect
                    ? "font-semibold text-ok"
                    : feedback.isCorrect === false
                      ? "font-semibold text-danger"
                      : "font-semibold text-muted"
                }
              >
                {feedback.isCorrect === true
                  ? "Correct"
                  : feedback.isCorrect === false
                    ? "Incorrect"
                    : submitted
                      ? "Not graded / unattempted"
                      : "Answer recorded"}
              </div>
              {feedback.correctOption ? (
                <div className="mt-1">Correct option: {feedback.correctOption}</div>
              ) : null}
              {feedback.correctValue != null ? (
                <div className="mt-1">Correct value: {feedback.correctValue}</div>
              ) : null}
              {feedback.solution ? (
                <div className="mt-3">
                  <div className="font-medium">Solution</div>
                  <MathText latex={feedback.solution} />
                </div>
              ) : (
                <div className="mt-2 text-muted">
                  Detailed solution not available in the dataset yet.
                </div>
              )}
            </div>
          ) : null}

          {submitted ? (
            <div className="panel rounded-xl p-4">
              <h2 className="font-semibold">Result</h2>
              <p className="mt-2 text-sm">
                Marks {attempt.marks_obtained ?? 0}/{attempt.total_marks ?? 0} · Accuracy{" "}
                {attempt.accuracy == null ? "—" : `${Number(attempt.accuracy).toFixed(1)}%`} ·
                Correct {attempt.correct_count} · Incorrect {attempt.incorrect_count} · Unattempted{" "}
                {attempt.unattempted_count}
              </p>
            </div>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <button
              className="btn btn-secondary"
              disabled={busy || index === 0}
              onClick={() => jump(current.position - 1)}
              type="button"
            >
              Previous
            </button>
            {isPractice ? (
              <button
                className="btn btn-primary"
                disabled={busy || !canCheckPractice}
                onClick={() => saveAnswer({})}
                type="button"
                title="Check this answer and stay on this question"
              >
                Submit
              </button>
            ) : (
              <>
                <button
                  className="btn btn-primary"
                  disabled={busy || submitted}
                  onClick={() => saveAnswer({ andNext: true })}
                  type="button"
                >
                  Save & Next
                </button>
                <button
                  className="btn btn-ghost"
                  disabled={busy || submitted}
                  onClick={() => saveAnswer({ markForReview: true, andNext: true })}
                  type="button"
                  title="Mark for review and go to next question"
                >
                  Mark for review & Next
                </button>
              </>
            )}
            <button
              className="btn btn-secondary"
              disabled={busy || index >= questions.length - 1}
              onClick={() => jump(current.position + 1)}
              type="button"
            >
              Next
            </button>
            {!isPractice || !practiceLocked ? (
              <button
                className="btn btn-ghost"
                disabled={busy || submitted || practiceLocked}
                onClick={() => saveAnswer({ clear: true })}
                type="button"
              >
                Clear
              </button>
            ) : null}
            <button className="btn btn-ghost" onClick={toggleBookmark} type="button">
              {q.bookmarked ? "Remove bookmark" : "Bookmark"}
            </button>
            <button className="btn btn-danger" onClick={() => setReportOpen(true)} type="button">
              Report
            </button>
          </div>
          {error ? <p className="text-sm text-danger">{error}</p> : null}
        </div>

        <aside className="space-y-3">
          <QuestionPalette
            items={palette}
            current={current.position}
            onJump={jump}
            groupBySubject={subjectSections.length > 1}
            activeSubject={activeSubject}
            onSubjectChange={(subject) => {
              setActiveSubject(subject);
              const first = subjectSections.find((s) => s.id === subject)?.items[0];
              if (first) void jump(first.position);
            }}
          />
          <PaletteLegend />
        </aside>
      </div>
    </div>
  );
}
