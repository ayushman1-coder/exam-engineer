import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PaperChapterSetup, type ChapterGroup } from "@/components/PaperChapterSetup";
import { ChapterSketch } from "@/components/Sketch";
import { SheetLink } from "@/components/SheetLink";
import { YearTally } from "@/components/YearTally";
import { PageHeader } from "@/components/ui/PageHeader";
import { bitsatChapterPage, bitsatPaperInfo } from "@/lib/bitsat";
import { chapterPaperCounts } from "@/lib/custom";
import { count, subjectLabel } from "@/lib/labels";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const info = bitsatChapterPage((await params).id);
  return { title: info ? `${info.name}, BITSAT ${subjectLabel(info.subject)} — Every PYQ` : "Chapter not found" };
}

export default async function Page({ params }: Props) {
  const info = bitsatChapterPage((await params).id);
  if (!info) notFound();
  const byLabel = new Map<string, ChapterGroup & { papers: string[] }>();
  for (const [paper, n] of await chapterPaperCounts("bitsat", info.id.slice("bitsat-".length))) {
    const label = String(bitsatPaperInfo(paper)?.patternYear || "Practice paper 1");
    const group = byLabel.get(label) || { label, questions: 0, papers: [] };
    group.questions += n;
    group.papers.push(paper);
    byLabel.set(label, group);
  }
  const groups = [...byLabel.values()].sort((a, b) => (Number(b.label) || 0) - (Number(a.label) || 0));
  return (
    <div className="space-y-6">
      <PageHeader
        title={info.name}
        sketch={<ChapterSketch id={info.id} subject={info.subject} />}
        drawing
        back={{ href: `/bitsat/chapters?subject=${info.subject}`, label: `${subjectLabel(info.subject)} chapters` }}
      >
        BITSAT practice questions, {count(info.questions, "question")}. Each set is picked at random. A year is the year whose
        pattern the paper follows.
      </PageHeader>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <PaperChapterSetup exam="bitsat" id={info.id} title={info.name} questions={info.questions} groups={groups} minutesEach={1.4} />
        <div className="space-y-6">
          <SheetLink id={info.id} exam="bitsat" />
          <YearTally title="Questions by pattern year" rows={groups} />
        </div>
      </div>
    </div>
  );
}
