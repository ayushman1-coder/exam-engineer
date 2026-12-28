import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MainLauncher } from "@/components/MainLauncher";
import { Sketch } from "@/components/Sketch";
import { PaperPage } from "@/components/PaperPage";
import { catalogPaper } from "@/lib/catalog";
import { durationText } from "@/lib/duration";
import { count, dateLabel, sittingLabel, subjectLabel } from "@/lib/labels";

type Props = { params: Promise<{ id: string }> };
const SECONDS = 3 * 60 * 60;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = catalogPaper((await params).id);
  return { title: p ? `JEE Main ${dateLabel(p.exam_date) || p.year} — Exam Engineer` : "Paper not found" };
}

export default async function Page({ params }: Props) {
  const paper = catalogPaper((await params).id);
  if (!paper) notFound();
  const name = `JEE Main, ${dateLabel(paper.exam_date) || paper.year}`;
  const subjects = ["physics", "chemistry", "mathematics"].flatMap((key) => {
    const row = paper.bySubject?.[key];
    return row?.total ? [{ key, ...row }] : [];
  });
  const numerical = subjects.reduce((n, s) => n + s.numerical, 0);
  return (
    <PaperPage
      tone="main"
      sketch={<Sketch name="lens" />}
      title={name}
      back={{ href: `/years/${paper.year}`, label: `JEE Main ${paper.year}` }}
      facts={`${sittingLabel(paper)}, ${count(paper.question_count, "question")}, ${durationText(SECONDS)}`}
      launcher={
        <MainLauncher
          paperId={paper.id}
          title={`${name}, ${sittingLabel(paper).toLowerCase()}`}
          questions={count(paper.question_count, "question")}
          seconds={SECONDS}
          rules={[
            `${count(paper.question_count, "question")} in ${durationText(SECONDS)}.`,
            "Options: 4 marks for a correct answer, 1 mark taken off for a wrong one.",
            ...(numerical ? [`Numerical answers: 4 marks for a correct answer, ${paper.year >= 2022 ? "1 mark" : "nothing"} taken off for a wrong one.`] : []),
          ]}
        />
      }
      parts={{
        title: "In this paper",
        rows: subjects.map((s) => ({
          key: s.key,
          name: subjectLabel(s.key),
          detail: s.numerical ? `${s.mcq} with options, ${s.numerical} numerical` : count(s.total, "question"),
        })),
      }}
    />
  );
}
