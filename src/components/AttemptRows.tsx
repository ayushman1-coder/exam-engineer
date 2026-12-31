import Link from "next/link";
import type { DeviceAttempt } from "@/lib/attempt-state";
import { dateLabel, marks } from "@/lib/labels";

/** Marks for a test. A practice set is judged on what was tried, not on the whole paper. */
export function AttemptScore({ attempt: a }: { attempt: DeviceAttempt }) {
  if (a.mode === "test") return `${marks(a.marks_obtained)} of ${a.total_marks ?? 0} marks`;
  const right = a.correct_count ?? 0;
  return `${right} of ${right + (a.incorrect_count ?? 0)} correct`;
}

export function AttemptRows({ attempts }: { attempts: DeviceAttempt[] }) {
  return (
    <ul className="panel rounded-xl p-2">
      {attempts.map((a) => (
        <li key={a.id}>
          <Link href={`/attempt/${a.id}`} className="row">
            <span className="min-w-0">
              <span className="block font-semibold">{a.title.replaceAll(" · ", ", ")}</span>
              <span className="block text-sm text-muted">
                {a.mode === "test" ? "Timed test" : "Practice"}
                {a.started_at ? `, ${dateLabel(a.started_at)}` : ""}
              </span>
            </span>
            <span className="shrink-0 text-right font-semibold">
              {a.status === "in_progress" ? (
                <span className="text-brand">Continue</span>
              ) : (
                <AttemptScore attempt={a} />
              )}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
