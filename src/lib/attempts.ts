import { nanoid } from "nanoid";
import { bumpDailyActivity } from "./activity";
import { sql, sqlOne } from "./db";
import { gradeAnswer } from "./marking";
import { listQuestionIds, type QuestionFilters } from "./questions";
import type {
  AttemptMode,
  AttemptStatus,
  PaletteStatus,
  QuestionType,
} from "./types";

export type AttemptRow = {
  id: string;
  guest_id: string;
  mode: AttemptMode;
  source_type: string;
  title: string;
  paper_id: string | null;
  filter_json: unknown;
  question_ids: string[];
  duration_seconds: number | null;
  started_at: string;
  submitted_at: string | null;
  expires_at: string | null;
  status: AttemptStatus;
  total_marks: number | null;
  marks_obtained: number | null;
  correct_count: number;
  incorrect_count: number;
  unattempted_count: number;
  accuracy: number | null;
  total_active_seconds: number;
  created_at: string;
};

export type AttemptQuestionRow = {
  id: string;
  attempt_id: string;
  question_id: string;
  position: number;
  selected_option: string | null;
  numerical_value: number | null;
  is_correct: boolean | null;
  marks_awarded: number | null;
  status: PaletteStatus;
  active_seconds: number;
  first_seen_at: string | null;
  last_active_at: string | null;
  answered_at: string | null;
};

export type CreateAttemptInput = {
  guestId: string;
  mode: AttemptMode;
  sourceType: "paper" | "chapter" | "custom" | "revision" | "bookmark";
  title: string;
  paperId?: string | null;
  filter?: QuestionFilters;
  questionIds?: string[];
  count?: number;
  durationSeconds?: number | null;
  order?: "original" | "random" | "q_no";
};

export class AttemptError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

