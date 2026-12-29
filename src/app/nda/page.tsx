import type { Metadata } from "next";
import Link from "next/link";
import { Sketch } from "@/components/Sketch";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTabs } from "@/components/ui/SectionTabs";
import { YearSquares } from "@/components/YearSquares";
import { count } from "@/lib/labels";
import { ndaExams, ndaPapers, ndaYears } from "@/lib/nda";

export const metadata: Metadata = {
  title: "NDA papers by year — Exam Engineer",
  description:
    "NDA & NA previous year papers and practice papers for Mathematics and the General Ability Test, with solutions and a timed test.",
};

export default function NdaPage() {
  const years = ndaYears();
  const practice = ndaPapers().filter((p) => !p.year);
  return (
    <div className="space-y-6">
      <PageHeader title="NDA papers" sketch={<Sketch name="compass" />}>
        Choose a year, then the exam and the paper. The exam is held twice a year, as (I) and (II). Each has two papers:
        Mathematics and the General Ability Test.
      </PageHeader>
      <SectionTabs set="nda" active="/nda" />
      <p className="text-sm text-muted">Each square is one paper. It fills in once you start it.</p>
      <ul className="ruled lg:grid-cols-2">
        {years.map((year) => {
          const exams = ndaExams(year);
          return (
            <li key={year} data-tone="nda">
              <Link href={`/nda/years/${year}`} className="row h-full items-center justify-start gap-5 sm:gap-7">
                <span className="w-24 shrink-0 py-3">
                  <span className="year block text-[2rem] leading-none">{year}</span>
                  <span className="mt-1 block text-sm text-muted tabular-nums">
                    {count(exams.reduce((n, e) => n + e.papers.length, 0), "paper")}
                  </span>
                </span>
                <YearSquares
                  tone="nda"
                  months={exams.map((e) => ({ name: `(${e.part}) ${e.month}`, ids: e.papers.map((p) => p.id) }))}
                />
              </Link>
            </li>
          );
        })}
      </ul>
      <section>
        <h2 className="mb-3 text-2xl">More practice</h2>
        <ul className="ruled">
          <li data-tone="nda">
            <Link href="/nda/practice-papers" className="row">
              <span>
                <span className="block font-semibold">Practice papers</span>
                <span className="block text-sm text-muted">Original questions on the NDA pattern, written for this site</span>
              </span>
              <span className="shrink-0 text-muted">{count(practice.length, "paper")}</span>
            </Link>
          </li>
        </ul>
      </section>
    </div>
  );
}
