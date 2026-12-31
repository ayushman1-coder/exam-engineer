import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PaperProgress } from "@/components/advanced/PaperProgress";
import { TestLauncher } from "@/components/advanced/TestLauncher";
import { PaperPage } from "@/components/PaperPage";
import { Sketch } from "@/components/Sketch";
import { durationText } from "@/lib/duration";
import { marks, neighbours, subjectLabel } from "@/lib/labels";
import { ndaPaperInfo, ndaPapers, ndaWithoutKey } from "@/lib/nda";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const info = ndaPaperInfo((await params).id);
  return { title: info ? `${info.title} — Exam Engineer` : "Paper not found" };
}

export default async function NdaPaperPage({ params }: Props) {
  const info = ndaPaperInfo((await params).id);
  if (!info) notFound();
  const rules = [
    `Every question has one correct option: +${info.marking!.full} for a correct answer, ${marks(info.marking!.negative)} for a wrong one, 0 if left blank.`,
  ];
  const subjects = Object.entries(info.subjects);
  return (
    <PaperPage
      tone="nda"
      sketch={<Sketch name="compass" />}
      title={info.title}
      back={
        info.year
          ? { href: `/nda/years/${info.year}`, label: `NDA ${info.year}` }
          : { href: "/nda/practice-papers", label: "NDA practice papers" }
      }
      facts={
        <>
          <p>{info.session}</p>
          <p>
            {info.questions} questions, {info.marks} marks, {durationText(info.durationSeconds)}
          </p>
        </>
      }
      progress={<PaperProgress id={info.id} total={info.questions} />}
      launcher={<TestLauncher info={info} base="/nda" rules={rules} />}
      parts={{
        title: subjects.length > 1 ? "Practise one subject" : "In this paper",
        rows: subjects.map(([subject, s]) => ({
          key: subject,
          name: subjectLabel(subject),
          detail: `${s.questions} questions, ${s.marks} marks`,
          practice: { href: `/nda/${info.id}/practice?subject=${subject}`, paperId: info.id },
        })),
      }}
      more={{
        title: info.year ? "More NDA papers" : "More practice papers",
        links: neighbours(
          ndaPapers().filter((p) => Boolean(p.year) === Boolean(info.year)),
          info.id,
          (p) => ({ href: `/nda/${p.id}`, label: p.title }),
        ),
      }}
      notes={[
        ...rules,
        info.year && ndaWithoutKey(info.id)
          ? "The questions are those of the UPSC paper. UPSC's answer key for this paper could not be found, so the answers and solutions were worked out for this site."
          : info.year
          ? `The questions are those of the UPSC paper, and the answers were checked against ${info.id.startsWith("nda-2026-2-") ? "UPSC's provisional key, as the final key is not out yet" : "its official key"}. The solutions are written for this site.`
          : "The questions are original and written for this site. This is not a previous-year paper.",
        "The written exam has two papers, Mathematics and the General Ability Test, for 900 marks in all.",
      ]}
    />
  );
}
