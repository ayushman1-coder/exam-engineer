import { nanoid } from "nanoid";
import { z } from "zod";
import {
  catalogChapterQuestions,
  catalogFilterQuestions,
  catalogPaperQuestions,
  catalogQuestionsByIds,
  stripCatalogAnswers,
} from "./catalog";
import { gradeAnswer } from "./marking";
import type { AttemptMode, AttemptStatus, PaletteStatus, QuestionDetail } from "./types";
import { AttemptError, type AttemptQuestionRow, type AttemptRow } from "./attempts";

/** Each chapter is one file to unpack, so a request may not ask for all of them. */
export const MAX_CHAPTERS = 10;

export type CatalogAttemptState = {
  attempt: AttemptRow;
  items: AttemptQuestionRow[];
};

const text = (max: number) => z.string().max(max);
const count = z.number().int().min(0).max(1e9);
const score = z.number().finite().nullable();

/** What a browser may send back. Unknown fields are dropped. */
const stateSchema = z.object({
  attempt: z.object({
    id: z.string().regex(/^[\w-]{8,64}$/),
    mode: z.enum(["practice", "test"]),
    source_type: z.enum(["paper", "chapter", "custom", "revision", "bookmark"]),
    title: text(200),
    paper_id: text(120).nullable(),
    filter_json: z.object({ chapterIds: z.array(text(120)).max(MAX_CHAPTERS).optional() }).catch({}),
    question_ids: z.array(text(160)).min(1).max(500),
    duration_seconds: count.nullable(),
    started_at: text(40),
    submitted_at: text(40).nullable(),
    expires_at: text(40).nullable(),
    status: z.enum(["in_progress", "submitted", "expired", "abandoned"]),
    total_marks: score,
    marks_obtained: score,
    correct_count: count,
    incorrect_count: count,
    unattempted_count: count,
    accuracy: score,
    total_active_seconds: count,
    created_at: text(40),
  }),
  items: z
    .array(
      z.object({
        id: text(64),
        attempt_id: text(64),
        question_id: text(160),
        position: count,
        selected_option: text(16).nullable(),
        numerical_value: score,
        is_correct: z.boolean().nullable(),
        marks_awarded: score,
        status: z.enum(["not_visited", "not_answered", "answered", "marked_for_review", "answered_marked_for_review"]),
        active_seconds: count,
        first_seen_at: text(40).nullable(),
        last_active_at: text(40).nullable(),
        answered_at: text(40).nullable(),
      }),
    )
    .max(500),
});

/** The copy for the browser, without the session id that the cookie keeps from scripts. */
export function browserState({ attempt, items }: CatalogAttemptState) {
  const { guest_id: _guest, ...rest } = attempt;
  return { attempt: rest, items };
}

/** Attempts kept by this server instance. Oldest entries go first, so it cannot grow without limit. */
const MAX_REMEMBERED = 500;
const memory = new Map<string, CatalogAttemptState>();

function paletteStatus(attempted: boolean, marked: boolean): PaletteStatus {
  if (attempted && marked) return "answered_marked_for_review";
  if (attempted) return "answered";
  if (marked) return "marked_for_review";
  return "not_answered";
}

function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function rememberCatalogAttempt(state: CatalogAttemptState) {
  memory.delete(state.attempt.id);
  memory.set(state.attempt.id, state);
  while (memory.size > MAX_REMEMBERED) memory.delete(memory.keys().next().value!);
}

export function readCatalogAttempt(id: string, guestId: string, incoming?: unknown): CatalogAttemptState | null {
  const known = memory.get(id);
  // A state sent by the browser must never replace another guest's attempt.
  if (known && known.attempt.guest_id !== guestId) return null;
  const sent = incoming ? stateSchema.safeParse(incoming).data : undefined;
  // The owner is always the session cookie, never a field in the request.
  const state =
    sent?.attempt.id === id ? { attempt: { ...sent.attempt, guest_id: guestId }, items: sent.items } : known;
  if (!state) return null;
  rememberCatalogAttempt(state);
  return state;
}

