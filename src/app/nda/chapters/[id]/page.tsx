import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PaperChapterSetup, type ChapterGroup } from "@/components/PaperChapterSetup";
import { ChapterSketch } from "@/components/Sketch";
import { SheetLink } from "@/components/SheetLink";
import { YearTally } from "@/components/YearTally";
import { PageHeader } from "@/components/ui/PageHeader";
import { ndaChapterPage, ndaPaperInfo } from "@/lib/nda";
import { chapterPaperCounts } from "@/lib/custom";
import { count, subjectLabel } from "@/lib/labels";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const info = ndaChapterPage((await params).id);
  return { title: info ? `${info.name}, NDA ${subjectLabel(info.subject)} — Every PYQ` : "Chapter not found" };
}

export default async function Page({ params }: Props) {
  const info = ndaChapterPage((await params).id);
  if (!info) notFound();
  const byLabel = new Map<string, ChapterGroup & { papers: string[] }>();
  for (const [paper, n] of await chapterPaperCounts("nda", info.id.slice("nda-".length))) {
    const label = String(ndaPaperInfo(paper)?.year || "Practice papers");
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
        back={{ href: `/nda/chapters?subject=${info.subject}`, label: `${subjectLabel(info.subject)} chapters` }}
      >
        NDA & NA, {count(info.questions, "question")}. Each set is picked at random.
      </PageHeader>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <PaperChapterSetup exam="nda" id={info.id} title={info.name} questions={info.questions} groups={groups} minutesEach={info.subject === "mathematics" ? 1.25 : 1} />
        <div className="space-y-6">
          <SheetLink id={info.id} exam="nda" />
          <YearTally rows={groups} />
        </div>
      </div>
    </div>
  );
}
