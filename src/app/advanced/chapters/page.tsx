import type { Metadata } from "next";
import { ChapterBrowser } from "@/components/ChapterBrowser";
import { Sketch } from "@/components/Sketch";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTabs } from "@/components/ui/SectionTabs";
import { advancedChapters } from "@/lib/advanced";
import { sheetKey } from "@/lib/sheets";
import chapterIds from "@/lib/advanced-chapters.json";

export const metadata: Metadata = {
  title: "JEE Advanced questions by chapter — Every PYQ",
  description: "JEE Advanced previous-year questions sorted by chapter in Physics, Chemistry and Mathematics.",
};

const YEARS = Array.from({ length: 10 }, (_, i) => 2017 + i);
// A question id starts with its year: "2026_P2_PHY_Q14".
const idsOf = new Map(chapterIds.chapters.map((c) => [c.id, c.questions]));

export default function AdvancedChaptersPage() {
  const chapters = advancedChapters();
  const total = chapters.reduce((sum, c) => sum + c.questions, 0);
  return (
    <div className="space-y-6">
      <PageHeader title="JEE Advanced by chapter" sketch={<Sketch name="flask" />}>
        {total.toLocaleString("en-IN")} questions from 2007 to 2026. A question that uses more than one chapter is
        listed under its main one.
      </PageHeader>
      <SectionTabs set="advanced" active="/advanced/chapters" />
      <ChapterBrowser
        showProgress
        from={YEARS[0]!}
        to={YEARS.at(-1)!}
        chapters={chapters.map((c) => ({
          id: c.id,
          subject: c.subject,
          name: c.name,
          questions: c.questions,
          recent: YEARS.map((y) => idsOf.get(c.id)?.filter((id) => id.startsWith(`${y}_`)).length || 0),
          href: `/advanced/chapters/${c.id}/practice`,
          sheet: sheetKey(c.id) ? `/formulas/${sheetKey(c.id)}?exam=advanced` : undefined,
        }))}
      />
    </div>
  );
}
