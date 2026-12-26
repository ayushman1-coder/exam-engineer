import type { QuestionFilters } from "./questions";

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
