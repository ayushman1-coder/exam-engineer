import type { Metadata } from "next";
import { ChapterBrowser } from "@/components/ChapterBrowser";
import { Sketch } from "@/components/Sketch";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTabs } from "@/components/ui/SectionTabs";
import { catalogChapter, catalogChapters } from "@/lib/catalog";
import { chapterLabel } from "@/lib/labels";

export const metadata: Metadata = {
  title: "JEE Main questions by chapter — Exam Engineer",
  description: "JEE Main previous-year questions sorted by chapter in Physics, Chemistry and Mathematics.",
};

const YEARS = Array.from({ length: 10 }, (_, i) => 2017 + i);

export default function ChaptersPage() {
  const chapters = ["physics", "chemistry", "mathematics"].flatMap((subject) =>
    catalogChapters(subject).map((c) => ({
      id: c.id,
      subject,
      name: chapterLabel(c.name),
      questions: c.question_count,
      recent: YEARS.map((y) => catalogChapter(c.id)?.yearCounts?.[String(y)] || 0),
      href: `/chapters/${encodeURIComponent(c.id)}`,
    })),
  );
  return (
    <div className="space-y-6">
      <PageHeader title="JEE Main by chapter" sketch={<Sketch name="curve" />}>Questions from every year, sorted by chapter.</PageHeader>
      <SectionTabs set="main" active="/chapters" />
      <ChapterBrowser chapters={chapters} from={YEARS[0]!} to={YEARS.at(-1)!} />
    </div>
  );
}
