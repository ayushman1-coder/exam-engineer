import type { Metadata } from "next";
import { DashboardView } from "@/components/DashboardView";
import { Sketch } from "@/components/Sketch";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTabs } from "@/components/ui/SectionTabs";
import { advancedChapters, advancedPapers } from "@/lib/advanced";
import { bitsatChapterPages, bitsatPapers } from "@/lib/bitsat";
import { ndaChapterPages, ndaPapers } from "@/lib/nda";
import { sscPapers } from "@/lib/ssc";
import { neetChapters, neetPapers } from "@/lib/neet";

export const metadata: Metadata = { title: "My progress — Exam Engineer" };

export default function DashboardPage() {
  const sets = [
    ...advancedPapers().map((p) => ({
      id: p.id,
      name: `JEE Advanced ${p.year} Paper ${p.paper}`,
      href: `/advanced/${p.id}`,
      total: p.questions,
    })),
    ...neetPapers().map((p) => ({ id: p.id, name: p.title, href: `/neet/${p.id}`, total: p.questions })),
    ...ndaPapers().map((p) => ({ id: p.id, name: p.title, href: `/nda/${p.id}`, total: p.questions })),
    ...sscPapers().map((p) => ({ id: p.id, name: p.title, href: `/ssc/${p.id}`, total: p.questions })),
    ...bitsatPapers().map((p) => ({ id: p.id, name: p.title, href: `/bitsat/${p.id}`, total: p.questions })),
    ...advancedChapters().map((c) => ({
      id: c.id,
      name: `${c.name}, JEE Advanced`,
      href: `/advanced/chapters/${c.id}/practice`,
      total: c.questions,
    })),
    ...neetChapters().map((c) => ({
      id: c.id,
      name: `${c.name}, NEET`,
      href: `/neet/chapters/${c.id}/practice`,
      total: c.questions,
    })),
    ...ndaChapterPages().map((c) => ({
      id: c.id,
      name: `${c.name}, NDA`,
      href: `/nda/chapters/${c.id}/practice`,
      total: c.questions,
    })),
    ...bitsatChapterPages().map((c) => ({
      id: c.id,
      name: `${c.name}, BITSAT`,
      href: `/bitsat/chapters/${c.id}/practice`,
      total: c.questions,
    })),
  ];
  return (
    <div className="space-y-6">
      <PageHeader title="My progress" sketch={<Sketch name="graph" />}>
        Saved in this browser only. Clearing your browser data, or using another device, starts it afresh.
      </PageHeader>
      <SectionTabs set="progress" active="/dashboard" />
      <DashboardView sets={sets} />
    </div>
  );
}
