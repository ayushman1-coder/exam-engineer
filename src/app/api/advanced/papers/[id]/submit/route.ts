import { advancedPack } from "@/lib/advanced";
import { cleanAdvancedResponse, gradeAdvanced } from "@/lib/advanced-marking";
import type { AdvancedResult, AdvancedSubjectScore } from "@/lib/advanced-types";
import { TEST_BYTES, json, jsonError, readJson, requireSameOrigin } from "@/lib/http";
import { countAnswers } from "@/lib/question-stats";

/** Test mode: mark the whole paper. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = requireSameOrigin(req);
  if (denied) return denied;
  const { id } = await ctx.params;
  const body = (await readJson(req, TEST_BYTES).catch(() => null)) as { responses?: Record<string, unknown> } | null;
  try {
    const pack = await advancedPack(id);
    if (!pack) return jsonError("Paper not found", 404);
    const results: Record<string, AdvancedResult> = {};
    const subjects = new Map<string, AdvancedSubjectScore>();
    for (const q of pack.questions) {
      const result = gradeAdvanced(q, cleanAdvancedResponse(body?.responses?.[q.id]));
      results[q.id] = result;
      const row = subjects.get(q.subject) || {
        subject: q.subject,
        marks: 0,
        total: 0,
        correct: 0,
        partial: 0,
        incorrect: 0,
        unattempted: 0,
      };
      row.marks += result.marks;
      if (q.cancelled !== "zero") row.total += q.marking.full;
      if (result.outcome !== "cancelled") row[result.outcome] += 1;
      subjects.set(q.subject, row);
    }
    countAnswers(Object.entries(results).map(([q, r]) => ({ id: q, outcome: r.outcome })), body);
    const list = [...subjects.values()];
    return json({
      result: {
        marks: list.reduce((sum, s) => sum + s.marks, 0),
        total: list.reduce((sum, s) => sum + s.total, 0),
        subjects: list,
        results,
      },
    });
  } catch (err) {
    console.error("advanced/submit", err);
    return jsonError("Could not mark this test", 500);
  }
}