export async function createCatalogAttempt(input: {
  guestId: string;
  mode: AttemptMode;
  sourceType: "paper" | "chapter" | "custom" | "revision" | "bookmark";
  title: string;
  paperId?: string | null;
  questionIds?: string[];
  filter?: {
    chapterIds?: string[];
    years?: number[];
    subjectIds?: string[];
    types?: string[];
    bookmarked?: boolean;
    onlyIncorrect?: boolean;
    onlyUnattempted?: boolean;
  };
  count?: number;
  durationSeconds?: number | null;
  order?: "original" | "random" | "q_no";
}): Promise<CatalogAttemptState> {
  if (input.filter?.bookmarked || input.filter?.onlyIncorrect || input.filter?.onlyUnattempted) {
    throw new AttemptError(
      "Bookmark and history filters need saved progress. Clear those filters and try again.",
      400,
    );
  }

  let questions: QuestionDetail[] = [];
  if (input.paperId) {
    questions = await catalogPaperQuestions(input.paperId);
    questions = [...questions].sort((a, b) => {
      const rank = (subject: string) =>
        subject === "physics" ? 1 : subject === "chemistry" ? 2 : subject === "mathematics" ? 3 : 4;
      return rank(a.subject_id) - rank(b.subject_id) || (a.q_no ?? 0) - (b.q_no ?? 0) || a.id.localeCompare(b.id);
    });
  } else if (input.questionIds?.length) {
    questions = await catalogQuestionsByIds(input.questionIds);
    if (input.order !== "q_no") questions = shuffle(questions);
  } else if (input.filter?.chapterIds?.length) {
    const years = input.filter.years;
    for (const chapterId of input.filter.chapterIds) {
      const rows = await catalogChapterQuestions(chapterId);
      questions.push(
        ...rows.filter(
          (q) =>
            (!years?.length || (q.year != null && years.includes(q.year))) &&
            (!input.filter?.types?.length || input.filter.types.includes(q.type)),
        ),
      );
    }
    if (input.order !== "q_no") questions = shuffle(questions);
  } else {
    const matched = await catalogFilterQuestions({
      chapterIds: input.filter?.chapterIds,
      years: input.filter?.years,
      subjectIds: input.filter?.subjectIds,
      types: input.filter?.types,
      limit: 500,
      order: input.order ?? "original",
    });
    questions = await catalogQuestionsByIds(matched.questions.map((question) => question.id));
    if (!questions.length) {
      throw new AttemptError("No questions matched the given filters", 400);
    }
    if (input.order !== "q_no") questions = shuffle(questions);
  }

  const asked = input.questionIds?.length ? questions.length : undefined;
  const want = Math.min(Math.max(asked ?? input.count ?? (input.paperId ? 500 : 30), 1), 500);
  const selected = input.paperId ? questions : questions.slice(0, want);
  if (!input.paperId && selected.length < want) {
    throw new AttemptError(`Insufficient questions: need ${want}, found ${selected.length}`, 400);
  }
  if (!selected.length) throw new AttemptError("No questions matched the given filters", 400);

  const now = new Date().toISOString();
  const id = nanoid(21);
  const duration = input.durationSeconds ?? null;
  const attempt: AttemptRow = {
    id,
    guest_id: input.guestId,
    mode: input.mode,
    source_type: input.sourceType,
    title: input.title,
    paper_id: input.paperId ?? null,
    filter_json: input.filter ?? {},
    question_ids: selected.map((q) => q.id),
    duration_seconds: duration,
    started_at: now,
    submitted_at: null,
    expires_at:
      input.mode === "test" && duration && duration > 0
        ? new Date(Date.now() + duration * 1000).toISOString()
        : null,
    status: "in_progress",
    total_marks: null,
    marks_obtained: null,
    correct_count: 0,
    incorrect_count: 0,
    unattempted_count: selected.length,
    accuracy: null,
    total_active_seconds: 0,
    created_at: now,
  };
  const items: AttemptQuestionRow[] = selected.map((q, i) => ({
    id: nanoid(21),
    attempt_id: id,
    question_id: q.id,
    position: i + 1,
    selected_option: null,
    numerical_value: null,
    is_correct: null,
    marks_awarded: null,
    status: "not_visited",
    active_seconds: 0,
    first_seen_at: null,
    last_active_at: null,
    answered_at: null,
  }));
  const state = { attempt, items };
  rememberCatalogAttempt(state);
  return state;
}

