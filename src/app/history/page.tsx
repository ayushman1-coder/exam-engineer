import type { Metadata } from "next";
import { Sketch } from "@/components/Sketch";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTabs } from "@/components/ui/SectionTabs";
import { savedSets } from "@/lib/saved-sets";
import { HistoryView } from "./HistoryView";

export const metadata: Metadata = { title: "History — Exam Engineer" };

export default function HistoryPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="History" sketch={<Sketch name="graph" />}>
        Every paper, chapter and test you started in this browser, with its score.
      </PageHeader>
      <SectionTabs set="progress" active="/history" />
      <HistoryView sets={savedSets()} />
    </div>
  );
}
