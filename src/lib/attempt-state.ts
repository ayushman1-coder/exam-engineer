/**
 * JEE Main progress kept in this browser: attempts, the subject of each question
 * in them, and bookmarks. The site works without a database, so this is the
 * record that history, revision and bookmarks fall back to.
 */
import { playerOutcomes } from "./advanced-progress";

const PREFIX = "exam-engineer-attempt:";
const SUBJECTS = "exam-engineer-subjects";
const BOOKMARKS = "exam-engineer-bookmarks";
const MAX_ATTEMPTS = 60;

export type DeviceAttempt = {
  id: string;
  title: string;
  mode: "practice" | "test";
  status: string;
  paper_id: string | null;
  started_at: string | null;
  submitted_at: string | null;
  total_marks: number | null;
  marks_obtained: number | null;
  accuracy: number | null;
  correct_count: number | null;
  incorrect_count: number | null;
  question_ids: string[];
};
type DeviceItem = { question_id: string; is_correct: boolean | null; active_seconds?: number };
type DeviceState = { attempt: DeviceAttempt; items: DeviceItem[]; savedAt?: number };

export type DeviceBookmark = {
  id: string;
  subject_id?: string | null;
  chapter_name?: string | null;
  year?: number | null;
  stem_latex?: string | null;
  /** The paper it comes from, for questions of the other exams. */
  source?: string | null;
};

// Storage can be blocked or full (private windows). Practice must still work without it.
function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function saveAttemptState(attemptId: string, state: unknown) {
  if (!attemptId || state == null) return;
  const isNew = read(PREFIX + attemptId) == null;
  const saved = write(PREFIX + attemptId, { ...(state as object), savedAt: Date.now() });
  if (!isNew && saved) return;
  // Make room: forget the oldest attempts.
  const old = deviceStates().slice(saved ? MAX_ATTEMPTS : 10);
  try {
    for (const s of old) localStorage.removeItem(PREFIX + s.attempt.id);
  } catch {
    /* storage is blocked */
  }
  if (!saved) write(PREFIX + attemptId, { ...(state as object), savedAt: Date.now() });
}

export function loadAttemptState(attemptId: string): unknown | null {
  if (!attemptId) return null;
  const state = read<DeviceState>(PREFIX + attemptId);
  if (!state) return null;
  const { savedAt: _savedAt, ...rest } = state;
  return rest;
}

export function rememberAttemptResponse(attemptId: string, payload: { state?: unknown } | null) {
  if (payload?.state) saveAttemptState(attemptId, payload.state);
}

/** Newest first. */
function deviceStates(): DeviceState[] {
  const list: DeviceState[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(PREFIX)) continue;
      const state = read<DeviceState>(key);
      if (state?.attempt?.id && Array.isArray(state.items)) list.push(state);
    }
  } catch {
    return [];
  }
  return list.sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
}

export const deviceAttempts = (): DeviceAttempt[] => deviceStates().map((s) => s.attempt);

export function rememberSubjects(pairs: Array<[string, string | null | undefined]>) {
  const all = read<Record<string, string>>(SUBJECTS) || {};
  let changed = false;
  for (const [id, subject] of pairs) {
    if (!subject || all[id] === subject) continue;
    all[id] = subject;
    changed = true;
  }
  if (changed) write(SUBJECTS, all);
}

export type DeviceStats = {
  solved: number;
  correct: number;
  incorrect: number;
  seconds: number;
  subjects: Array<{ subject: string; correct: number; solved: number }>;
};

export function deviceStats(): DeviceStats {
  const names = read<Record<string, string>>(SUBJECTS) || {};
  const subjects = new Map<string, { subject: string; correct: number; solved: number }>();
  const out: DeviceStats = { solved: 0, correct: 0, incorrect: 0, seconds: 0, subjects: [] };
  for (const { items } of deviceStates()) {
    for (const item of items) {
      out.seconds += item.active_seconds || 0;
      if (item.is_correct == null) continue;
      out.solved += 1;
      if (item.is_correct) out.correct += 1;
      else out.incorrect += 1;
      const subject = names[item.question_id];
      if (!subject) continue;
      const row = subjects.get(subject) || { subject, correct: 0, solved: 0 };
      row.solved += 1;
      if (item.is_correct) row.correct += 1;
      subjects.set(subject, row);
    }
  }
  out.subjects = [...subjects.values()];
  return out;
}

/**
 * Questions of every exam that were answered wrongly and not correctly since.
 * JEE Main sets have dates, so there the newest answer counts.
 */
export function deviceIncorrectIds(): string[] {
  const latest = new Map<string, boolean>();
  for (const { items } of deviceStates()) {
    for (const item of items) {
      if (item.is_correct != null && !latest.has(item.question_id)) latest.set(item.question_id, item.is_correct);
    }
  }
  const { wrong, right } = playerOutcomes();
  const main = [...latest].filter(([id, ok]) => !ok && !right.has(id)).map(([id]) => id);
  return [...new Set([...main, ...[...wrong].filter((id) => !right.has(id) && !latest.get(id))])];
}

export const deviceBookmarks = (): DeviceBookmark[] => read<DeviceBookmark[]>(BOOKMARKS) || [];
export const isDeviceBookmarked = (id: string) => deviceBookmarks().some((b) => b.id === id);

export function setDeviceBookmark(question: DeviceBookmark, on: boolean) {
  const rest = deviceBookmarks().filter((b) => b.id !== question.id);
  const { id, subject_id, chapter_name, year, stem_latex, source } = question;
  return write(BOOKMARKS, on ? [{ id, subject_id, chapter_name, year, stem_latex, source }, ...rest] : rest);
}
