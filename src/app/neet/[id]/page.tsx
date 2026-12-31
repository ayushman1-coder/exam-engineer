import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Sketch } from "@/components/Sketch";
import { PaperPage } from "@/components/PaperPage";
import { PracticeLink } from "@/components/PracticeStart";
import { PaperProgress } from "@/components/advanced/PaperProgress";
import { TestLauncher } from "@/components/advanced/TestLauncher";
import { TYPE_LABEL, type AdvancedType } from "@/lib/advanced-types";
import { neighbours, subjectLabel } from "@/lib/labels";
import { durationText } from "@/lib/duration";
import { neetPaperInfo, neetPapers, SECTION_B_LIMIT, type NeetPaperInfo } from "@/lib/neet";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const info = neetPaperInfo((await params).id);
  return { title: info ? `${info.title} paper — Exam Engineer` : "Paper not found" };
}

function rules(info: NeetPaperInfo) {
  if (info.written) {
    return [
      "This was a written (descriptive) paper. Write your own answer to each question, then open the model answer to compare. Answers are not marked on this site.",
    ];
  }
  const list = ["Every question has one correct option: +4 for a correct answer, −1 for a wrong one, 0 if left blank."];
  if (info.sectionB) {
    list.push(
      `Each subject has Section A (35 questions, all compulsory) and Section B (15 questions). In Section B only the first ${SECTION_B_LIMIT} questions you answer are marked.`,
    );
  }
  if (info.bonus) {
    list.push(
      info.bonus === 1
        ? "One question is a bonus (dropped from the key or with no correct option): it gives +4 to everyone."
        : `${info.bonus} questions are bonus (dropped from the key or with no correct option): each gives +4 to everyone.`,
    );
  }
  return list;
}

export default async function NeetPaperPage({ params }: Props) {
  const { id } = await params;
  const info = neetPaperInfo(id);
  if (!info) notFound();
  const notes = [
    ...rules(info),
    ...(info.written
      ? []
      : [
          Object.entries(info.types)
            .map(([type, n]) => `${TYPE_LABEL[type as AdvancedType]}: ${n}`)
            .join(", "),
        ]),
    ...(info.missing
      ? [`${info.missing} questions are not included because their figures were missing from the paper copy.`]
      : []),
  ];
  return (
    <PaperPage
      tone="neet"
      sketch={<Sketch name="helix" />}
      title={info.title}
      back={{ href: "/neet", label: "All NEET papers" }}
      facts={
        <>
          {info.session ? <p>{info.session}</p> : null}
          <p>
            {info.written
              ? `${info.questions} written questions with model answers`
              : `${info.questions} questions, ${info.marks} marks, ${durationText(info.durationSeconds)}`}
          </p>
        </>
      }
      progress={<PaperProgress id={info.id} total={info.questions} />}
      launcher={
        info.written ? (
          <PracticeLink
            href={`/neet/${info.id}/practice`}
            paperId={info.id}
            facts={`${info.questions} written questions with model answers`}
            written
            className="btn btn-primary"
          >
            Read questions and model answers
          </PracticeLink>
        ) : (
          <TestLauncher info={info} base="/neet" rules={rules(info)} />
        )
      }
      parts={{
        title: "Practise one subject",
        rows: Object.entries(info.subjects).map(([subject, s]) => ({
          key: subject,
          name: subjectLabel(subject),
          detail: info.written ? `${s.questions} questions` : `${s.questions} questions, ${s.marks} marks`,
          practice: { href: `/neet/${info.id}/practice?subject=${subject}`, paperId: info.id, written: info.written },
        })),
      }}
      notes={notes}
      more={{
        title: "More NEET papers",
        links: neighbours(neetPapers(), info.id, (p) => ({ href: `/neet/${p.id}`, label: p.title })),
      }}
    />
  );
}
