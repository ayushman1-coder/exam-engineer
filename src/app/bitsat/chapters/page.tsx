import type { Metadata } from "next";
import { ChapterBrowser } from "@/components/ChapterBrowser";
import { Sketch } from "@/components/Sketch";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTabs } from "@/components/ui/SectionTabs";
import { bitsatChapterPages, bitsatChapterPapers, bitsatPapers } from "@/lib/bitsat";

export const metadata: Metadata = {
  title: "BITSAT questions by chapter — Exam Engineer",
  description:
    "BITSAT practice questions sorted by chapter in Physics, Chemistry, Mathematics, English and Logical reasoning, each with a solution.",
};

const YEARS = Array.from({ length: 10 }, (_, i) => 2017 + i);

export default function BitsatChaptersPage() {
  const chapters = bitsatChapterPages();
  const total = chapters.reduce((sum, c) => sum + c.questions, 0);
  const paperOf = new Map(bitsatPapers().map((p) => [p.patternYear, p.id]));
  return (
    <div className="space-y-6">
      <PageHeader title="BITSAT by chapter" sketch={<Sketch name="stopwatch" />}>
        {total.toLocaleString("en-IN")} questions from all the BITSAT practice papers on this site. They are original
        questions on the pattern of the exam: BITS Pilani does not release its papers. A question that uses more than one
        chapter is listed under its main one.
      </PageHeader>
      <SectionTabs set="bitsat" active="/bitsat/chapters" />
      <ChapterBrowser
        showProgress
        from={YEARS[0]!}
        to={YEARS.at(-1)!}
        barsNote={`The bars show how many questions each practice paper has, ${YEARS[0]} to ${YEARS.at(-1)}.`}
        mostLabel="Most questions"
        chapters={chapters.map((c) => {
          const papers = bitsatChapterPapers(c.id);
          return {
            id: c.id,
            subject: c.subject,
            name: c.name,
            questions: c.questions,
            recent: YEARS.map((y) => papers.get(paperOf.get(y) || "") || 0),
            href: `/bitsat/chapters/${c.id}`,
          };
        })}
      />
    </div>
  );
}
