import Link from "next/link";
import { FullscreenChoice } from "@/components/FullscreenChoice";
import { PageHeader } from "@/components/ui/PageHeader";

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
  tone: "main" | "advanced" | "neet" | "bitsat";
  launcher: React.ReactNode;
  parts: { title: string; rows: Array<{ key: string; name: string; detail: string; href?: string }> };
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
                  {r.href ? (
                    <Link href={r.href} className="row">
                      {body}
                    </Link>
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
export function ModeChoice({ practice, test }: { practice: React.ReactNode; test: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <div className="grid gap-3 md:grid-cols-2">
      <section className="panel flex flex-col items-start rounded-xl p-5 sm:p-6">
        <h2>Practice</h2>
        <p className="mt-1 mb-5 max-w-[44ch]">Check each answer and read its solution straight away. No time limit.</p>
        <div className="mt-auto">{practice}</div>
      </section>
      <section className="flex flex-col items-start rounded-xl bg-tone-tint p-5 sm:p-6">
        <h2 className="text-tone">Timed test</h2>
        <p className="mt-1 mb-5 max-w-[44ch]">
          Sit the paper with the real time and marking. Answers appear after you submit.
        </p>
        <div className="mt-auto">{test}</div>
      </section>
    </div>
      <FullscreenChoice />
    </div>
  );
}
