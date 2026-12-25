import type { Metadata } from "next";
import Link from "next/link";
import { PaperProgress } from "@/components/advanced/PaperProgress";
import { PageHeader } from "@/components/ui/PageHeader";
import { neetPapers } from "@/lib/neet";

export const metadata: Metadata = {
  title: "NEET previous year papers — Exam Engineer",
  description: "Practise every NEET (UG) and AIPMT paper year by year with answers and solutions, or take a timed test.",
};

export default function NeetPage() {
  const papers = neetPapers();
  const years = [...new Set(papers.map((p) => p.year))];
  const questions = papers.reduce((sum, p) => sum + p.questions, 0);
  return (
    <div className="space-y-6">
      <PageHeader title="NEET papers">
        NEET (UG) and AIPMT papers from {years.at(-1)} to {years[0]}: {questions.toLocaleString("en-IN")} questions,
        each with a solution. The exam was called AIPMT until 2015, except in 2013. Until 2012 it had two stages,
        Prelims and Mains.
      </PageHeader>
      <ul className="grid items-start gap-3 lg:grid-cols-2">
        {years.map((year) => (
          <li key={year} id={`y${year}`} className="panel flex scroll-mt-24 items-start gap-1 rounded-xl p-2 sm:gap-3">
            <h2 className="w-16 shrink-0 pt-3 pl-2 sm:w-20 sm:pt-2.5 sm:pl-3 sm:text-2xl">{year}</h2>
            <div className="flex-1">
              {papers
                .filter((p) => p.year === year)
                .map((p) => (
                  <Link key={p.id} href={`/neet/${p.id}`} className="row block">
                    <span className="block font-semibold">{p.title}</span>
                    <span className="block text-sm text-muted">
                      {p.written ? `${p.questions} written questions` : `${p.questions} questions, ${p.marks} marks`}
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
