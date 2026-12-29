import { FullscreenChoice } from "@/components/FullscreenChoice";
import { PracticeLink } from "@/components/PracticeStart";
import { PageHeader } from "@/components/ui/PageHeader";

/** Where a part's practice opens, and the paper that its progress belongs to. */
type PartPractice = { href: string; paperId: string; written?: boolean };

/** One paper: what it is, how to take it, and what is in it. The same for every exam. */
export function PaperPage({
  title,
  back,
  facts,
  progress,
  sketch,
  tone,
  launcher,
  parts,
  notes,
}: {
  title: string;
  back: { href: string; label: string };
  facts: React.ReactNode;
  progress?: React.ReactNode;
  sketch?: React.ReactNode;
  /** The exam, for its colour. */
  tone: "main" | "advanced" | "neet" | "bitsat" | "nda" | "ssc";
  launcher: React.ReactNode;
  parts: { title: string; rows: Array<{ key: string; name: string; detail: string; practice?: PartPractice }> };
  notes?: string[];
}) {
  return (
    <div className="space-y-8">
      <PageHeader title={title} back={back} sketch={sketch}>
        {facts}
        {progress}
      </PageHeader>
      <div data-tone={tone}>{launcher}</div>
      <div className="grid gap-8 md:grid-cols-2">
        <section>
          <h2>{parts.title}</h2>
          <ul className="mt-3 -ml-3.5">
            {parts.rows.map((r) => {
              const body = (
                <>
                  <span className="flex items-center gap-3 font-semibold">
                    <span aria-hidden className="size-3 rounded-full bg-tone" /> {r.name}
                  </span>
                  <span className="text-right text-muted">{r.detail}</span>
                </>
              );
              return (
                <li key={r.key} data-tone={r.key}>
                  {r.practice ? (
                    <PracticeLink {...r.practice} facts={`${r.name}: ${r.detail}`} className="row">
                      {body}
                    </PracticeLink>
                  ) : (
                    <div className="row">{body}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
        {notes?.length ? (
          <section>
            <h2>About this paper</h2>
            <ul className="mt-3 max-w-[60ch] list-disc space-y-2 pl-5">
              {notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </div>
  );
}

/** Practice and timed test, side by side, each saying what it does. */
export function ModeChoice({
  practice,
  test,
  solutions = true,
}: {
  practice: React.ReactNode;
  test: React.ReactNode;
  /** False while a paper has answers but no worked solutions. */
  solutions?: boolean;
}) {
  return (
    <div className="space-y-3">
      <div className="grid gap-3 md:grid-cols-2">
      <section className="panel margin-sheet flex flex-col items-start rounded-xl py-5 pr-5 pl-12 [--margin:2rem] sm:py-6 sm:pr-6 sm:pl-14 sm:[--margin:2.5rem]">
        <h2 className="text-2xl tracking-[-0.025em]">Practice</h2>
        <p className="mt-1 mb-5 max-w-[44ch] text-muted">
          {solutions ? "Check each answer and read its solution straight away." : "Check each answer straight away."} No time limit.
        </p>
        <div className="mt-auto">{practice}</div>
      </section>
      <section className="board flex flex-col items-start rounded-xl p-5 shadow-[inset_0_0_0_1px_rgb(0_0_0/0.15),0_6px_0_-2px_#a0703f] sm:p-6">
        <h2 className="text-2xl tracking-[-0.025em]">Timed test</h2>
        <p className="mt-1 mb-5 max-w-[44ch] text-muted">
          Sit the paper with the real time and marking. Answers appear after you submit.
        </p>
        <div className="mt-auto">{test}</div>
      </section>
    </div>
      <FullscreenChoice />
    </div>
  );
}
