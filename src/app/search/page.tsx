import type { Metadata } from "next";
import { Sketch } from "@/components/Sketch";
import { PageHeader } from "@/components/ui/PageHeader";
import SearchClient from "./SearchClient";

export const metadata: Metadata = {
  title: "Search questions — Exam Engineer",
  description: "Find JEE Main questions by a word or phrase from the question.",
};

export default function Page() {
  return (
    <div className="space-y-6">
      <PageHeader title="Search" sketch={<Sketch name="lens" />}>
        Find JEE Main questions by a word or phrase from the question.
      </PageHeader>
      <SearchClient />
    </div>
  );
}
