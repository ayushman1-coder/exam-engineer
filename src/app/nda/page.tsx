import type { Metadata } from "next";
import Link from "next/link";
import { PaperProgress } from "@/components/advanced/PaperProgress";
import { Sketch } from "@/components/Sketch";
import { PageHeader } from "@/components/ui/PageHeader";
import { durationText } from "@/lib/duration";
import { subjectLabel } from "@/lib/labels";
import { ndaPapers } from "@/lib/nda";

export const metadata: Metadata = {
  title: "NDA papers — Exam Engineer",
  description:
    "NDA & NA previous year papers and practice papers for Mathematics and the General Ability Test, with solutions and a timed test.",
};

type Props = { searchParams: Promise<{ subject?: string | string[] }> };

export default async function NdaPage({ searchParams }: Props) {
  const papers = ndaPapers();
  const past = papers.filter((p) => p.year);
  const practice = papers.filter((p) => !p.year);
  const years = [...new Set(past.map((p) => p.year!))].sort((a, b) => b - a);
  const subjects = [...new Set(papers.flatMap((p) => Object.keys(p.subjects)))];
  const asked = (await searchParams).subject;
  const subject = subjects.find((s) => s === asked);
  const tabs = [{ key: undefined, label: "Full papers" }, ...subjects.map((s) => ({ key: s, label: subjectLabel(s) }))];

  const row = (p: (typeof papers)[number]) => (
    <Link
      key={p.id}
      href={subject ? `/nda/${p.id}/practice?subject=${subject}` : `/nda/${p.id}`}
      className="row block -mx-3 px-3"
    >
      <span className="block font-semibold">{subject ? `${subjectLabel(subject)}, ${p.title.split(":")[0]}` : p.title}</span>
      <span className="block text-sm text-muted">
        {subject
          ? `${p.subjects[subject]!.questions} questions, no time limit`
          : `${p.questions} questions, ${p.marks} marks, ${durationText(p.durationSeconds)}`}
      </span>
      {subject ? null : <PaperProgress id={p.id} total={p.questions} />}
    </Link>
  );
  const shown = (list: typeof papers) => (subject ? list.filter((p) => p.subjects[subject]) : list);

  return (
    <div className="space-y-8">
      <PageHeader title="NDA papers" sketch={<Sketch name="compass" />}>
        Previous year papers and practice papers for the National Defence Academy and Naval Academy exam: Mathematics and the
        General Ability Test, with a solution to every question.
      </PageHeader>

      <nav aria-label="Subject" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none]">
        <ul className="flex min-w-max gap-2 py-1">
          {tabs.map((t) => (
            <li key={t.label}>
              <Link
                href={t.key ? `/nda?subject=${t.key}` : "/nda"}
                data-tone={t.key ?? "nda"}
                aria-current={t.key === subject ? "true" : undefined}
                className="chip"
              >
                {t.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <section>
        <h2 className="text-2xl">Previous year papers</h2>
        <p className="mt-1 mb-4 max-w-[65ch]">
          Questions from the UPSC papers, with answers checked against the official key. The exam is held twice a year, as (I)
          and (II). For NDA (II) 2026 only the provisional key is out so far.
          UPSC&apos;s key could not be found for NDA (I) 2025, NDA (I) 2016, both exams of 2015, 2014, 2010 and 2009, NDA (I) 2013,
          NDA (II) 2012 and NDA (I) 2011, and for Mathematics of NDA (I) 2012 and NDA (II) 2011, so those answers were
          worked out for this site.
        </p>
        <ul className="ruled">
          {years.map((year) => (
            <li key={year} data-tone="nda" className="flex items-start gap-3 sm:gap-5">
              <h3 className="year w-18 shrink-0 pt-4 text-[1.625rem] leading-none sm:w-24 sm:text-[2rem]">{year}</h3>
              <div className="min-w-0 flex-1 py-1.5">{shown(past.filter((p) => p.year === year)).map(row)}</div>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="text-2xl">Practice papers</h2>
        <p className="mt-1 mb-4 max-w-[65ch]">
          These questions are original, written for this site on the NDA pattern. They did not come in a real NDA exam.
        </p>
        <ul className="ruled">
          {shown(practice).map((p) => (
            <li key={p.id} data-tone="nda" className="py-1.5">
              {row(p)}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
