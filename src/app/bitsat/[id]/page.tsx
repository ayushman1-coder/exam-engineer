import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PaperProgress } from "@/components/advanced/PaperProgress";
import { TestLauncher } from "@/components/advanced/TestLauncher";
import { PaperPage } from "@/components/PaperPage";
import { Sketch } from "@/components/Sketch";
import { bitsatPaperInfo, bitsatPapers } from "@/lib/bitsat";
import { durationText } from "@/lib/duration";
import { neighbours, subjectLabel } from "@/lib/labels";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const info = bitsatPaperInfo((await params).id);
  return { title: info ? `${info.title} — Exam Engineer` : "Paper not found" };
}

const RULES = ["Every question has one correct option: +3 for a correct answer, −1 for a wrong one, 0 if left blank."];

export default async function BitsatPaperPage({ params }: Props) {
  const info = bitsatPaperInfo((await params).id);
  if (!info) notFound();
  return (
    <PaperPage
      tone="bitsat"
      sketch={<Sketch name="stopwatch" />}
      title={info.title}
      back={{ href: "/bitsat", label: "All BITSAT papers" }}
      facts={
        <>
          <p>{info.session}</p>
          <p>
            {info.questions} questions, {info.marks} marks, {durationText(info.durationSeconds)}
          </p>
        </>
      }
      progress={<PaperProgress id={info.id} total={info.questions} />}
      launcher={<TestLauncher info={info} base="/bitsat" rules={RULES} />}
      parts={{
        title: "Practise one subject",
        rows: Object.entries(info.subjects).map(([subject, s]) => ({
          key: subject,
          name: subjectLabel(subject),
          detail: `${s.questions} questions, ${s.marks} marks`,
          practice: { href: `/bitsat/${info.id}/practice?subject=${subject}`, paperId: info.id },
        })),
      }}
      more={{
        title: "More BITSAT papers",
        links: neighbours(bitsatPapers(), info.id, (p) => ({ href: `/bitsat/${p.id}`, label: p.title })),
      }}
      notes={[
        ...RULES,
        `The questions are original and written for this site.${info.patternYear ? ` They were not asked in BITSAT ${info.patternYear}: BITS Pilani does not release its papers.` : " This is not a previous-year paper."}`,
        `In the real exam, a candidate who answers all ${info.questions} questions can choose to answer 12 more. This paper does not have those extra questions.`,
      ]}
    />
  );
}
