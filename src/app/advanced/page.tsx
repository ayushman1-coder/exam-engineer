import type { Metadata } from "next";
import Link from "next/link";
import { PaperProgress } from "@/components/advanced/PaperProgress";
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
      <PageHeader title="JEE Advanced papers">
        Paper 1 and Paper 2 of every year from {years.at(-1)} to {years[0]}: {questions.toLocaleString("en-IN")}{" "}
        questions, each with a solution. The exam was called IIT-JEE until 2012.
      </PageHeader>
      <SectionTabs set="advanced" active="/advanced" />
      <ul className="grid gap-3 lg:grid-cols-2">
        {years.map((year) => (
          <li key={year} className="panel flex items-center gap-1 rounded-xl p-2 sm:gap-3">
            <h2 className="w-16 shrink-0 pl-2 sm:w-20 sm:pl-3 sm:text-2xl">{year}</h2>
            <div className="grid flex-1 grid-cols-2">
              {papers
                .filter((p) => p.year === year)
                .sort((a, b) => a.paper - b.paper)
                .map((p) => (
                  <Link key={p.id} href={`/advanced/${p.id}`} className="row block">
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
