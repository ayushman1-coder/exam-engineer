import type { Metadata } from "next";
import Link from "next/link";
import { PaperProgress } from "@/components/advanced/PaperProgress";
import { Sketch } from "@/components/Sketch";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTabs } from "@/components/ui/SectionTabs";
import { bitsatPapers } from "@/lib/bitsat";
import { durationText } from "@/lib/duration";
import { subjectLabel } from "@/lib/labels";

export const metadata: Metadata = {
  title: "BITSAT practice papers by year — Exam Engineer",
  description: "A full-length BITSAT practice paper on the pattern of every year since 2005, with solutions and a timed test.",
};

type Props = { searchParams: Promise<{ subject?: string | string[] }> };

export default async function BitsatPage({ searchParams }: Props) {
  const papers = bitsatPapers();
  const years = papers.filter((p) => p.patternYear);
  const extra = papers.filter((p) => !p.patternYear);
  const subjects = Object.keys(years[0]!.subjects);
  const asked = (await searchParams).subject;
  const subject = subjects.find((s) => s === asked);
  const tabs = [{ key: undefined, label: "Full papers" }, ...subjects.map((s) => ({ key: s, label: subjectLabel(s) }))];

  const row = (p: (typeof papers)[number]) => (
    <Link href={subject ? `/bitsat/${p.id}/practice?subject=${subject}` : `/bitsat/${p.id}`} className="row block -mx-3 px-3">
      <span className="block font-semibold">{subject ? subjectLabel(subject) : p.title}</span>
      <span className="block text-sm text-muted">
        {subject
          ? `${p.subjects[subject]!.questions} questions from ${p.title}`
          : `${p.questions} questions, ${p.marks} marks, ${durationText(p.durationSeconds)}`}
      </span>
      {subject ? null : <PaperProgress id={p.id} total={p.questions} />}
    </Link>
  );

  return (
    <div className="space-y-6">
      <PageHeader title="BITSAT papers" sketch={<Sketch name="stopwatch" />}>
        One practice paper on the pattern of every BITSAT from {years.at(-1)!.patternYear} to {years[0]!.patternYear}, with a
        solution to every question.
      </PageHeader>
      <SectionTabs set="bitsat" active="/bitsat" />

      <p className="max-w-[68ch]">
        BITS Pilani does not release its question papers, so these are not the questions that were asked. They are original
        questions written for this site, on the pattern of the time: 150 questions up to 2021 and 130 since 2022.
      </p>

      <nav aria-label="Subject" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none]">
        <ul className="flex min-w-max gap-2 py-1">
          {tabs.map((t) => (
            <li key={t.label}>
              <Link
                href={t.key ? `/bitsat?subject=${t.key}` : "/bitsat"}
                data-tone={t.key ?? "bitsat"}
                aria-current={t.key === subject ? "true" : undefined}
                className="chip"
              >
                {t.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <ul className="ruled lg:grid-cols-2">
        {years.map((p) => (
          <li key={p.id} data-tone="bitsat" className="flex items-start gap-3 sm:gap-5">
            <h2 className="year w-18 shrink-0 pt-4 text-[1.625rem] leading-none sm:w-24 sm:text-[2rem]">{p.patternYear}</h2>
            <div className="min-w-0 flex-1 py-1.5">{row(p)}</div>
          </li>
        ))}
      </ul>

      <section>
        <h2 className="mb-3 text-2xl">One more paper</h2>
        <ul className="ruled">
          {extra.map((p) => (
            <li key={p.id} data-tone="bitsat" className="py-1.5">
              {row(p)}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
