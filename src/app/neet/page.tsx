import type { Metadata } from "next";
import Link from "next/link";
import { PaperProgress } from "@/components/advanced/PaperProgress";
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
      <div>
        <h1 className="font-[family-name:var(--font-source-serif)] text-3xl font-semibold">NEET</h1>
        <p className="mt-1 max-w-2xl text-muted">
          NEET (UG) and AIPMT papers from {years.at(-1)} to {years[0]}: {papers.length} papers,{" "}
          {questions.toLocaleString("en-IN")} questions, each with a solution. In the objective papers a correct
          answer gets +4 and a wrong one −1. The exam was called AIPMT up to 2015 (in 2013 it was held as NEET).
          Up to 2012 it had two stages, Prelims and Mains; the early Mains papers were written (descriptive).
        </p>
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {years.map((year) => (
          <section key={year} className="panel rounded-xl p-4">
            <h2 className="font-[family-name:var(--font-source-serif)] text-2xl font-semibold">{year}</h2>
            <div className="mt-3 grid gap-2">
              {papers
                .filter((p) => p.year === year)
                .map((p) => (
                  <Link
                    key={p.id}
                    href={`/neet/${p.id}`}
                    className="rounded-lg border border-border bg-elevated p-3 transition hover:border-brand"
                  >
                    <div className="font-semibold">{p.title}</div>
                    <div className="text-sm text-muted">
                      {p.written ? `${p.questions} written questions` : `${p.questions} questions · ${p.marks} marks`}
                    </div>
                    <PaperProgress id={p.id} total={p.questions} />
                  </Link>
                ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
