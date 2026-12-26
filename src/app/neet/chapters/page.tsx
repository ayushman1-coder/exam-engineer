import type { Metadata } from "next";
import { ChapterBrowser } from "@/components/ChapterBrowser";
import { Sketch } from "@/components/Sketch";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTabs } from "@/components/ui/SectionTabs";
import chapterIds from "@/lib/neet-chapters.json";
import { neetChapters, neetPapers } from "@/lib/neet";

export const metadata: Metadata = {
  title: "NEET questions by chapter — Exam Engineer",
  description: "NEET (UG) and AIPMT previous-year questions sorted by chapter in Physics, Chemistry, Botany and Zoology.",
};

const YEARS = Array.from({ length: 10 }, (_, i) => 2017 + i);
// A question id starts with its paper: "neet-2024_PHY_Q19".
const idsOf = new Map(chapterIds.chapters.map((c) => [c.id, c.questions]));

export default function NeetChaptersPage() {
  const yearOf = new Map(neetPapers().map((p) => [p.id, p.year]));
  const years = [...new Set(yearOf.values())];
  const chapters = neetChapters();
  const total = chapters.reduce((sum, c) => sum + c.questions, 0);
  const perYear = (id: string) => {
    const counts = YEARS.map(() => 0);
    for (const q of idsOf.get(id) || []) {
      const at = YEARS.indexOf(yearOf.get(q.slice(0, q.indexOf("_"))) || 0);
      if (at >= 0) counts[at]! += 1;
    }
    return counts;
  };
  return (
    <div className="space-y-6">
      <PageHeader title="NEET by chapter" sketch={<Sketch name="helix" />}>
        {total.toLocaleString("en-IN")} questions from {Math.min(...years)} to {Math.max(...years)}, NEET and AIPMT.
        Biology is split into Botany and Zoology, as in the papers since 2021. A question that uses more than one
        chapter is listed under its main one.
      </PageHeader>
      <SectionTabs set="neet" active="/neet/chapters" />
      <ChapterBrowser
        showProgress
        from={YEARS[0]!}
        to={YEARS.at(-1)!}
        chapters={chapters.map((c) => ({
          id: c.id,
          subject: c.subject,
          name: c.name,
          questions: c.questions,
          recent: perYear(c.id),
          href: `/neet/chapters/${c.id}/practice`,
        }))}
      />
    </div>
  );
}
