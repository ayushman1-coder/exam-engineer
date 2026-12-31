import type { Metadata } from "next";
import { Sketch } from "@/components/Sketch";
import { PageHeader } from "@/components/ui/PageHeader";
import SearchClient from "./SearchClient";

export const metadata: Metadata = {
  title: "Search questions — Exam Engineer",
  description: "Find questions of JEE Main, JEE Advanced, NEET, BITSAT, NDA and SSC by the words in them.",
};

export default function Page() {
  return (
    <div className="space-y-6">
      <PageHeader title="Search" sketch={<Sketch name="lens" />}>
        Find questions of every exam here by the words in them.
      </PageHeader>
      <SearchClient />
    </div>
  );
}