async function questionsForAttempt(attempt: AttemptRow): Promise<Map<string, QuestionDetail>> {
  const map = new Map<string, QuestionDetail>();
  if (attempt.paper_id) {
    for (const q of await catalogPaperQuestions(attempt.paper_id)) map.set(q.id, q);
    return map;
  }
  const filter = (attempt.filter_json || {}) as { chapterIds?: string[] };
  for (const chapterId of filter.chapterIds || []) {
    for (const q of await catalogChapterQuestions(chapterId)) map.set(q.id, q);
  }
  if (!map.size) {
    for (const q of await catalogQuestionsByIds(attempt.question_ids)) map.set(q.id, q);
  }
  return map;
}

export async function catalogAttemptPayload(state: CatalogAttemptState) {
  const { attempt, items } = state;
  const questions = await questionsForAttempt(attempt);
  const fullyRevealed = attempt.status === "submitted" || attempt.status === "expired";
  const byId = new Map(items.map((item) => [item.question_id, item]));
  const payloadItems = attempt.question_ids.map((questionId) => {
    const question = questions.get(questionId);
    const aq = byId.get(questionId);
    if (!question) return null;
    const answered =
      aq != null &&
      (aq.is_correct != null ||
        (aq.selected_option != null && aq.selected_option !== "") ||
        aq.numerical_value != null);
    const reveal = fullyRevealed || (attempt.mode === "practice" && answered);
    return {
      question: stripCatalogAnswers(question, reveal),
      response: aq
        ? {
            selectedOption: aq.selected_option,
            numericalValue: aq.numerical_value,
            status: aq.status,
            activeSeconds: aq.active_seconds,
            answeredAt: aq.answered_at,
            position: aq.position,
            isCorrect: reveal ? aq.is_correct : null,
            marksAwarded: reveal ? aq.marks_awarded : null,
          }
        : null,
    };
  }).filter(Boolean);

  const { guest_id: _guest, ...pub } = attempt;
  return {
    attempt: {
      ...pub,
      marks_obtained: fullyRevealed ? attempt.marks_obtained : null,
      accuracy: fullyRevealed ? attempt.accuracy : null,
      correct_count: fullyRevealed ? attempt.correct_count : null,
      incorrect_count: fullyRevealed ? attempt.incorrect_count : null,
    },
    items: payloadItems,
    answersRevealed: fullyRevealed,
    state: browserState(state),
  };
}

