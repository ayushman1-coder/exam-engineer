import type { Metadata } from "next";
import Link from "next/link";
import { Sketch } from "@/components/Sketch";
import { PageHeader } from "@/components/ui/PageHeader";
import { durationText } from "@/lib/duration";
import { marks } from "@/lib/labels";
import { SSC_NAME, sscPapers, type SscExam, type SscPaperInfo } from "@/lib/ssc";

export const metadata: Metadata = {
  title: "SSC CGL and CHSL papers — Exam Engineer",
  description:
    "SSC CGL and CHSL previous year papers, shift by shift, in English and Hindi, with the answer key and a timed test.",
};

type Props = { searchParams: Promise<{ exam?: string | string[] }> };

const dayText = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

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
      <div key={tier} className="py-2">
        <h4 className="font-semibold">
          Tier {tier}
          {same ? (
            <span className="font-normal text-muted">
              {" "}
              · {first.n} questions, {first.marks} marks, {durationText(first.d)}, +{first.full} / {marks(first.neg)}
            </span>
          ) : null}
        </h4>
        <ul className="mt-1">
          {days.map((day) => {
            const shifts = list.filter((p) => (p.date ?? p.id) === day);
            return (
              <li key={day} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-1">
                <span className="w-44 shrink-0 text-sm">{shifts[0]!.date ? dayText(shifts[0]!.date) : shifts[0]!.title.split(", ").pop()}</span>
                <span className="flex flex-wrap gap-2">
                  {shifts.map((p) => (
                    <Link key={p.id} href={`/ssc/${p.id}`} className="chip" data-tone="ssc">
                      {p.shift ? `Shift ${p.shift}` : p.date ? p.title.split(", ").pop() : "Open paper"}
                    </Link>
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
          The exam is held over many days, in several shifts a day, and each shift has its own paper. Pick a day and a shift.
          The year is the year of the exam&apos;s notice, so a paper is often dated in the following year.
        </p>
        {years.length === 0 ? <p>Papers for this exam are being added.</p> : null}
        <ul className="ruled">
          {years.map((year) => {
            const inYear = papers.filter((p) => p.year === year);
            const tiers = [...new Set(inYear.map((p) => p.tier))].sort();
            return (
              <li key={year} data-tone="ssc" className="flex items-start gap-3 sm:gap-5">
                <h3 className="year w-18 shrink-0 pt-4 text-[1.625rem] leading-none sm:w-24 sm:text-[2rem]">{year}</h3>
                <div className="min-w-0 flex-1 py-1.5">{tiers.map((t) => tierBlock(inYear.filter((p) => p.tier === t), t))}</div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
