import { chapterLabel, subjectLabel } from "@/lib/labels";
import { AdvancedText } from "./advanced/AdvancedText";
import { MathText } from "./MathText";

/** Start of a question in a list. Long questions fade out instead of being cut in the middle of a formula. */
export function QuestionPreview({
  question: q,
  children,
}: {
  question: {
    subject_id?: string | null;
    chapter_name?: string | null;
    year?: number | null;
    stem_latex?: string | null;
    source?: string | null;
  };
  children?: React.ReactNode;
}) {
  return (
    <li className="panel rounded-xl p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-muted">
          {[subjectLabel(q.subject_id), chapterLabel(q.chapter_name), q.source || q.year].filter(Boolean).join(", ")}
        </p>
        {children}
      </div>
      <div className="mt-1 max-h-32 max-w-[78ch] overflow-hidden [mask-image:linear-gradient(to_bottom,#000_5.5rem,transparent_8rem)]">
        {q.source && !q.source.startsWith("JEE Main") ? <AdvancedText text={q.stem_latex || ""} /> : <MathText latex={q.stem_latex || ""} />}
      </div>
    </li>
  );
}
