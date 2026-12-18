"use client";

import { MathText } from "./MathText";

export function QuestionCard({
  qNo,
  subject,
  chapter,
  type,
  stem,
  images,
}: {
  qNo?: number | null;
  subject?: string | null;
  chapter?: string | null;
  type?: string | null;
  stem: string;
  images?: Array<{ url: string; alt?: string | null }>;
}) {
  return (
    <div className="panel rounded-xl p-5">
      <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-muted">
        {qNo != null ? (
          <span className="rounded bg-[color-mix(in_oklab,var(--brand)_12%,transparent)] px-2 py-0.5 font-semibold text-brand-ink">
            Q{qNo}
          </span>
        ) : null}
        {subject ? <span className="capitalize">{subject}</span> : null}
        {chapter ? <span>· {chapter}</span> : null}
        {type ? <span>· {type.replaceAll("_", " ")}</span> : null}
      </div>
      {/* Long stems scroll vertically; wide match-list math scrolls inside, not the page */}
      <div className="max-h-[min(52vh,560px)] min-w-0 overflow-x-auto overflow-y-auto overscroll-contain pr-2 [scrollbar-gutter:stable]">
        <div className="min-w-0 text-[1.05rem] leading-8 [&_.math-display]:max-w-full">
          <MathText latex={stem} />
        </div>
        {images?.length ? (
          <div className="mt-4 grid gap-3">
            {images.map((img) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={img.url}
                src={img.url}
                alt={img.alt || "Figure"}
                className="max-h-[320px] w-auto max-w-full rounded-md border border-border bg-white"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = "none";
                }}
              />
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
