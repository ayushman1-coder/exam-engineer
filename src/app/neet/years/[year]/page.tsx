import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PaperProgress } from "@/components/advanced/PaperProgress";
import { Sketch } from "@/components/Sketch";
import { PageHeader } from "@/components/ui/PageHeader";
import { count } from "@/lib/labels";
import { neetPapers } from "@/lib/neet";

type Props = { params: Promise<{ year: string }> };

const yearsOf = () => [...new Set(neetPapers().map((p) => p.year))];

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const year = Number((await params).year);
  if (!yearsOf().includes(year)) return { title: "Year not found" };
  return {
    title: `NEET ${year} papers — Every PYQ`,
    description: `The NEET and AIPMT papers of ${year}, with answers and solutions. Practise them or take a timed test.`,
  };
}

/** The papers of one year: the page a year on the answer sheet opens when that year had more than one paper. */
export default async function NeetYearPage({ params }: Props) {
  const year = Number((await params).year);
  const papers = neetPapers().filter((p) => p.year === year);
  if (!papers.length) notFound();
  const years = yearsOf();
  const at = years.indexOf(year);

  return (
    <div className="space-y-8">
      <PageHeader title={`NEET ${year}`} back={{ href: "/neet", label: "All years" }} sketch={<Sketch name="helix" />}>
        {count(papers.length, "paper")}, {count(papers.reduce((n, p) => n + p.questions, 0), "question")}
      </PageHeader>
      <ul className="border-t-2 border-fg" data-tone="neet">
        {papers.map((p) => (
          <li key={p.id} className="border-b border-rule">
            <Link href={`/neet/${p.id}`} className="row block -mx-3 px-3 py-3">
              <span className="block text-lg font-semibold">{p.title}</span>
              <span className="block text-sm text-muted">
                {p.written ? `${p.questions} written questions` : `${p.questions} questions, ${p.marks} marks`}
              </span>
              <PaperProgress id={p.id} total={p.questions} />
            </Link>
          </li>
        ))}
      </ul>
      <nav aria-label="Other years" className="flex justify-between">
        {years[at + 1] ? (
          <Link className="btn btn-secondary" href={`/neet/years/${years[at + 1]}`}>
            {years[at + 1]} papers
          </Link>
        ) : (
          <span />
        )}
        {years[at - 1] ? (
          <Link className="btn btn-secondary" href={`/neet/years/${years[at - 1]}`}>
            {years[at - 1]} papers
          </Link>
        ) : null}
      </nav>
    </div>
  );
}
