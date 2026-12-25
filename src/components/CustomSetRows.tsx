import Link from "next/link";
import { loadSummary, loadTest } from "@/lib/advanced-progress";
import { customSetHref, type CustomSet } from "@/lib/custom-sets";
import { count, dateLabel, marks } from "@/lib/labels";

function status(s: CustomSet) {
  if (s.mode === "test") {
    const done = loadTest(s.id)?.submitted;
    return done ? `${marks(done.marks)} of ${done.total}` : <span className="text-brand">Continue</span>;
  }
  return `${loadSummary(s.id).checked || 0} of ${s.ids.length} checked`;
}

/** Custom tests saved in this browser. Render only after the page has loaded in the browser. */
export function CustomSetRows({ sets }: { sets: CustomSet[] }) {
  return (
    <ul className="panel rounded-xl p-2">
      {sets.map((s) => (
        <li key={s.id}>
          <Link href={customSetHref(s)} className="row">
            <span className="min-w-0">
              <span className="block font-semibold">{s.title}</span>
              <span className="block text-sm text-muted">
                {s.mode === "test" ? "Timed test" : "Practice"}, {count(s.ids.length, "question")}, {dateLabel(s.createdAt)}
              </span>
            </span>
            <span className="shrink-0 text-right font-semibold">{status(s)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
