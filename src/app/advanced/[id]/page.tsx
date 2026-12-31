import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PaperProgress } from "@/components/advanced/PaperProgress";
import { TestLauncher } from "@/components/advanced/TestLauncher";
import { Sketch } from "@/components/Sketch";
import { PaperPage } from "@/components/PaperPage";
import { advancedPaperInfo, advancedPapers } from "@/lib/advanced";
import { durationText } from "@/lib/duration";
import { neighbours, subjectLabel } from "@/lib/labels";
import { TYPE_LABEL, type AdvancedType } from "@/lib/advanced-types";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const info = advancedPaperInfo((await params).id);
  return { title: info ? `JEE Advanced ${info.year} Paper ${info.paper} — Exam Engineer` : "Paper not found" };
}

export default async function AdvancedPaperPage({ params }: Props) {
  const { id } = await params;
  const info = advancedPaperInfo(id);
  if (!info) notFound();
  return (
    <PaperPage
      tone="advanced"
      sketch={<Sketch name="incline" />}
      title={`JEE Advanced ${info.year} Paper ${info.paper}`}
      back={{ href: "/advanced", label: "All JEE Advanced papers" }}
      facts={`${info.questions} questions, ${info.marks} marks, ${durationText(info.durationSeconds)}`}
      progress={<PaperProgress id={info.id} total={info.questions} />}
      launcher={<TestLauncher info={info} />}
      parts={{
        title: "Practise one subject",
        rows: Object.entries(info.subjects).map(([subject, s]) => ({
          key: subject,
          name: subjectLabel(subject),
          detail: `${s.questions} questions, ${s.marks} marks`,
          practice: { href: `/advanced/${info.id}/practice?subject=${subject}`, paperId: info.id },
        })),
      }}
      more={{
        title: "More JEE Advanced papers",
        links: neighbours(advancedPapers(), info.id, (p) => ({ href: `/advanced/${p.id}`, label: `${p.year} Paper ${p.paper}` })),
      }}
      notes={Object.entries(info.types).map(([type, n]) => `${TYPE_LABEL[type as AdvancedType]}: ${n}`)}
    />
  );
}
