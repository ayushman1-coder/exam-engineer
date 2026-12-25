import type { Metadata } from "next";
import { ChapterBrowser } from "@/components/ChapterBrowser";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTabs } from "@/components/ui/SectionTabs";
import { catalogChapters } from "@/lib/catalog";
import { chapterLabel } from "@/lib/labels";

export const metadata: Metadata = {
  title: "JEE Main questions by chapter — Exam Engineer",
  description: "JEE Main previous-year questions sorted by chapter in Physics, Chemistry and Mathematics.",
};

export default function ChaptersPage() {
  const chapters = ["physics", "chemistry", "mathematics"].flatMap((subject) =>
    catalogChapters(subject).map((c) => ({
      id: c.id,
      subject,
      name: chapterLabel(c.name),
      questions: c.question_count,
      href: `/chapters/${encodeURIComponent(c.id)}`,
    })),
  );
  return (
    <div className="space-y-6">
      <PageHeader title="JEE Main by chapter">Questions from every year, sorted by chapter.</PageHeader>
      <SectionTabs set="main" active="/chapters" />
      <ChapterBrowser chapters={chapters} />
    </div>
  );
}
