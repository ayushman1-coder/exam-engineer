/**
 * How all visitors together did on each question: counts only, never who answered or when.
 * Kept in the optional D1 database `STATS`. Without it nothing is counted and nothing is shown.
 */
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { AdvancedOutcome } from "./advanced-types";
import type { PublicStats } from "./use-question-stats";

type Statement = { bind(...values: unknown[]): Statement; run(): Promise<unknown>; all<T>(): Promise<{ results: T[] }> };
type Database = { prepare(sql: string): Statement };

/** Below this number of answers an average says little, and one visitor could recognise their own. */
export const MIN_ANSWERS = 20;
/** A question left open for longer than this was probably forgotten. */
const MAX_SECONDS = 1800;

function context() {
  try {
    const { env, ctx } = getCloudflareContext();
    const db = (env as unknown as { STATS?: Database }).STATS;
    return db ? { db, ctx } : null;
  } catch {
    // `next dev` and `next start` run without the Worker.
    return null;
  }
}

export type Counted = { id: string; outcome: AdvancedOutcome };

const ADD = `insert into question_stats (question_id, correct, partial, incorrect, skipped, timed, seconds)
select value->>'id', value->>'c', value->>'p', value->>'w', value->>'s', value->>'t', value->>'n' from json_each(?1) where true
on conflict (question_id) do update set
  correct = correct + excluded.correct,
  partial = partial + excluded.partial,
  incorrect = incorrect + excluded.incorrect,
  skipped = skipped + excluded.skipped,
  timed = timed + excluded.timed,
  seconds = seconds + excluded.seconds`;

/** Adds marked answers to the counts after the response is sent. `body` is the request: it says if and with which times to count. */
export function countAnswers(answers: Counted[], body: unknown) {
  const { count, seconds } = (body || {}) as { count?: unknown; seconds?: unknown };
  if (count !== true) return;
  const site = context();
  if (!site) return;
  const times = (seconds && typeof seconds === "object" ? seconds : {}) as Record<string, unknown>;
  const rows = answers.flatMap(({ id, outcome }) => {
    const spent = Number(times[id]);
    const known = Number.isFinite(spent) && spent >= 1;
    const tried = outcome === "correct" || outcome === "partial" || outcome === "incorrect";
    // Left blank counts only when the question was opened.
    if (!tried && !(outcome === "unattempted" && known)) return [];
    const timed = tried && known && spent <= MAX_SECONDS;
    return [
      {
        id,
        c: +(outcome === "correct"),
        p: +(outcome === "partial"),
        w: +(outcome === "incorrect"),
        s: +!tried,
        t: +timed,
        n: timed ? Math.round(spent) : 0,
      },
    ];
  });
  if (!rows.length) return;
  site.ctx.waitUntil(
    site.db
      .prepare(ADD)
      .bind(JSON.stringify(rows))
      .run()
      .catch((err) => console.error("question-stats/add", err)),
  );
}

type Row = { question_id: string; correct: number; partial: number; incorrect: number; skipped: number; timed: number; seconds: number };

export async function readStats(ids: string[]): Promise<PublicStats> {
  const site = context();
  if (!site) return { on: false, stats: {} };
  const { results } = await site.db
    .prepare(`select * from question_stats where question_id in (select value from json_each(?1))`)
    .bind(JSON.stringify(ids))
    .all<Row>();
  const stats: PublicStats["stats"] = {};
  for (const r of results) {
    const answers = r.correct + r.partial + r.incorrect;
    if (answers < MIN_ANSWERS) continue;
    stats[r.question_id] = {
      answers,
      right: Math.round((r.correct / answers) * 100),
      skipped: Math.round((r.skipped / (answers + r.skipped)) * 100),
      seconds: r.timed >= MIN_ANSWERS ? Math.round(r.seconds / r.timed) : null,
    };
  }
  return { on: true, stats };
}
