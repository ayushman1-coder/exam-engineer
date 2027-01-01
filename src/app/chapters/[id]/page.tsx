import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChapterSetup } from "@/components/ChapterSetup";
import { ChapterSketch } from "@/components/Sketch";
import { SheetLink } from "@/components/SheetLink";
import { YearTally } from "@/components/YearTally";
import { PageHeader } from "@/components/ui/PageHeader";
import { catalogChapter } from "@/lib/catalog";
import { chapterLabel, count, subjectLabel } from "@/lib/labels";

type Props = { params: Promise<{ id: string }> };

function find(raw: string) {
  try {
    return catalogChapter(decodeURIComponent(raw));
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = find((await params).id);
  return { title: c ? `${chapterLabel(c.name)}, JEE Main ${subjectLabel(c.subject_id)} — Every PYQ` : "Chapter not found" };
}

export default async function Page({ params }: Props) {
  const chapter = find((await params).id);
  if (!chapter) notFound();
  const name = chapterLabel(chapter.name);
  return (
    <div className="space-y-6">
      <PageHeader title={name} drawing sketch={<ChapterSketch id={chapter.id} subject={chapter.subject_id} />} back={{ href: `/chapters?subject=${chapter.subject_id}`, label: `${subjectLabel(chapter.subject_id)} chapters` }}>
        JEE Main, {count(chapter.question_count, "question")}. Each set is picked at random.
      </PageHeader>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <ChapterSetup id={chapter.id} title={name} yearCounts={chapter.yearCounts || {}} />
        <div className="space-y-6">
          <SheetLink id={chapter.id} exam="main" />
          <YearTally rows={Object.entries(chapter.yearCounts || {}).map(([label, questions]) => ({ label, questions }))} />
        </div>
      </div>
    </div>
  );
}
