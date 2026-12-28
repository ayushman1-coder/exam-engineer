import type { Metadata } from "next";
import { ChapterBrowser } from "@/components/ChapterBrowser";
import { Sketch } from "@/components/Sketch";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTabs } from "@/components/ui/SectionTabs";
import { ndaChapterPages, ndaChapterPapers, ndaPaperInfo, ndaYears } from "@/lib/nda";

export const metadata: Metadata = {
  title: "NDA questions by chapter — Exam Engineer",
  description:
    "NDA & NA questions sorted by chapter in Mathematics, English, Physics, Chemistry, General science, History, Geography and Current affairs.",
};

export default function NdaChaptersPage() {
  const chapters = ndaChapterPages();
  const total = chapters.reduce((sum, c) => sum + c.questions, 0);
  const all = ndaYears();
  const years = all.filter((y) => y > all[0]! - 10).reverse();
  return (
    <div className="space-y-6">
      <PageHeader title="NDA by chapter" sketch={<Sketch name="compass" />}>
        {total.toLocaleString("en-IN")} questions from the papers of {all.at(-1)} to {all[0]} and from the practice papers of
        this site. A question that uses more than one chapter is listed under its main one.
      </PageHeader>
      <SectionTabs set="nda" active="/nda/chapters" />
      <ChapterBrowser
        showProgress
        from={years[0]!}
        to={years.at(-1)!}
        years={years}
        barsNote={`The bars show how many questions came each year, ${years[0]} to ${years.at(-1)}, in the papers that are on this site.`}
        chapters={chapters.map((c) => {
          const perYear = new Map<number, number>();
          for (const [paper, n] of ndaChapterPapers(c.id)) {
            const year = ndaPaperInfo(paper)?.year;
            if (year) perYear.set(year, (perYear.get(year) || 0) + n);
          }
          return {
            id: c.id,
            subject: c.subject,
            name: c.name,
            questions: c.questions,
            recent: years.map((y) => perYear.get(y) || 0),
            href: `/nda/chapters/${c.id}`,
          };
        })}
      />
    </div>
  );
}
