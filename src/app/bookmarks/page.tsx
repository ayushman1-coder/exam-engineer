import type { Metadata } from "next";
import { Sketch } from "@/components/Sketch";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTabs } from "@/components/ui/SectionTabs";
import { BookmarksView } from "./BookmarksView";

export const metadata: Metadata = { title: "Bookmarks — Exam Engineer" };

export default function BookmarksPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Bookmarks" sketch={<Sketch name="flask" />}>
        Questions you saved while practising, from every exam.
      </PageHeader>
      <SectionTabs set="progress" active="/bookmarks" />
      <BookmarksView />
    </div>
  );
}
