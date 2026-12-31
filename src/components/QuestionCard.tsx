"use client";

import { chapterLabel, questionTypeLabel, subjectLabel } from "@/lib/labels";
import { MathText } from "./MathText";
import { QuestionSheet } from "./QuestionSheet";

export function QuestionCard({
  qNo,
  subject,
  chapter,
  type,
  stem,
  images,
  tools,
}: {
  qNo?: number | null;
  subject?: string | null;
  chapter?: string | null;
  type?: string | null;
  stem: string;
  images?: Array<{ url: string; alt?: string | null }>;
  tools?: React.ReactNode;
}) {
  return (
    <QuestionSheet
      number={qNo}
      tone={subject}
      tools={tools}
      about={
        <p>
          {subject ? <span className="font-semibold text-tone">{subjectLabel(subject)}</span> : null}
          {subject && (chapter || type) ? ", " : null}
          {[chapterLabel(chapter), questionTypeLabel(type).toLowerCase()].filter(Boolean).join(", ")}
        </p>
      }
    >
      {/* Wide match-list maths scrolls inside its own line, not the page. */}
      <div className="max-w-[76ch] min-w-0 scroll-x text-lg leading-8 [&_.math-display]:max-w-full">
        <MathText latex={stem} />
      </div>
      {images?.length ? (
        <div className="mt-4 grid justify-items-start gap-3">
          {images.map((img) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={img.url}
              src={img.url}
              alt={img.alt || "Figure"}
              className="max-h-[24rem] w-auto max-w-full rounded-md bg-white p-2 ring-1 ring-border"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = "none";
              }}
            />
          ))}
        </div>
      ) : null}
    </QuestionSheet>
  );
}
