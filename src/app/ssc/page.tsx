import type { Metadata } from "next";
import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { ShiftChip } from "@/components/ShiftChip";
import { Sketch } from "@/components/Sketch";
import { PageHeader } from "@/components/ui/PageHeader";
import { durationText } from "@/lib/duration";
import { count, marks } from "@/lib/labels";
import { SSC_NAME, sscPapers, type SscExam, type SscPaperInfo } from "@/lib/ssc";

export const metadata: Metadata = {
  title: "SSC CGL and CHSL papers — Exam Engineer",
  description:
    "SSC CGL and CHSL previous year papers, shift by shift, in English and Hindi, with the answer key and a timed test.",
};

type Props = { searchParams: Promise<{ exam?: string | string[] }> };

const dayText = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export default async function SscPage({ searchParams }: Props) {
  const asked = (await searchParams).exam;
  const exam: SscExam = asked === "chsl" ? "chsl" : "cgl";
  const papers = sscPapers().filter((p) => p.sscExam === exam);
  const years = [...new Set(papers.map((p) => p.year!))].sort((a, b) => b - a);
  const tabs: { key: SscExam; label: string }[] = [
    { key: "cgl", label: "SSC CGL" },
    { key: "chsl", label: "SSC CHSL" },
  ];

  const tierBlock = (list: SscPaperInfo[], tier: number) => {
    // The pattern as sat: questions held back here still count. Shown only when every paper of the tier shares it.
    const asSat = (p: SscPaperInfo) => {
      const n = p.questions + (p.leftOut ?? 0);
      return { n, marks: n * p.marking!.full, d: p.durationSeconds, full: p.marking!.full, neg: p.marking!.negative };
    };
    const first = asSat(list[0]!);
    const same = list.every((p) => JSON.stringify(asSat(p)) === JSON.stringify(first));
    const days = [...new Set(list.map((p) => p.date ?? p.id))];
    return (
      <div key={tier} className="pb-5">
        <h4 className="font-semibold">
          Tier {tier}
          {same ? (
            <span className="font-normal text-muted">
              : {first.n} questions, {first.marks} marks, {durationText(first.d)}, +{first.full} / {marks(first.neg)}
            </span>
          ) : null}
        </h4>
        <ul className="mt-2 grid gap-x-10 lg:grid-cols-2">
          {days.map((day) => {
            const shifts = list.filter((p) => (p.date ?? p.id) === day);
            return (
              <li key={day} className="flex items-center gap-x-3 border-t border-rule py-2">
                <span className="w-24 shrink-0 text-sm sm:w-32">{shifts[0]!.date ? dayText(shifts[0]!.date) : shifts[0]!.title.split(", ").pop()}</span>
                <span className="flex flex-wrap gap-1.5 sm:gap-2">
                  {shifts.map((p) => (
                    <ShiftChip
                      key={p.id}
                      id={p.id}
                      href={`/ssc/${p.id}`}
                      name={p.title}
                      label={p.shift ? `Shift ${p.shift}` : p.date ? p.title.split(", ").pop()! : "Open paper"}
                    />
                  ))}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    );
  };

  return (
    <div className="space-y-8">
      <PageHeader title="SSC CGL and CHSL papers" sketch={<Sketch name="stopwatch" />}>
        Previous year papers of the Staff Selection Commission, shift by shift, with the answer key. Most papers can be read in
        English or Hindi.
      </PageHeader>

      <nav aria-label="Exam" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none]">
        <ul className="flex min-w-max gap-2 py-1">
          {tabs.map((t) => (
            <li key={t.key}>
              <Link
                href={t.key === "cgl" ? "/ssc" : "/ssc?exam=chsl"}
                data-tone="ssc"
                aria-current={t.key === exam ? "true" : undefined}
                className="chip"
              >
                {t.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <section>
        <h2 className="text-2xl">SSC {exam.toUpperCase()}: {SSC_NAME[exam]} Examination</h2>
        <p className="mt-1 mb-4 max-w-[65ch]">
          The exam is held over many days, in several shifts a day, and each shift has its own paper. Open a year, then pick a day and a shift. A shift you have started is coloured.
          The year is the year of the exam&apos;s notice, so a paper is often dated in the following year.
        </p>
        {years.length === 0 ? <p>Papers for this exam are being added.</p> : null}
        <ul className="border-t-2 border-fg">
          {years.map((year, i) => {
            const inYear = papers.filter((p) => p.year === year);
            const tiers = [...new Set(inYear.map((p) => p.tier))].sort();
            return (
              <li key={year} data-tone="ssc" className="border-b border-border">
                <details className="year-fold" open={i === 0}>
                  <summary>
                    <h3 className="year w-20 shrink-0 text-[1.75rem] leading-none sm:w-24 sm:text-[2rem]">{year}</h3>
                    <span className="flex-1 text-muted">
                      <span className="font-semibold text-fg">{count(inYear.length, "paper")}</span>, {tiers.length > 1 ? "Tiers" : "Tier"}{" "}
                      {tiers.join(" and ")}
                    </span>
                    <ChevronDown aria-hidden size={22} className="fold-arrow mr-1 shrink-0 text-muted" />
                  </summary>
                  <div className="pt-1 sm:pl-28">{tiers.map((t) => tierBlock(inYear.filter((p) => p.tier === t), t))}</div>
                </details>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
