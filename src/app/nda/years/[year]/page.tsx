import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NdaPaperRow } from "@/components/NdaPaperRow";
import { PageHeader } from "@/components/ui/PageHeader";
import { count } from "@/lib/labels";
import { ndaExams, ndaPaperName, ndaWithoutKey, ndaYears } from "@/lib/nda";

type Props = { params: Promise<{ year: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const year = Number((await params).year);
  return { title: ndaYears().includes(year) ? `NDA ${year} papers — Exam Engineer` : "Year not found" };
}

export default async function NdaYearPage({ params }: Props) {
  const year = Number((await params).year);
  const exams = ndaExams(year);
  if (!exams.length) notFound();
  const papers = exams.flatMap((e) => e.papers);
  const years = ndaYears();
  const at = years.indexOf(year);
  const missing = exams.length === 1 && exams[0]!.part !== "I and II" ? (exams[0]!.part === "I" ? "II" : "I") : null;

  return (
    <div className="space-y-10">
      <PageHeader title={`NDA ${year}`} back={{ href: "/nda", label: "All years" }}>
        {count(papers.length, "paper")}, {count(papers.reduce((n, p) => n + p.questions, 0), "question")}
      </PageHeader>
      <div className="grid gap-x-10 gap-y-10 lg:grid-cols-2" data-tone="nda">
        {exams.map((e) => {
          const own = e.papers.filter((p) => ndaWithoutKey(p.id));
          return (
            <section key={e.part}>
              <h2>
                NDA ({e.part}), {e.month}
              </h2>
              <p className="mt-1 text-muted">
                Held on {e.date}
                {e.part === "I and II" ? ". One exam was held for both (I) and (II) that year." : ""}
              </p>
              <ul className="mt-4 border-t-2 border-fg">
                {e.papers.map((p, i) => (
                  <NdaPaperRow key={p.id} paper={p} name={`Paper ${i + 1}: ${ndaPaperName(p)}`} />
                ))}
              </ul>
              {own.length ? (
                <p className="mt-3 max-w-[60ch] text-sm text-muted">
                  UPSC&apos;s answer key {own.length < e.papers.length ? `for ${own.map(ndaPaperName).join(" and ")} ` : ""}could not
                  be found, so the answers were worked out for this site.
                </p>
              ) : null}
              {year === 2026 && e.part === "II" ? (
                <p className="mt-3 max-w-[60ch] text-sm text-muted">Only UPSC&apos;s provisional answer key is out so far.</p>
              ) : null}
            </section>
          );
        })}
      </div>
      {missing ? (
        <p className="text-muted">
          The papers of NDA ({missing}) {year} are not on this site yet.
        </p>
      ) : null}
      <nav aria-label="Other years" className="flex justify-between">
        {years[at + 1] ? <Link className="btn btn-secondary" href={`/nda/years/${years[at + 1]}`}>{years[at + 1]} papers</Link> : <span />}
        {years[at - 1] ? <Link className="btn btn-secondary" href={`/nda/years/${years[at - 1]}`}>{years[at - 1]} papers</Link> : null}
      </nav>
    </div>
  );
}
