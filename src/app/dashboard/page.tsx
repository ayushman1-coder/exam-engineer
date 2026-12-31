import type { Metadata } from "next";
import Link from "next/link";
import { DashboardView } from "@/components/DashboardView";
import { Sketch } from "@/components/Sketch";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTabs } from "@/components/ui/SectionTabs";
import { savedSets } from "@/lib/saved-sets";
import { wallExams } from "@/lib/wall";

export const metadata: Metadata = { title: "My progress — Exam Engineer" };

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="My progress" sketch={<Sketch name="graph" />}>
        Saved in this browser only. Clearing your browser data removes it. On the{" "}
        <Link href="/your-data" className="underline hover:text-fg">Your data</Link> page you can keep a copy, or move it to another device.
      </PageHeader>
      <SectionTabs set="progress" active="/dashboard" />
      <DashboardView sets={savedSets()} wall={wallExams()} />
    </div>
  );
}
