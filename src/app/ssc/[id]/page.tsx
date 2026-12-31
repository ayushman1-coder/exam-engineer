import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PaperProgress } from "@/components/advanced/PaperProgress";
import { TestLauncher } from "@/components/advanced/TestLauncher";
import { PaperPage } from "@/components/PaperPage";
import { Sketch } from "@/components/Sketch";
import { durationText } from "@/lib/duration";
import { marks, neighbours, subjectLabel } from "@/lib/labels";
import { sscPaperInfo, sscPapers } from "@/lib/ssc";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const info = sscPaperInfo((await params).id);
  return { title: info ? `${info.title} — Exam Engineer` : "Paper not found" };
}

export default async function SscPaperPage({ params }: Props) {
  const info = sscPaperInfo((await params).id);
  if (!info) notFound();
  const rules = [
    `Every question has one correct option: +${info.marking!.full} for a correct answer, ${marks(info.marking!.negative)} for a wrong one, 0 if left blank.`,
  ];
  const subjects = Object.entries(info.subjects);
  const back = info.sscExam === "chsl" ? "/ssc?exam=chsl" : "/ssc";
  return (
    <PaperPage
      tone="ssc"
      sketch={<Sketch name="stopwatch" />}
      title={info.title}
      back={{ href: back, label: `All SSC ${info.sscExam.toUpperCase()} papers` }}
      facts={
        <>
          <p>{info.session}</p>
          <p>
            {info.questions} questions, {info.marks} marks, {durationText(info.durationSeconds)}
          </p>
        </>
      }
      progress={<PaperProgress id={info.id} total={info.questions} />}
      launcher={<TestLauncher info={info} base="/ssc" rules={rules} solutions={info.solutions === true} />}
      parts={{
        title: subjects.length > 1 ? "Practise one section" : "In this paper",
        rows: subjects.map(([subject, s]) => ({
          key: subject,
          name: subjectLabel(subject),
          detail: `${s.questions} questions, ${s.marks} marks`,
          practice: { href: `/ssc/${info.id}/practice?subject=${subject}`, paperId: info.id },
        })),
      }}
      more={{
        title: `More SSC ${info.sscExam.toUpperCase()} papers`,
        links: neighbours(
          sscPapers().filter((p) => p.sscExam === info.sscExam && p.year === info.year && p.tier === info.tier),
          info.id,
          (p) => ({ href: `/ssc/${p.id}`, label: p.title.replace(/^SSC \w+ /, "") }),
        ),
      }}
      notes={[
        ...rules,
        `The questions are those of the SSC paper for this shift, with the answers from its answer key. ${info.solutions ? "The solutions are written for this site." : "Worked solutions are not added yet."}`,
        ...(info.leftOut
          ? [
              `${info.leftOut} of the ${info.questions + info.leftOut} questions ${info.leftOut === 1 ? "is" : "are"} held back, because a passage or a picture was missing, a formula could not be read or the answer in the key was wrong.`,
            ]
          : []),
        info.hindi
          ? "Use the English / हिंदी switch above a question to read it in either language. English Language questions are in English only, as in the exam."
          : "This paper is in English only.",
      ]}
    />
  );
}
