import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PaperChapterSetup } from "@/components/PaperChapterSetup";
import { Sketch, SUBJECT_SKETCH } from "@/components/Sketch";
import { PageHeader } from "@/components/ui/PageHeader";
import { count, subjectLabel } from "@/lib/labels";
import chapterIds from "@/lib/neet-chapters.json";
import { neetChapterInfo, neetPapers } from "@/lib/neet";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const info = neetChapterInfo((await params).id);
  return { title: info ? `${info.name}, NEET ${subjectLabel(info.subject)} — Exam Engineer` : "Chapter not found" };
}

export default async function Page({ params }: Props) {
  const info = neetChapterInfo((await params).id);
  if (!info) notFound();
  // A question id starts with its paper: "neet-2024_PHY_Q19".
  const yearOf = new Map(neetPapers().map((p) => [p.id, p.year]));
  const yearCounts: Record<string, number> = {};
  for (const q of chapterIds.chapters.find((c) => c.id === info.id)?.questions || []) {
    const year = String(yearOf.get(q.slice(0, q.indexOf("_"))) ?? "");
    if (year) yearCounts[year] = (yearCounts[year] || 0) + 1;
  }
  const sketch = SUBJECT_SKETCH[info.subject === "botany" || info.subject === "zoology" ? "biology" : info.subject] || "lens";
  return (
    <div className="space-y-6">
      <PageHeader
        title={info.name}
        sketch={<Sketch name={sketch} />}
        back={{ href: `/neet/chapters?subject=${info.subject}`, label: `${subjectLabel(info.subject)} chapters` }}
      >
        NEET and AIPMT, {count(info.questions, "question")}. Each set is picked at random.
      </PageHeader>
      <PaperChapterSetup
        exam="neet"
        id={info.id}
        title={info.name}
        questions={info.questions}
        groups={Object.keys(yearCounts)
          .sort((a, b) => Number(b) - Number(a))
          .map((year) => ({ label: year, questions: yearCounts[year]! }))}
      />
    </div>
  );
}
