import type { Metadata } from "next";
import Link from "next/link";
import { PaperProgress } from "@/components/advanced/PaperProgress";
import { Sketch } from "@/components/Sketch";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTabs } from "@/components/ui/SectionTabs";
import { advancedPapers } from "@/lib/advanced";

export const metadata: Metadata = {
  title: "JEE Advanced previous year papers — Exam Engineer",
  description: "Practise JEE Advanced Paper 1 and Paper 2 with answers and solutions, or take a timed test.",
};

export default function AdvancedPage() {
  const papers = advancedPapers();
  const years = [...new Set(papers.map((p) => p.year))];
  const questions = papers.reduce((sum, p) => sum + p.questions, 0);
  return (
    <div className="space-y-6">
      <PageHeader title="JEE Advanced papers" sketch={<Sketch name="incline" />}>
        Paper 1 and Paper 2 of every year from {years.at(-1)} to {years[0]}: {questions.toLocaleString("en-IN")}{" "}
        questions, each with a solution. The exam was called IIT-JEE until 2012.
      </PageHeader>
      <SectionTabs set="advanced" active="/advanced" />
      <ul className="ruled lg:grid-cols-2">
        {years.map((year) => (
          <li key={year} data-tone="advanced" className="flex items-center gap-3 sm:gap-5">
            <h2 className="year w-18 shrink-0 text-[1.625rem] leading-none sm:w-24 sm:text-[2rem]">{year}</h2>
            <div className="grid flex-1 grid-cols-2 gap-2 py-1.5">
              {papers
                .filter((p) => p.year === year)
                .sort((a, b) => a.paper - b.paper)
                .map((p) => (
                  <Link key={p.id} href={`/advanced/${p.id}`} className="row block px-3">
                    <span className="block font-semibold">Paper {p.paper}</span>
                    <span className="block text-sm text-muted">
                      {p.questions} questions, {p.marks} marks
                    </span>
                    <PaperProgress id={p.id} total={p.questions} />
                  </Link>
                ))}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
