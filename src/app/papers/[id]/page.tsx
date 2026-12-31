import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MainLauncher } from "@/components/MainLauncher";
import { Sketch } from "@/components/Sketch";
import { PaperPage } from "@/components/PaperPage";
import { catalogPaper, catalogPaperList } from "@/lib/catalog";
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
  const marking = [
    "Questions with options: +4 for a correct answer, −1 for a wrong one, 0 if left blank.",
    ...(numerical
      ? [`Numerical answers: +4 for a correct answer, ${paper.year >= 2022 ? "−1" : "0"} for a wrong one, 0 if left blank.`]
      : []),
  ];
  // The other sittings of the same session.
  const near = catalogPaperList({ years: [paper.year] }).filter((p) => p.id !== paper.id && p.session_label === paper.session_label);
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
            ...marking,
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
      notes={[...marking, "Practice shows the answer and the solution after each question. The timed test shows them at the end."]}
      more={{
        title: `More from ${[paper.session_label, paper.year].filter(Boolean).join(" ")}`,
        links: near.map((p) => ({
          href: `/papers/${p.id}`,
          label: `${dateLabel(p.exam_date, false) || p.year}, ${sittingLabel(p).toLowerCase()}`,
        })),
      }}
    />
  );
}