export async function saveCatalogAnswer(
  state: CatalogAttemptState,
  input: {
    questionId: string;
    selectedOption?: string | null;
    numericalValue?: number | null;
    markedForReview?: boolean;
    activeSecondsDelta?: number;
  },
) {
  if (state.attempt.status !== "in_progress") {
    throw new AttemptError("Attempt is no longer in progress", 409);
  }
  const item = state.items.find((row) => row.question_id === input.questionId);
  if (!item) throw new AttemptError("Question is not part of this attempt", 404);
  const questions = await questionsForAttempt(state.attempt);
  const question = questions.get(input.questionId);
  if (!question) throw new AttemptError("Question not found", 404);

  const selected = input.selectedOption ?? null;
  const numerical = input.numericalValue ?? null;
  const attempted =
    (selected != null && selected !== "") || (numerical != null && !Number.isNaN(Number(numerical)));
  const marked = Boolean(input.markedForReview);
  let graded = false;
  let isCorrect: boolean | null = null;
  let marksAwarded: number | null = null;
  if (state.attempt.mode === "practice" && attempted) {
    const grade = gradeAnswer({
      type: question.type,
      selectedOption: selected,
      numericalValue: numerical,
      correctOption: question.correct_option,
      correctValue: question.correct_value,
      tolerance: question.value_tolerance,
      marks: question.marks,
      negativeMarks: question.negative_marks,
    });
    graded = grade.attempted;
    isCorrect = grade.isCorrect;
    marksAwarded = grade.marksAwarded;
  }

  const delta = Math.max(0, Math.floor(input.activeSecondsDelta ?? 0));
  const now = new Date().toISOString();
  item.selected_option = selected;
  item.numerical_value = numerical;
  item.is_correct = graded ? isCorrect : null;
  item.marks_awarded = graded ? marksAwarded : null;
  item.status = paletteStatus(attempted, marked);
  item.active_seconds += delta;
  item.first_seen_at ??= now;
  item.last_active_at = now;
  if (attempted) item.answered_at = now;
  state.attempt.total_active_seconds += delta;
  rememberCatalogAttempt(state);

  const reveal = state.attempt.mode === "practice" && attempted;
  return {
    ok: true,
    state: browserState(state),
    response: {
      questionId: input.questionId,
      selectedOption: item.selected_option,
      numericalValue: item.numerical_value,
      status: item.status,
      activeSeconds: item.active_seconds,
      isCorrect: reveal ? isCorrect : null,
      marksAwarded: reveal ? marksAwarded : null,
      graded: reveal ? graded : false,
      correctOption: reveal ? question.correct_option : null,
      correctValue: reveal ? question.correct_value : null,
      solutionLatex: reveal ? question.solution_latex : null,
    },
  };
}

export function navigateCatalogAttempt(
  state: CatalogAttemptState,
  input: {
    previousQuestionId?: string | null;
    nextQuestionId?: string | null;
    activeSecondsDelta?: number;
  },
) {
  if (state.attempt.status !== "in_progress") return state;
  const delta = Math.max(0, Math.floor(input.activeSecondsDelta ?? 0));
  const now = new Date().toISOString();
  if (input.previousQuestionId) {
    const prev = state.items.find((row) => row.question_id === input.previousQuestionId);
    if (prev) {
      prev.active_seconds += delta;
      prev.last_active_at = now;
      prev.first_seen_at ??= now;
      if (prev.status === "not_visited") prev.status = "not_answered";
    }
    state.attempt.total_active_seconds += delta;
  }
  if (input.nextQuestionId) {
    const next = state.items.find((row) => row.question_id === input.nextQuestionId);
    if (next) {
      next.first_seen_at ??= now;
      next.last_active_at = now;
      if (next.status === "not_visited") next.status = "not_answered";
    }
  }
  rememberCatalogAttempt(state);
  return state;
}

