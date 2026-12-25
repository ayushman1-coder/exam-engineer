import type { Metadata } from "next";
import { ChapterBrowser } from "@/components/ChapterBrowser";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTabs } from "@/components/ui/SectionTabs";
import { advancedChapters } from "@/lib/advanced";

export const metadata: Metadata = {
  title: "JEE Advanced questions by chapter — Exam Engineer",
  description: "JEE Advanced previous-year questions sorted by chapter in Physics, Chemistry and Mathematics.",
};

export default function AdvancedChaptersPage() {
  const chapters = advancedChapters();
  const total = chapters.reduce((sum, c) => sum + c.questions, 0);
  return (
    <div className="space-y-6">
      <PageHeader title="JEE Advanced by chapter">
        {total.toLocaleString("en-IN")} questions from 2007 to 2026. A question that uses more than one chapter is
        listed under its main one.
      </PageHeader>
      <SectionTabs set="advanced" active="/advanced/chapters" />
      <ChapterBrowser
        showProgress
        chapters={chapters.map((c) => ({
          id: c.id,
          subject: c.subject,
          name: c.name,
          questions: c.questions,
          href: `/advanced/chapters/${c.id}/practice`,
        }))}
      />
    </div>
  );
}
