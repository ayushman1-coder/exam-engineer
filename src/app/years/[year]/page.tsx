import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MainPaperStatus } from "@/components/MainPaperStatus";
import { PageHeader } from "@/components/ui/PageHeader";
import { catalogPaperList, catalogYears } from "@/lib/catalog";
import { count, dateLabel, sittingLabel } from "@/lib/labels";

type Props = { params: Promise<{ year: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `JEE Main ${(await params).year} papers — Exam Engineer` };
}

export default async function YearPage({ params }: Props) {
  const year = Number((await params).year);
  const papers = catalogPaperList({ years: [year] });
  if (!papers.length) notFound();
  const months = [...new Set(papers.map((p) => p.session_label || "Other"))];
  const years = catalogYears().map((y) => y.year);
  const at = years.indexOf(year);

  return (
    <div className="space-y-8">
      <PageHeader title={`JEE Main ${year}`} back={{ href: "/years", label: "All years" }}>
        {count(papers.length, "paper")}, {count(papers.reduce((n, p) => n + p.question_count, 0), "question")}
      </PageHeader>
      {months.map((month) => {
        const list = papers.filter((p) => (p.session_label || "Other") === month);
        const dates = [...new Set(list.map((p) => p.exam_date))];
        return (
          <section key={month}>
            <h2>{month} session</h2>
            <ul className="mt-3 grid gap-3 lg:grid-cols-2">
              {dates.map((date) => (
                <li key={date} className="panel rounded-xl p-2">
                  <h3 className="px-3.5 pt-2">{dateLabel(date, false) || "Date not known"}</h3>
                  {list
                    .filter((p) => p.exam_date === date)
                    .map((p) => (
                      <Link key={p.id} href={`/papers/${p.id}`} className="row">
                        <span className="font-semibold">{sittingLabel(p)}</span>
                        <span className="text-right text-muted">
                          <MainPaperStatus id={p.id} fallback={count(p.question_count, "question")} />
                        </span>
                      </Link>
                    ))}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      <nav aria-label="Other years" className="flex justify-between">
        {years[at + 1] ? <Link className="btn btn-secondary" href={`/years/${years[at + 1]}`}>{years[at + 1]} papers</Link> : <span />}
        {years[at - 1] ? <Link className="btn btn-secondary" href={`/years/${years[at - 1]}`}>{years[at - 1]} papers</Link> : null}
      </nav>
    </div>
  );
}
