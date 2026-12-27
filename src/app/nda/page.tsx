import type { Metadata } from "next";
import Link from "next/link";
import { PaperProgress } from "@/components/advanced/PaperProgress";
import { Sketch } from "@/components/Sketch";
import { PageHeader } from "@/components/ui/PageHeader";
import { durationText } from "@/lib/duration";
import { subjectLabel } from "@/lib/labels";
import { ndaPapers } from "@/lib/nda";

export const metadata: Metadata = {
  title: "NDA practice — Exam Engineer",
  description: "Full-length NDA practice papers for Mathematics and the General Ability Test, with solutions and a timed test.",
};

export default function NdaPage() {
  const papers = ndaPapers();
  const subjects = [...new Set(papers.flatMap((p) => Object.keys(p.subjects)))];
  return (
    <div className="space-y-10">
      <PageHeader title="NDA" sketch={<Sketch name="compass" />}>
        Practice papers on the pattern of the National Defence Academy and Naval Academy exam: Mathematics and the General
        Ability Test, with a solution to every question.
      </PageHeader>

      <section>
        <h2 className="text-2xl">Practice papers</h2>
        <p className="mt-1 mb-4 max-w-[65ch]">
          The questions are original, written for this site. They did not come in a real NDA exam.
        </p>
        <ul className="ruled">
          {papers.map((p) => (
            <li key={p.id} data-tone="nda" className="py-1.5">
              <Link href={`/nda/${p.id}`} className="row block -mx-3 px-3">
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

      <section>
        <h2 className="text-2xl">Practise one subject</h2>
        <p className="mt-1 mb-4">From the papers above, with no time limit.</p>
        <ul className="ruled sm:grid-cols-2">
          {subjects.map((subject) => (
            <li key={subject} data-tone={subject} className="flex flex-wrap items-center justify-between gap-x-4 py-1">
              <span className="font-semibold text-tone">{subjectLabel(subject)}</span>
              <span className="flex gap-5">
                {papers
                  .filter((p) => p.subjects[subject])
                  .map((p) => (
                    <Link
                      key={p.id}
                      href={`/nda/${p.id}/practice?subject=${subject}`}
                      aria-label={`${subjectLabel(subject)}, paper ${p.set}, ${p.subjects[subject]!.questions} questions`}
                      className="link inline-flex min-h-11 items-center"
                    >
                      Paper {p.set}
                    </Link>
                  ))}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
