import { answered, percent, type Counts } from "@/lib/results";
import { subjectLabel } from "@/lib/labels";

/** Share of correct answers in each subject, the most practised first. */
export function SubjectBars({ subjects }: { subjects: Record<string, Counts> }) {
  const rows = Object.entries(subjects).sort((a, b) => answered(b[1]) - answered(a[1]));
  return (
    <ul className="space-y-4">
      {rows.map(([subject, c]) => (
        <li key={subject} data-tone={subject}>
          <div className="flex justify-between gap-4">
            <span className="font-semibold">{subjectLabel(subject)}</span>
            <span>
              {percent(c)}%{" "}
              <span className="text-muted">
                ({c.right} of {answered(c)})
              </span>
            </span>
          </div>
          <div aria-hidden className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-border">
            <div className="h-full rounded-r-[4px] bg-tone" style={{ width: `${percent(c)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
