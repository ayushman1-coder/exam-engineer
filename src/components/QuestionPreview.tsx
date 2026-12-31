import { chapterLabel, subjectLabel } from "@/lib/labels";
import { AdvancedText } from "./advanced/AdvancedText";
import { MathText } from "./MathText";

/** Start of a question in a list. Long questions fade out instead of being cut in the middle of a formula. */
export function QuestionPreview({
  question: q,
  children,
}: {
  question: {
    id?: string;
    subject_id?: string | null;
    chapter_name?: string | null;
    year?: number | null;
    stem_latex?: string | null;
    source?: string | null;
  };
  children?: React.ReactNode;
}) {
  return (
    <li data-tone={q.subject_id || undefined} className="panel rounded-xl p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-muted">
          <span className="font-semibold text-tone">{subjectLabel(q.subject_id)}</span>
          {[null, chapterLabel(q.chapter_name) || null, q.source || q.year].filter((x, i) => i === 0 || x).join(", ")}
        </p>
        {children}
      </div>
      <div className="mt-1 max-h-32 max-w-[78ch] overflow-hidden [mask-image:linear-gradient(to_bottom,#000_5.5rem,transparent_8rem)]">
        {/* Only JEE Main ids have a colon. Its text goes through its own clean-up. */}
        {q.id && !q.id.includes(":") ? <AdvancedText text={q.stem_latex || ""} /> : <MathText latex={q.stem_latex || ""} />}
      </div>
    </li>
  );
}
