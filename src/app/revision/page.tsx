import type { Metadata } from "next";
import { Sketch } from "@/components/Sketch";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTabs } from "@/components/ui/SectionTabs";
import { MAX_REVISION } from "@/lib/open-questions";
import { RevisionView } from "./RevisionView";

export const metadata: Metadata = { title: "Revision — Exam Engineer" };

export default function RevisionPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Revision" sketch={<Sketch name="helix" />}>
        Questions from every exam that need another look, up to {MAX_REVISION} at a time.
      </PageHeader>
      <SectionTabs set="progress" active="/revision" />
      <RevisionView />
    </div>
  );
}
