import type { Metadata } from "next";
import Link from "next/link";
import { PaperProgress } from "@/components/advanced/PaperProgress";
import { Sketch } from "@/components/Sketch";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTabs } from "@/components/ui/SectionTabs";
import { neetPapers } from "@/lib/neet";

export const metadata: Metadata = {
  title: "NEET previous year papers — Every PYQ",
  description: "Practise every NEET (UG) and AIPMT paper year by year with answers and solutions, or take a timed test.",
};

export default function NeetPage() {
  const papers = neetPapers();
  const years = [...new Set(papers.map((p) => p.year))];
  const questions = papers.reduce((sum, p) => sum + p.questions, 0);
  return (
    <div className="space-y-6">
      <PageHeader title="NEET papers" sketch={<Sketch name="helix" />}>
        NEET (UG) and AIPMT papers from {years.at(-1)} to {years[0]}: {questions.toLocaleString("en-IN")} questions,
        each with a solution. The exam was called AIPMT until 2015, except in 2013. Until 2012 it had two stages,
        Prelims and Mains.
      </PageHeader>
      <SectionTabs set="neet" active="/neet" />
      <ul className="ruled lg:grid-cols-2">
        {years.map((year) => (
          <li key={year} data-tone="neet" id={`y${year}`} className="flex scroll-mt-24 items-start gap-3 sm:gap-5">
            <h2 className="year w-18 shrink-0 pt-4 text-[1.625rem] leading-none sm:w-24 sm:text-[2rem]">
              <Link href={`/neet/years/${year}`} className="hover:underline" aria-label={`NEET ${year} papers`}>
                {year}
              </Link>
            </h2>
            <div className="flex-1 py-1.5">
              {papers
                .filter((p) => p.year === year)
                .map((p) => (
                  <Link key={p.id} href={`/neet/${p.id}`} className="row block -mx-3 px-3">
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
