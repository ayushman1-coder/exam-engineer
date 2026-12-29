import type { Metadata } from "next";
import { NdaPaperRow } from "@/components/NdaPaperRow";
import { PageHeader } from "@/components/ui/PageHeader";
import { ndaPapers } from "@/lib/nda";

export const metadata: Metadata = {
  title: "NDA practice papers — Exam Engineer",
  description: "Original practice papers on the NDA pattern for Mathematics and the General Ability Test, with solutions.",
};

export default function NdaPracticePapersPage() {
  return (
    <div className="space-y-8">
      <PageHeader title="NDA practice papers" back={{ href: "/nda", label: "All NDA papers" }}>
        These questions are original, written for this site on the NDA pattern. They did not come in a real NDA exam.
      </PageHeader>
      <ul className="max-w-3xl border-t-2 border-fg" data-tone="nda">
        {ndaPapers()
          .filter((p) => !p.year)
          .map((p) => (
            <NdaPaperRow key={p.id} paper={p} name={p.title} />
          ))}
      </ul>
    </div>
  );
}
