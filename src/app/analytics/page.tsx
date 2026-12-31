import type { Metadata } from "next";
import { Sketch } from "@/components/Sketch";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTabs } from "@/components/ui/SectionTabs";
import { AnalyticsView } from "./AnalyticsView";

export const metadata: Metadata = { title: "Analytics — Exam Engineer" };

export default function AnalyticsPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Analytics" sketch={<Sketch name="curve" />}>
        How your JEE Main answers are going, from the sets saved in this browser.
      </PageHeader>
      <SectionTabs set="progress" active="/analytics" />
      <AnalyticsView />
    </div>
  );
}
