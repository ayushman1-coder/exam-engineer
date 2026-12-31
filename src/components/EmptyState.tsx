import Link from "next/link";
import { EXAM_PLACES } from "@/lib/exams";

/** A page with nothing on it yet: what will appear here, and where to begin. */
export function EmptyState({
  title,
  body,
  action,
  exams = false,
}: {
  title: string;
  body: string;
  action?: { href: string; label: string };
  /** Offer every exam as a place to begin. */
  exams?: boolean;
}) {
  return (
    <div className="panel margin-sheet rounded-xl py-7 pr-5 pl-12 [--margin:2rem] sm:py-10 sm:pr-10 sm:pl-24 sm:[--margin:4.25rem]">
      <h2 className="text-2xl">{title}</h2>
      <p className="mt-2 max-w-[56ch] text-muted">{body}</p>
      {action ? (
        <Link href={action.href} className="btn btn-primary mt-6">
          {action.label}
        </Link>
      ) : null}
      {exams ? (
        <ul aria-label="Exams" className="mt-6 flex flex-wrap gap-2">
          {EXAM_PLACES.map((e) => (
            <li key={e.key}>
              <Link href={e.href} data-tone={e.key} className="chip min-h-11 border-tone font-semibold text-tone">
                {e.label}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
