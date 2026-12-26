import {
  canRevealAnswers,
  getOwnedAttempt,
  listAttemptQuestions,
} from "@/lib/attempts";
import {
  catalogAttemptReport,
  readCatalogAttempt,
  type CatalogAttemptState,
} from "@/lib/catalog-attempts";
import { getOptionalGuestId } from "@/lib/guest";
import { STATE_BYTES, json, jsonError, readJson, requireSameOrigin } from "@/lib/http";
import { databaseReady, sql } from "@/lib/db";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const guestId = await getOptionalGuestId();
  if (!guestId) return jsonError("No guest session", 401);
  const dbUp = await databaseReady();
  const attempt = dbUp ? await getOwnedAttempt(id, guestId).catch(() => null) : null;
  if (!attempt) {
    const state = readCatalogAttempt(id, guestId, null);
    if (!state) return jsonError("Attempt not found", 404);
    try {
      return json(await catalogAttemptReport(state));
    } catch (err) {
      const { AttemptError } = await import("@/lib/attempts");
      if (err instanceof AttemptError) return jsonError(err.message, err.status);
      throw err;
    }
  }

  if (!canRevealAnswers(attempt)) {
    return jsonError("Report available after submission", 409);
  }

  const attemptQuestions = await listAttemptQuestions(attempt.id);
  const details = await sql<{
    question_id: string;
    subject_id: string;
    chapter_id: string | null;
    chapter_name: string | null;
    year: number | null;
    type: string;
    q_no: number | null;
    marks: number | null;
    correct_option: string | null;
    correct_value: number | null;
    stem_latex: string;
  }>(
    `select q.id as question_id, q.subject_id, q.chapter_id, c.name as chapter_name,
            q.year, q.type, q.q_no, q.marks, q.correct_option, q.correct_value,
            left(q.stem_latex, 400) as stem_latex
     from questions q
     left join chapters c on c.id = q.chapter_id
     where q.id = any($1)`,
    [attempt.question_ids],
  );
  const byId = new Map(details.map((d) => [d.question_id, d]));

  const testDone =
    attempt.status === "submitted" || attempt.status === "expired";
  const questions = attemptQuestions.map((aq) => {
    const q = byId.get(aq.question_id);
    const answered =
      aq.is_correct != null ||
      (aq.selected_option != null && aq.selected_option !== "") ||
      aq.numerical_value != null;
    const reveal = testDone || (attempt.mode === "practice" && answered);
    return {
      position: aq.position,
      questionId: aq.question_id,
      subjectId: q?.subject_id ?? null,
      chapterId: q?.chapter_id ?? null,
      chapterName: q?.chapter_name ?? null,
      year: q?.year ?? null,
      type: q?.type ?? null,
      qNo: q?.q_no ?? null,
      stemPreview: q?.stem_latex ?? "",
      selectedOption: aq.selected_option,
      numericalValue: aq.numerical_value,
      correctOption: reveal ? (q?.correct_option ?? null) : null,
      correctValue: reveal ? (q?.correct_value ?? null) : null,
      isCorrect: reveal ? aq.is_correct : null,
      marksAwarded: reveal ? aq.marks_awarded : null,
      status: aq.status,
      activeSeconds: aq.active_seconds,
    };
  });

  const bySubject = new Map<
    string,
    { subjectId: string; correct: number; incorrect: number; unattempted: number; marks: number }
  >();
  for (const q of questions) {
    const key = q.subjectId ?? "unknown";
    let row = bySubject.get(key);
    if (!row) {
      row = { subjectId: key, correct: 0, incorrect: 0, unattempted: 0, marks: 0 };
      bySubject.set(key, row);
    }
    if (q.isCorrect === true) row.correct += 1;
    else if (q.isCorrect === false) row.incorrect += 1;
    else row.unattempted += 1;
    row.marks += Number(q.marksAwarded ?? 0);
  }

  return json({
    report: {
      attemptId: attempt.id,
      title: attempt.title,
      mode: attempt.mode,
      sourceType: attempt.source_type,
      startedAt: attempt.started_at,
      submittedAt: attempt.submitted_at,
      durationSeconds: attempt.duration_seconds,
      totalActiveSeconds: attempt.total_active_seconds,
      summary: {
        totalQuestions: attempt.question_ids.length,
        correctCount: attempt.correct_count,
        incorrectCount: attempt.incorrect_count,
        unattemptedCount: attempt.unattempted_count,
        marksObtained: attempt.marks_obtained,
        totalMarks: attempt.total_marks,
        accuracy: attempt.accuracy,
      },
      bySubject: [...bySubject.values()],
      questions,
    },
  });
}

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const forbidden = requireSameOrigin(req);
  if (forbidden) return forbidden;
  const { id } = await ctx.params;
  const guestId = await getOptionalGuestId();
  if (!guestId) return jsonError("No guest session", 401);
  let incoming: CatalogAttemptState | null = null;
  try {
    const body = (await readJson(req, STATE_BYTES)) as { state?: CatalogAttemptState };
    incoming = body?.state ?? null;
  } catch {
    incoming = null;
  }
  const state = readCatalogAttempt(id, guestId, incoming);
  if (!state) return GET(req, ctx);
  try {
    return json(await catalogAttemptReport(state));
  } catch (err) {
    const { AttemptError } = await import("@/lib/attempts");
    if (err instanceof AttemptError) return jsonError(err.message, err.status);
    throw err;
  }
}
