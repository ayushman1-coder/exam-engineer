import { json, jsonError } from "@/lib/http";
import { searchQuestions } from "@/lib/search";
import type { SearchExam } from "@/lib/search-types";
import { SEARCH_EXAMS } from "@/lib/search-words.mjs";

/** Questions of every exam that have all the words, newest first. Answers are never in the index. */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const q = (sp.get("q") ?? "").trim().slice(0, 100);
  if (q.length < 2) return jsonError("Type at least two letters", 400);
  const exam = sp.get("exam") || undefined;
  if (exam && !SEARCH_EXAMS.includes(exam)) return jsonError("Invalid request", 400);
  const whole = (name: string, fallback: number, max: number) =>
    Math.min(Math.max(Math.floor(Number(sp.get(name) ?? fallback)) || 0, 0), max);
  try {
    return json(
      await searchQuestions(q, {
        exam: exam as SearchExam | undefined,
        subject: sp.get("subject")?.slice(0, 40) || undefined,
        offset: whole("offset", 0, 100_000),
        limit: Math.max(1, whole("limit", 30, 50)),
      }),
    );
  } catch (err) {
    console.error("search", err);
    return jsonError("Search is unavailable", 503);
  }
}
