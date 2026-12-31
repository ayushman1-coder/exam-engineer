import type { Metadata } from "next";
import { DashboardView } from "@/components/DashboardView";
import { Sketch } from "@/components/Sketch";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTabs } from "@/components/ui/SectionTabs";
import { savedSets } from "@/lib/saved-sets";

export const metadata: Metadata = { title: "My progress — Exam Engineer" };

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="My progress" sketch={<Sketch name="graph" />}>
        Saved in this browser only. Clearing your browser data, or using another device, starts it afresh.
      </PageHeader>
      <SectionTabs set="progress" active="/dashboard" />
      <DashboardView sets={savedSets()} />
    </div>
  );
}
