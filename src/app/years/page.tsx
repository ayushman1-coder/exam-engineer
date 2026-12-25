import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTabs } from "@/components/ui/SectionTabs";
import { catalogYears } from "@/lib/catalog";
import { count } from "@/lib/labels";

export const metadata: Metadata = {
  title: "JEE Main papers by year — Exam Engineer",
  description: "Every JEE Main and AIEEE paper by year, date and shift, with answers and solutions.",
};

export default function YearsPage() {
  const years = catalogYears();
  return (
    <div className="space-y-6">
      <PageHeader title="JEE Main papers">
        Choose a year, then the date and shift. The exam was called AIEEE until 2012.
      </PageHeader>
      <SectionTabs set="main" active="/years" />
      <ul className="-mx-3.5 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
        {years.map((y) => (
          <li key={y.year}>
            <Link href={`/years/${y.year}`} className="row">
              <span className="font-display text-2xl font-bold">{y.year}</span>
              <span className="text-right text-muted">
                {count(y.paperCount, "paper")}, {count(y.questionCount, "question")}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
