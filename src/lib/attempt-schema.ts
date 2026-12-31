import { z } from "zod";

/** Each chapter is one file to unpack, so a request may not ask for all of them. */
export const MAX_CHAPTERS = 10;

const text = (max: number) => z.string().max(max);
const count = z.number().int().min(0).max(1e9);
const score = z.number().finite().nullable();

/** A JEE Main attempt as the browser keeps it: checked when it comes back to the server or out of a progress file. Unknown fields are dropped. */
export const attemptStateSchema = z.object({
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