function dedupePreserve(ids: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of ids) {
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

/** Resolve question ids for a new attempt (no duplicates). */
export async function resolveAttemptQuestionIds(
  input: CreateAttemptInput,
): Promise<string[]> {
  if (input.questionIds?.length) {
    const ids = dedupePreserve(input.questionIds);
    const rows = await sql<{ id: string }>(
      `select id from questions where id = any($1)`,
      [ids],
    );
    const found = new Set(rows.map((r) => r.id));
    const missing = ids.filter((id) => !found.has(id));
    if (missing.length) {
      throw new AttemptError(`Unknown question ids: ${missing.slice(0, 5).join(", ")}`);
    }
    return ids;
  }

  const filter: QuestionFilters = { ...(input.filter ?? {}) };
  if (input.paperId) filter.paperId = input.paperId;
  filter.order = input.order ?? (input.paperId ? "q_no" : "random");

  const want = Math.min(Math.max(input.count ?? (input.paperId ? 500 : 30), 1), 500);
  filter.limit = want;
  filter.offset = 0;

  const ids = dedupePreserve(await listQuestionIds(filter));
  if (ids.length < want && !input.paperId) {
    throw new AttemptError(
      `Insufficient questions: need ${want}, found ${ids.length}`,
      400,
    );
  }
  if (!ids.length) {
    throw new AttemptError("No questions matched the given filters", 400);
  }
  return ids;
}

export async function createAttempt(input: CreateAttemptInput): Promise<AttemptRow> {
  const questionIds = await resolveAttemptQuestionIds(input);
  const id = nanoid(21);
  const expiresAt =
    input.mode === "test" && input.durationSeconds && input.durationSeconds > 0
      ? new Date(Date.now() + input.durationSeconds * 1000).toISOString()
      : null;

  await sql(
    `insert into test_attempts (
       id, guest_id, mode, source_type, title, paper_id, filter_json,
       question_ids, duration_seconds, expires_at, status, unattempted_count
     ) values (
       $1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10,'in_progress',$11
     )`,
    [
      id,
      input.guestId,
      input.mode,
      input.sourceType,
      input.title,
      input.paperId ?? null,
      JSON.stringify(input.filter ?? {}),
      questionIds,
      input.durationSeconds ?? null,
      expiresAt,
      questionIds.length,
    ],
  );

  const aqRows: unknown[][] = [];
  for (let i = 0; i < questionIds.length; i++) {
    aqRows.push([nanoid(21), id, questionIds[i], i + 1, "not_visited"]);
  }
  // Insert in chunks for large papers
  const chunk = 50;
  for (let i = 0; i < aqRows.length; i += chunk) {
    const part = aqRows.slice(i, i + chunk);
    const params: unknown[] = [];
    const values = part
      .map((row) => {
        const base = params.length;
        params.push(...row);
        return `($${base + 1},$${base + 2},$${base + 3},$${base + 4},$${base + 5})`;
      })
      .join(",");
    await sql(
      `insert into attempt_questions (id, attempt_id, question_id, position, status)
       values ${values}`,
      params,
    );
  }

  const row = await getAttemptById(id);
  if (!row) throw new AttemptError("Failed to create attempt", 500);
  return row;
}

export async function getAttemptById(id: string): Promise<AttemptRow | null> {
  return sqlOne<AttemptRow>(`select * from test_attempts where id=$1`, [id]);
}

export async function getOwnedAttempt(
  attemptId: string,
  guestId: string,
): Promise<AttemptRow | null> {
  return sqlOne<AttemptRow>(
    `select * from test_attempts where id=$1 and guest_id=$2`,
    [attemptId, guestId],
  );
}

export async function listAttemptsForGuest(
  guestId: string,
  opts: { limit?: number; offset?: number; mode?: AttemptMode; status?: AttemptStatus } = {},
): Promise<AttemptRow[]> {
  const limit = Math.min(Math.max(opts.limit ?? 50, 1), 200);
  const offset = Math.max(opts.offset ?? 0, 0);
  const where = ["guest_id=$1"];
  const params: unknown[] = [guestId];
  if (opts.mode) {
    params.push(opts.mode);
    where.push(`mode=$${params.length}`);
  }
  if (opts.status) {
    params.push(opts.status);
    where.push(`status=$${params.length}`);
  }
  params.push(limit);
  const limIdx = params.length;
  params.push(offset);
  const offIdx = params.length;
  return sql<AttemptRow>(
    `select * from test_attempts
     where ${where.join(" and ")}
     order by created_at desc
     limit $${limIdx} offset $${offIdx}`,
    params,
  );
}

export async function listAttemptQuestions(
  attemptId: string,
): Promise<AttemptQuestionRow[]> {
  return sql<AttemptQuestionRow>(
    `select * from attempt_questions where attempt_id=$1 order by position`,
    [attemptId],
  );
}

type MarkingLookup = Map<string, { marks: number; negative_marks: number }>;

async function loadMarkingSchemes(paperId: string | null): Promise<MarkingLookup> {
  const map: MarkingLookup = new Map();
  const rows = await sql<{
    question_type: string;
    marks: number;
    negative_marks: number;
    paper_id: string | null;
  }>(
    `select question_type, marks, negative_marks, paper_id
     from marking_schemes
     where paper_id is null or paper_id = $1`,
    [paperId],
  );
  // Prefer paper-specific over global (null paper_id)
  for (const r of rows.filter((x) => x.paper_id == null)) {
    map.set(r.question_type, {
      marks: Number(r.marks),
      negative_marks: Number(r.negative_marks),
    });
  }
  for (const r of rows.filter((x) => x.paper_id != null)) {
    map.set(r.question_type, {
      marks: Number(r.marks),
      negative_marks: Number(r.negative_marks),
    });
  }
  return map;
}

function resolveMarks(
  q: {
    type: QuestionType;
    marks: number | null;
    negative_marks: number | null;
  },
  schemes: MarkingLookup,
): { marks: number; negativeMarks: number } {
  const scheme = schemes.get(q.type);
  return {
    marks: Number(q.marks ?? scheme?.marks ?? 4),
    negativeMarks: Number(
      q.negative_marks ?? scheme?.negative_marks ?? (q.type === "numerical" ? 0 : 1),
    ),
  };
}

export type AnswerInput = {
  questionId: string;
  selectedOption?: string | null;
  numericalValue?: number | null;
  markedForReview?: boolean;
  activeSecondsDelta?: number;
};

export type AnswerResult = {
  attemptQuestion: AttemptQuestionRow;
  graded: boolean;
  isCorrect: boolean | null;
  marksAwarded: number | null;
};

function paletteStatus(
  answered: boolean,
  marked: boolean,
): PaletteStatus {
  if (answered && marked) return "answered_marked_for_review";
  if (answered) return "answered";
  if (marked) return "marked_for_review";
  return "not_answered";
}

function assertAttemptInProgress(attempt: AttemptRow, opts?: { allowExpired?: boolean }) {
  if (attempt.status !== "in_progress") {
    throw new AttemptError("Attempt is not in progress", 409);
  }
  if (
    !opts?.allowExpired &&
    attempt.expires_at &&
    Number.isFinite(Date.parse(attempt.expires_at)) &&
    Date.parse(attempt.expires_at) <= Date.now()
  ) {
    throw new AttemptError("Time is up for this test", 409);
  }
}

export async function saveAttemptAnswer(
  attempt: AttemptRow,
  input: AnswerInput,
): Promise<AnswerResult> {
  assertAttemptInProgress(attempt);

  const aq = await sqlOne<AttemptQuestionRow>(
    `select * from attempt_questions where attempt_id=$1 and question_id=$2`,
    [attempt.id, input.questionId],
  );
  if (!aq) throw new AttemptError("Question not in this attempt", 404);

  const q = await sqlOne<{
    id: string;
    type: QuestionType;
    correct_option: string | null;
    correct_value: number | null;
    value_tolerance: number | null;
    marks: number | null;
    negative_marks: number | null;
  }>(
    `select id, type, correct_option, correct_value, value_tolerance, marks, negative_marks
     from questions where id=$1`,
    [input.questionId],
  );
  if (!q) throw new AttemptError("Question not found", 404);

  const schemes = await loadMarkingSchemes(attempt.paper_id);
  const { marks, negativeMarks } = resolveMarks(q, schemes);

  const selected =
    input.selectedOption !== undefined ? input.selectedOption : aq.selected_option;
  const numerical =
    input.numericalValue !== undefined ? input.numericalValue : aq.numerical_value;

  const attempted =
    (selected != null && String(selected).trim() !== "") ||
    (numerical != null && !Number.isNaN(Number(numerical)));

  // Mark-for-review is sticky only while the user keeps using that action.
  // A normal Save & Next (markedForReview omitted/false) must clear the mark
  // so the palette colour updates (purple/blue → green/red).
  const marked = input.markedForReview === true;

  const delta = Math.max(0, Math.floor(input.activeSecondsDelta ?? 0));
  let isCorrect: boolean | null = null;
  let marksAwarded: number | null = null;
  let graded = false;

  if (attempt.mode === "practice" && attempted) {
    const g = gradeAnswer({
      type: q.type,
      selectedOption: selected,
      numericalValue: numerical,
      correctOption: q.correct_option,
      correctValue: q.correct_value,
      tolerance: q.value_tolerance,
      marks,
      negativeMarks,
    });
    isCorrect = g.isCorrect;
    marksAwarded = g.marksAwarded;
    graded = true;
  }

  const finalStatus = paletteStatus(attempted, marked);

  const updated = await sqlOne<AttemptQuestionRow>(
    `update attempt_questions set
       selected_option = $3,
       numerical_value = $4,
       is_correct = $5,
       marks_awarded = $6,
       status = $7,
       active_seconds = active_seconds + $8,
       first_seen_at = coalesce(first_seen_at, now()),
       last_active_at = now(),
       answered_at = case when $9 then now() else answered_at end
     where attempt_id=$1 and question_id=$2
     returning *`,
    [
      attempt.id,
      input.questionId,
      selected ?? null,
      numerical ?? null,
      graded ? isCorrect : null,
      graded ? marksAwarded : null,
      finalStatus,
      delta,
      attempted,
    ],
  );

  if (delta > 0) {
    await sql(
      `update test_attempts set total_active_seconds = total_active_seconds + $2 where id=$1`,
      [attempt.id, delta],
    );
  }

  if (graded && attempt.mode === "practice" && isCorrect != null) {
    await bumpDailyActivity(attempt.guest_id, {
      questionsSolved: 1,
      correct: isCorrect ? 1 : 0,
      incorrect: isCorrect ? 0 : 1,
      practiceSeconds: delta,
    });
  } else if (delta > 0) {
    await bumpDailyActivity(attempt.guest_id, {
      practiceSeconds: attempt.mode === "practice" ? delta : 0,
      testSeconds: attempt.mode === "test" ? delta : 0,
    });
  }

  if (!updated) throw new AttemptError("Failed to save answer", 500);
  return {
    attemptQuestion: updated,
    graded,
    isCorrect: graded ? isCorrect : null,
    marksAwarded: graded ? marksAwarded : null,
  };
}

export async function recordNavigation(
  attempt: AttemptRow,
  input: { previousQuestionId?: string | null; activeSecondsDelta?: number; nextQuestionId?: string | null },
): Promise<void> {
  assertAttemptInProgress(attempt);
  const delta = Math.max(0, Math.floor(input.activeSecondsDelta ?? 0));
  if (input.previousQuestionId) {
    await sql(
      `update attempt_questions set
         active_seconds = active_seconds + $3,
         last_active_at = now(),
         first_seen_at = coalesce(first_seen_at, now()),
         status = case when status = 'not_visited' then 'not_answered' else status end
       where attempt_id=$1 and question_id=$2`,
      [attempt.id, input.previousQuestionId, delta],
    );
  }
  if (input.nextQuestionId) {
    await sql(
      `update attempt_questions set
         first_seen_at = coalesce(first_seen_at, now()),
         last_active_at = now(),
         status = case when status = 'not_visited' then 'not_answered' else status end
       where attempt_id=$1 and question_id=$2`,
      [attempt.id, input.nextQuestionId],
    );
  }
  if (delta > 0) {
    await sql(
      `update test_attempts set total_active_seconds = total_active_seconds + $2 where id=$1`,
      [attempt.id, delta],
    );
    await bumpDailyActivity(attempt.guest_id, {
      practiceSeconds: attempt.mode === "practice" ? delta : 0,
      testSeconds: attempt.mode === "test" ? delta : 0,
    });
  }
}

export type SubmitResult = {
  attempt: AttemptRow;
  correctCount: number;
  incorrectCount: number;
  unattemptedCount: number;
  marksObtained: number;
  totalMarks: number;
  accuracy: number | null;
};

export async function submitAttempt(attempt: AttemptRow): Promise<SubmitResult> {
  // Allow submit after expires_at so the client can auto-submit when time runs out.
  assertAttemptInProgress(attempt, { allowExpired: true });

  const questions = await sql<{
    aq_id: string;
    question_id: string;
    selected_option: string | null;
    numerical_value: number | null;
    type: QuestionType;
    correct_option: string | null;
    correct_value: number | null;
    value_tolerance: number | null;
    marks: number | null;
    negative_marks: number | null;
    active_seconds: number;
  }>(
    `select aq.id as aq_id, aq.question_id, aq.selected_option, aq.numerical_value,
            aq.active_seconds, q.type, q.correct_option, q.correct_value, q.value_tolerance,
            q.marks, q.negative_marks
     from attempt_questions aq
     join questions q on q.id = aq.question_id
     where aq.attempt_id = $1
     order by aq.position`,
    [attempt.id],
  );

  const schemes = await loadMarkingSchemes(attempt.paper_id);
  let correctCount = 0;
  let incorrectCount = 0;
  let unattemptedCount = 0;
  let marksObtained = 0;
  let totalMarks = 0;

  for (const q of questions) {
    const { marks, negativeMarks } = resolveMarks(q, schemes);
    totalMarks += marks;
    const g = gradeAnswer({
      type: q.type,
      selectedOption: q.selected_option,
      numericalValue: q.numerical_value,
      correctOption: q.correct_option,
      correctValue: q.correct_value,
      tolerance: q.value_tolerance,
      marks,
      negativeMarks,
    });
    if (!g.attempted) {
      unattemptedCount += 1;
      await sql(
        `update attempt_questions set is_correct=null, marks_awarded=0,
           status = case when status='not_visited' then 'not_answered' else status end
         where id=$1`,
        [q.aq_id],
      );
      continue;
    }
    if (g.isCorrect) correctCount += 1;
    else incorrectCount += 1;
    marksObtained += g.marksAwarded;
    await sql(
      `update attempt_questions set is_correct=$2, marks_awarded=$3,
         status = case
           when status in ('marked_for_review','answered_marked_for_review') then 'answered_marked_for_review'
           else 'answered'
         end,
         answered_at = coalesce(answered_at, now())
       where id=$1`,
      [q.aq_id, g.isCorrect, g.marksAwarded],
    );
  }

  const attempted = correctCount + incorrectCount;
  const accuracy = attempted > 0 ? correctCount / attempted : null;

  const updated = await sqlOne<AttemptRow>(
    `update test_attempts set
       status='submitted',
       submitted_at=now(),
       correct_count=$2,
       incorrect_count=$3,
       unattempted_count=$4,
       marks_obtained=$5,
       total_marks=$6,
       accuracy=$7
     where id=$1
     returning *`,
    [
      attempt.id,
      correctCount,
      incorrectCount,
      unattemptedCount,
      marksObtained,
      totalMarks,
      accuracy,
    ],
  );

  if (!updated) throw new AttemptError("Failed to submit attempt", 500);

  // Avoid double-counting practice answers already bumped per-question:
  // for practice, only add remaining unattempted that stay ungraded + seconds delta already tracked.
  // For test mode, bump all attempted counts now.
  if (attempt.mode === "test") {
    await bumpDailyActivity(attempt.guest_id, {
      questionsSolved: attempted,
      correct: correctCount,
      incorrect: incorrectCount,
    });
  }

  return {
    attempt: updated,
    correctCount,
    incorrectCount,
    unattemptedCount,
    marksObtained,
    totalMarks,
    accuracy,
  };
}

/** Whether this attempt is eligible for any answer reveal (test done, or practice). */
export function canRevealAnswers(attempt: AttemptRow): boolean {
  if (attempt.mode === "practice") return true;
  return attempt.status === "submitted" || attempt.status === "expired";
}

/** Drop guest_id before returning attempt rows to the browser. */
export function publicAttempt<T extends AttemptRow>(attempt: T): Omit<T, "guest_id"> {
  const { guest_id: _guestId, ...rest } = attempt;
  return rest;
}

export function publicAttempts(rows: AttemptRow[]): Omit<AttemptRow, "guest_id">[] {
  return rows.map(publicAttempt);
}

/**
 * Practice: only after this question was answered.
 * Test: only after submit/expire.
 */
export async function mayRevealQuestionAnswer(
  attempt: AttemptRow,
  questionId: string,
): Promise<boolean> {
  if (!attempt.question_ids.includes(questionId)) return false;
  if (attempt.mode === "test") {
    return attempt.status === "submitted" || attempt.status === "expired";
  }
  if (attempt.mode !== "practice") return false;
  const aq = await sqlOne<{ id: string }>(
    `select id from attempt_questions
     where attempt_id=$1 and question_id=$2
       and (
         is_correct is not null
         or (selected_option is not null and selected_option <> '')
         or numerical_value is not null
       )
     limit 1`,
    [attempt.id, questionId],
  );
  return Boolean(aq);
}

export function stripAnswerFields<T extends Record<string, unknown>>(q: T): T {
  return {
    ...q,
    correct_option: null,
    correct_value: null,
    solution_latex: null,
  };
}
