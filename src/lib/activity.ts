import { sql, sqlOne } from "./db";

export type DailyActivityBump = {
  questionsSolved?: number;
  correct?: number;
  incorrect?: number;
  practiceSeconds?: number;
  testSeconds?: number;
  /** ISO date `YYYY-MM-DD`; defaults to today (UTC). */
  activityDate?: string;
};

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Upsert counters on daily_activity for a guest. */
export async function bumpDailyActivity(
  guestId: string,
  bump: DailyActivityBump,
): Promise<void> {
  const date = bump.activityDate ?? todayUtc();
  const questionsSolved = Math.max(0, Math.floor(bump.questionsSolved ?? 0));
  const correct = Math.max(0, Math.floor(bump.correct ?? 0));
  const incorrect = Math.max(0, Math.floor(bump.incorrect ?? 0));
  const practiceSeconds = Math.max(0, Math.floor(bump.practiceSeconds ?? 0));
  const testSeconds = Math.max(0, Math.floor(bump.testSeconds ?? 0));

  if (
    questionsSolved === 0 &&
    correct === 0 &&
    incorrect === 0 &&
    practiceSeconds === 0 &&
    testSeconds === 0
  ) {
    return;
  }

  await sql(
    `insert into daily_activity (
       guest_id, activity_date, questions_solved, correct_count, incorrect_count,
       practice_seconds, test_seconds
     ) values ($1, $2::date, $3, $4, $5, $6, $7)
     on conflict (guest_id, activity_date) do update set
       questions_solved = daily_activity.questions_solved + excluded.questions_solved,
       correct_count = daily_activity.correct_count + excluded.correct_count,
       incorrect_count = daily_activity.incorrect_count + excluded.incorrect_count,
       practice_seconds = daily_activity.practice_seconds + excluded.practice_seconds,
       test_seconds = daily_activity.test_seconds + excluded.test_seconds`,
    [guestId, date, questionsSolved, correct, incorrect, practiceSeconds, testSeconds],
  );
}

/**
 * Consecutive-day streak ending on today (UTC) or yesterday if no activity today.
 * A day counts if questions_solved > 0 or any study seconds > 0.
 */
export async function computeStreak(guestId: string): Promise<number> {
  const rows = await sql<{ activity_date: string }>(
    `select activity_date::text as activity_date
     from daily_activity
     where guest_id = $1
       and (questions_solved > 0 or practice_seconds > 0 or test_seconds > 0)
     order by activity_date desc
     limit 400`,
    [guestId],
  );
  if (!rows.length) return 0;

  const active = new Set(rows.map((r) => r.activity_date.slice(0, 10)));
  const today = todayUtc();
  const yesterday = new Date(`${today}T00:00:00.000Z`);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const yesterdayStr = yesterday.toISOString().slice(0, 10);

  let cursor: string;
  if (active.has(today)) cursor = today;
  else if (active.has(yesterdayStr)) cursor = yesterdayStr;
  else return 0;

  let streak = 0;
  while (active.has(cursor)) {
    streak += 1;
    const d = new Date(`${cursor}T00:00:00.000Z`);
    d.setUTCDate(d.getUTCDate() - 1);
    cursor = d.toISOString().slice(0, 10);
  }
  return streak;
}

export async function getDailyActivityRange(
  guestId: string,
  fromDate: string,
  toDate: string,
) {
  return sql<{
    activity_date: string;
    questions_solved: number;
    correct_count: number;
    incorrect_count: number;
    practice_seconds: number;
    test_seconds: number;
  }>(
    `select activity_date::text as activity_date,
            questions_solved, correct_count, incorrect_count,
            practice_seconds, test_seconds
     from daily_activity
     where guest_id = $1
       and activity_date >= $2::date
       and activity_date <= $3::date
     order by activity_date asc`,
    [guestId, fromDate, toDate],
  );
}

/** Activity rows covering the last `daysBack` days through today (UTC). */
export async function activityRange(guestId: string, daysBack: number) {
  const toDate = todayUtc();
  const from = new Date(`${toDate}T00:00:00.000Z`);
  from.setUTCDate(from.getUTCDate() - Math.max(0, Math.floor(daysBack)));
  const fromDate = from.toISOString().slice(0, 10);
  return getDailyActivityRange(guestId, fromDate, toDate);
}

export async function getLatestActivityDate(guestId: string): Promise<string | null> {
  const row = await sqlOne<{ activity_date: string }>(
    `select activity_date::text as activity_date
     from daily_activity
     where guest_id = $1
     order by activity_date desc
     limit 1`,
    [guestId],
  );
  return row?.activity_date?.slice(0, 10) ?? null;
}
