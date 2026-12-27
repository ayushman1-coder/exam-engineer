"use client";

import { chapterLabel, questionTypeLabel, subjectLabel } from "@/lib/labels";
import { MathText } from "./MathText";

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
    <section className="panel margin-sheet rounded-xl [--margin:2.75rem] sm:[--margin:4.25rem]" data-tone={subject || undefined}>
      <div className="grid grid-cols-[var(--margin)_minmax(0,1fr)]">
        <div className="pt-5 text-center sm:pt-6">
          {qNo != null ? (
            <h2 className="font-display text-[1.375rem] leading-none font-extrabold tracking-[-0.03em] tabular-nums sm:text-[1.75rem]">
              <span className="sr-only">Question </span>
              {qNo}
            </h2>
          ) : null}
        </div>
        <div className="min-w-0 px-4 pt-4 pb-5 sm:px-6 sm:pt-5 sm:pb-6">
          <div className="mb-3 flex items-start justify-between gap-3">
            <p className="pt-1 text-sm text-muted">
              {subject ? <span className="font-semibold text-tone">{subjectLabel(subject)}</span> : null}
              {subject && (chapter || type) ? ", " : null}
              {[chapterLabel(chapter), questionTypeLabel(type).toLowerCase()].filter(Boolean).join(", ")}
            </p>
            {tools ? <div className="-mt-1.5 -mr-2 flex">{tools}</div> : null}
          </div>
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
        </div>
      </div>
    </section>
  );
}
