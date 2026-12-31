import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MainPaperStatus } from "@/components/MainPaperStatus";
import { Sketch } from "@/components/Sketch";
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
  // Said once at the top when every paper has the same number.
  const each = papers.every((p) => p.question_count === papers[0]!.question_count) ? papers[0]!.question_count : null;

  return (
    <div className="space-y-10">
      <PageHeader title={`JEE Main ${year}`} back={{ href: "/years", label: "All years" }} sketch={<Sketch name="lens" />}>
        {each && papers.length > 1
          ? `${count(papers.length, "paper")} with ${count(each, "question")} each. Choose a date and shift.`
          : `${count(papers.length, "paper")}, ${count(papers.reduce((n, p) => n + p.question_count, 0), "question")}.`}
      </PageHeader>
      {months.map((month) => {
        const list = papers.filter((p) => (p.session_label || "Other") === month);
        const dates = [...new Set(list.map((p) => p.exam_date))];
        return (
          <section key={month}>
            <h2>{month} session</h2>
            <ul className="mt-4 grid gap-x-10 gap-y-6 lg:grid-cols-2">
              {dates.map((date) => (
                <li key={date} className="border-t-2 border-fg">
                  <h3 className="pt-3 pb-1">{dateLabel(date, false) || "Date not known"}</h3>
                  <ul>
                    {list
                      .filter((p) => p.exam_date === date)
                      .map((p) => (
                        <li key={p.id} className="border-b border-rule">
                          <Link href={`/papers/${p.id}`} className="row -mx-3 px-3">
                            <span className="font-semibold">{sittingLabel(p)}</span>
                            <span className="text-right text-muted tabular-nums">
                              <MainPaperStatus id={p.id} fallback={each ? <span className="font-semibold text-brand">Open</span> : count(p.question_count, "question")} />
                            </span>
                          </Link>
                        </li>
                      ))}
                  </ul>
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
