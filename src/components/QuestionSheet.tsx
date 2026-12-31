/** The sheet a question is printed on: its number sits left of the margin line. The same for every exam. */
export function QuestionSheet({
  number,
  tone,
  about,
  tools,
  children,
}: {
  number?: number | string | null;
  /** The subject, for its colour. */
  tone?: string | null;
  /** The line above the question: subject, chapter or paper, marking. */
  about: React.ReactNode;
  tools?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="panel margin-sheet rounded-xl [--margin:2.75rem] sm:[--margin:4.25rem]" data-tone={tone || undefined}>
      <div className="grid grid-cols-[var(--margin)_minmax(0,1fr)]">
        <div className="pt-5 text-center sm:pt-6">
          {number != null ? (
            <h2 className="font-display text-[1.25rem] leading-none font-extrabold tracking-[-0.03em] tabular-nums sm:text-[1.625rem]">
              <span className="sr-only">Question </span>
              {number}
            </h2>
          ) : null}
        </div>
        <div className="min-w-0 px-4 pt-4 pb-5 sm:px-6 sm:pt-5 sm:pb-6">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div className="pt-1 text-sm text-muted">{about}</div>
            {tools ? <div className="-mt-1.5 -mr-2 flex">{tools}</div> : null}
          </div>
          {children}
        </div>
      </div>
    </section>
  );
}
