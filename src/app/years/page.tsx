import type { Metadata } from "next";
import Link from "next/link";
import { Sketch } from "@/components/Sketch";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTabs } from "@/components/ui/SectionTabs";
import { catalogYears } from "@/lib/catalog";
import { YearSquares } from "@/components/YearSquares";
import { count } from "@/lib/labels";

export const metadata: Metadata = {
  title: "JEE Main papers by year — Exam Engineer",
  description: "Every JEE Main and AIEEE paper by year, date and shift, with answers and solutions.",
};

export default function YearsPage() {
  const years = catalogYears();
  return (
    <div className="space-y-6">
      <PageHeader title="JEE Main papers" sketch={<Sketch name="lens" />}>
        Choose a year, then the date and shift. The exam was called AIEEE until 2012.
      </PageHeader>
      <SectionTabs set="main" active="/years" />
      <p className="text-muted">Each square is one paper. It fills in once you open it.</p>
      <ul className="grid gap-2 lg:grid-cols-2">
        {years.map((y) => (
          <li key={y.year} data-tone="main">
            <Link href={`/years/${y.year}`} className="row panel h-full items-stretch justify-start gap-5 overflow-hidden p-0 sm:gap-6">
              <span className="year w-26 shrink-0 px-4 py-4">
                <span className="block font-display text-3xl leading-tight font-extrabold">{y.year}</span>
                <span className="block font-sans text-sm font-normal">{count(y.paperCount, "paper")}</span>
              </span>
              <YearSquares
                months={[...y.sessions]
                  .sort((a, b) => (a.dates[0]?.examDate || "").localeCompare(b.dates[0]?.examDate || ""))
                  .map((s) => ({
                  name: s.label || "Papers",
                  ids: s.dates.flatMap((d) => d.shifts.map((x) => x.paperId)),
                  }))}
              />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
