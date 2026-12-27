import type { Metadata } from "next";
import Link from "next/link";
import { PaperProgress } from "@/components/advanced/PaperProgress";
import { Sketch } from "@/components/Sketch";
import { PageHeader } from "@/components/ui/PageHeader";
import { bitsatPapers } from "@/lib/bitsat";
import { durationText } from "@/lib/duration";
import { subjectLabel } from "@/lib/labels";

export const metadata: Metadata = {
  title: "BITSAT practice — Exam Engineer",
  description: "Full-length BITSAT practice papers with solutions and a timed test.",
};

export default function BitsatPage() {
  const papers = bitsatPapers();
  return (
    <div className="space-y-10">
      <PageHeader title="BITSAT" sketch={<Sketch name="stopwatch" />}>
        Practice papers on the BITSAT pattern: Physics, Chemistry, English, Logical Reasoning and Mathematics, with a
        solution to every question.
      </PageHeader>

      <section>
        <h2 className="text-2xl">Practice papers</h2>
        <p className="mt-1 mb-4 max-w-[65ch]">
          The questions are original, written for this site. They did not come in a real BITSAT.
        </p>
        <ul className="grid gap-3 lg:grid-cols-2">
          {papers.map((p) => (
            <li key={p.id} data-tone="bitsat" className="panel rounded-xl p-2">
              <Link href={`/bitsat/${p.id}`} className="row block">
                <span className="block font-semibold">{p.title}</span>
                <span className="block text-sm text-muted">
                  {p.questions} questions, {p.marks} marks, {durationText(p.durationSeconds)}
                </span>
                <PaperProgress id={p.id} total={p.questions} />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {papers.map((p) => (
        <section key={p.id}>
          <h2 className="text-2xl">Practise one subject</h2>
          <p className="mt-1 mb-4">From {p.title}, with no time limit.</p>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Object.entries(p.subjects).map(([subject, s]) => (
              <li key={subject} data-tone={subject}>
                <Link href={`/bitsat/${p.id}/practice?subject=${subject}`} className="block rounded-xl bg-tone-tint p-4 hover:underline">
                  <span className="block font-semibold text-tone">{subjectLabel(subject)}</span>
                  <span className="block text-sm">{s.questions} questions</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