export async function submitCatalogAttempt(state: CatalogAttemptState) {
  if (state.attempt.status !== "in_progress") {
    throw new AttemptError("Attempt is no longer in progress", 409);
  }
  const questions = await questionsForAttempt(state.attempt);
  let correctCount = 0;
  let incorrectCount = 0;
  let unattemptedCount = 0;
  let marksObtained = 0;
  let totalMarks = 0;
  for (const item of state.items) {
    const question = questions.get(item.question_id);
    totalMarks += Number(question?.marks ?? 4);
    const attempted =
      (item.selected_option != null && item.selected_option !== "") || item.numerical_value != null;
    if (!attempted || !question) {
      unattemptedCount += 1;
      item.is_correct = null;
      item.marks_awarded = 0;
      continue;
    }
    const grade = gradeAnswer({
      type: question.type,
      selectedOption: item.selected_option,
      numericalValue: item.numerical_value,
      correctOption: question.correct_option,
      correctValue: question.correct_value,
      tolerance: question.value_tolerance,
      marks: question.marks,
      negativeMarks: question.negative_marks,
    });
    item.is_correct = grade.isCorrect;
    item.marks_awarded = grade.marksAwarded;
    marksObtained += grade.marksAwarded;
    if (grade.isCorrect) correctCount += 1;
    else incorrectCount += 1;
  }
  const attempted = correctCount + incorrectCount;
  const status: AttemptStatus = "submitted";
  state.attempt.status = status;
  state.attempt.submitted_at = new Date().toISOString();
  state.attempt.correct_count = correctCount;
  state.attempt.incorrect_count = incorrectCount;
  state.attempt.unattempted_count = unattemptedCount;
  state.attempt.marks_obtained = marksObtained;
  state.attempt.total_marks = totalMarks;
  state.attempt.accuracy = attempted > 0 ? correctCount / attempted : null;
  rememberCatalogAttempt(state);
  const { guest_id: _guest, ...pub } = state.attempt;
  return {
    ok: true,
    state: browserState(state),
    attempt: pub,
    summary: {
      correctCount,
      incorrectCount,
      unattemptedCount,
      marksObtained,
      totalMarks,
      accuracy: state.attempt.accuracy,
    },
  };
}

export async function catalogAttemptReport(state: CatalogAttemptState) {
  if (state.attempt.status !== "submitted" && state.attempt.status !== "expired") {
    throw new AttemptError("Report available after submission", 409);
  }
  const questions = await questionsForAttempt(state.attempt);
  const rows = state.items.map((item) => {
    const question = questions.get(item.question_id);
    return {
      position: item.position,
      questionId: item.question_id,
      subjectId: question?.subject_id ?? null,
      chapterId: question?.chapter_id ?? null,
      chapterName: question?.chapter_name ?? null,
      year: question?.year ?? null,
      type: question?.type ?? null,
      qNo: question?.q_no ?? null,
      stemPreview: (question?.stem_latex || "").slice(0, 400),
      selectedOption: item.selected_option,
      numericalValue: item.numerical_value,
      correctOption: question?.correct_option ?? null,
      correctValue: question?.correct_value ?? null,
      isCorrect: item.is_correct,
      marksAwarded: item.marks_awarded,
      status: item.status,
      activeSeconds: item.active_seconds,
    };
  });
  const bySubject = new Map<
    string,
    { subjectId: string; correct: number; incorrect: number; unattempted: number; marks: number }
  >();
  for (const row of rows) {
    const key = row.subjectId ?? "unknown";
    let bucket = bySubject.get(key);
    if (!bucket) {
      bucket = { subjectId: key, correct: 0, incorrect: 0, unattempted: 0, marks: 0 };
      bySubject.set(key, bucket);
    }
    if (row.isCorrect === true) bucket.correct += 1;
    else if (row.isCorrect === false) bucket.incorrect += 1;
    else bucket.unattempted += 1;
    bucket.marks += Number(row.marksAwarded ?? 0);
  }
  return {
    report: {
      attemptId: state.attempt.id,
      title: state.attempt.title,
      mode: state.attempt.mode,
      sourceType: state.attempt.source_type,
      startedAt: state.attempt.started_at,
      submittedAt: state.attempt.submitted_at,
      durationSeconds: state.attempt.duration_seconds,
      totalActiveSeconds: state.attempt.total_active_seconds,
      summary: {
        totalQuestions: state.attempt.question_ids.length,
        correctCount: state.attempt.correct_count,
        incorrectCount: state.attempt.incorrect_count,
        unattemptedCount: state.attempt.unattempted_count,
        marksObtained: state.attempt.marks_obtained,
        totalMarks: state.attempt.total_marks,
        accuracy: state.attempt.accuracy,
      },
      bySubject: [...bySubject.values()],
      questions: rows,
    },
    state: browserState(state),
  };
}
