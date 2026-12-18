import type { QuestionFilters } from "./questions";
import { boolParam, csvParam, intCsvParam } from "./http";

/** Parse shared question filter query params into QuestionFilters. */
export function parseQuestionFilters(
  sp: URLSearchParams,
  guestId?: string,
): QuestionFilters {
  const f: QuestionFilters = {};

  const subjects = csvParam(sp.get("subjects") ?? sp.get("subject"));
  if (subjects) f.subjectIds = subjects;

  const chapters = csvParam(sp.get("chapters") ?? sp.get("chapter"));
  if (chapters) f.chapterIds = chapters;

  const topics = csvParam(sp.get("topics") ?? sp.get("topic"));
  if (topics) f.topicIds = topics;

  const years = intCsvParam(sp.get("years") ?? sp.get("year"));
  if (years) f.years = years;

  const sessions = csvParam(sp.get("sessions") ?? sp.get("session"));
  if (sessions) f.sessions = sessions;

  const dates = csvParam(sp.get("dates") ?? sp.get("examDates") ?? sp.get("date"));
  if (dates) f.examDates = dates;

  const shifts = intCsvParam(sp.get("shifts") ?? sp.get("shift"));
  if (shifts) f.shifts = shifts;

  const types = csvParam(sp.get("types") ?? sp.get("type"));
  if (types) f.types = types;

  const difficulties = csvParam(sp.get("difficulties") ?? sp.get("difficulty"));
  if (difficulties) f.difficulties = difficulties;

  const paperId = sp.get("paperId")?.trim();
  if (paperId) f.paperId = paperId;

  const search = sp.get("search")?.trim() || sp.get("q")?.trim();
  if (search) f.search = search;

  if (guestId) {
    if (boolParam(sp.get("bookmarked"))) f.bookmarkedGuestId = guestId;
    if (boolParam(sp.get("incorrect"))) f.onlyIncorrectForGuest = guestId;
    if (boolParam(sp.get("unattempted"))) f.onlyUnattemptedForGuest = guestId;
  }

  const limit = sp.get("limit");
  if (limit != null && limit !== "") {
    const n = Number(limit);
    if (Number.isFinite(n)) f.limit = n;
  }
  const offset = sp.get("offset");
  if (offset != null && offset !== "") {
    const n = Number(offset);
    if (Number.isFinite(n)) f.offset = n;
  }

  const order = sp.get("order");
  if (order === "original" || order === "random" || order === "q_no") {
    f.order = order;
  }

  return f;
}

export function filterFromJson(
  raw: unknown,
  guestId?: string,
): QuestionFilters {
  if (!raw || typeof raw !== "object") return {};
  const o = raw as Record<string, unknown>;
  const asStrArr = (v: unknown): string[] | undefined => {
    if (!Array.isArray(v)) return undefined;
    const out = v.map(String).filter(Boolean);
    return out.length ? out : undefined;
  };
  const asNumArr = (v: unknown): number[] | undefined => {
    if (!Array.isArray(v)) return undefined;
    const out = v.map(Number).filter((n) => Number.isFinite(n));
    return out.length ? out : undefined;
  };

  const f: QuestionFilters = {};
  const subjects = asStrArr(o.subjectIds ?? o.subjects);
  if (subjects) f.subjectIds = subjects;
  const chapters = asStrArr(o.chapterIds ?? o.chapters);
  if (chapters) f.chapterIds = chapters;
  const topics = asStrArr(o.topicIds ?? o.topics);
  if (topics) f.topicIds = topics;
  const years = asNumArr(o.years);
  if (years) f.years = years;
  const sessions = asStrArr(o.sessions);
  if (sessions) f.sessions = sessions;
  const examDates = asStrArr(o.examDates ?? o.dates);
  if (examDates) f.examDates = examDates;
  const shifts = asNumArr(o.shifts);
  if (shifts) f.shifts = shifts;
  const types = asStrArr(o.types);
  if (types) f.types = types;
  const difficulties = asStrArr(o.difficulties);
  if (difficulties) f.difficulties = difficulties;
  if (typeof o.paperId === "string" && o.paperId) f.paperId = o.paperId;
  if (typeof o.search === "string" && o.search.trim()) f.search = o.search.trim();

  if (guestId) {
    if (
      o.bookmarked === true ||
      o.bookmarkedGuestId === true ||
      o.bookmarkedGuestId === guestId
    ) {
      f.bookmarkedGuestId = guestId;
    }
    if (
      o.incorrect === true ||
      o.onlyIncorrect === true ||
      o.onlyIncorrectForGuest === true ||
      o.onlyIncorrectForGuest === guestId
    ) {
      f.onlyIncorrectForGuest = guestId;
    }
    if (
      o.unattempted === true ||
      o.onlyUnattempted === true ||
      o.onlyUnattemptedForGuest === true ||
      o.onlyUnattemptedForGuest === guestId
    ) {
      f.onlyUnattemptedForGuest = guestId;
    }
  }

  if (o.order === "original" || o.order === "random" || o.order === "q_no") {
    f.order = o.order;
  }

  return f;
}
