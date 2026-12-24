import type { Metadata } from "next";
import Link from "next/link";
import { AdvancedTabs } from "@/components/advanced/AdvancedTabs";
import { PaperProgress } from "@/components/advanced/PaperProgress";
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
      <div>
        <h1 className="font-[family-name:var(--font-source-serif)] text-3xl font-semibold">JEE Advanced</h1>
        <p className="mt-1 max-w-2xl text-muted">
          Paper 1 and Paper 2 of every year from {years.at(-1)} to {years[0]}: {papers.length} papers,{" "}
          {questions.toLocaleString("en-IN")} questions, each with a solution. The papers up to 2012 were
          called IIT-JEE.
        </p>
      </div>
      <AdvancedTabs active="years" />
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {years.map((year) => (
          <section key={year} className="panel rounded-xl p-4">
            <h2 className="font-[family-name:var(--font-source-serif)] text-2xl font-semibold">{year}</h2>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {papers
                .filter((p) => p.year === year)
                .sort((a, b) => a.paper - b.paper)
                .map((p) => (
                  <Link
                    key={p.id}
                    href={`/advanced/${p.id}`}
                    className="rounded-lg border border-border bg-elevated p-3 transition hover:border-brand"
                  >
                    <div className="font-semibold">Paper {p.paper}</div>
                    <div className="text-sm text-muted">
                      {p.questions} questions · {p.marks} marks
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
