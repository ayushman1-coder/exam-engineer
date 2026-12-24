import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PaperProgress } from "@/components/advanced/PaperProgress";
import { TestLauncher } from "@/components/advanced/TestLauncher";
import { TYPE_LABEL, type AdvancedType } from "@/lib/advanced-types";
import { durationText } from "@/lib/duration";
import { neetPaperInfo, SECTION_B_LIMIT, type NeetPaperInfo } from "@/lib/neet";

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
  return (
    <div className="space-y-4">
      <Link href="/neet" className="text-sm text-brand">
        ← All NEET papers
      </Link>
      <div className="panel max-w-3xl space-y-5 rounded-xl p-5 sm:p-6">
        <div>
          <h1 className="font-[family-name:var(--font-source-serif)] text-3xl font-semibold">{info.title}</h1>
          {info.session ? <p className="mt-1 text-muted">{info.session}</p> : null}
          <p className="mt-1 text-muted">
            {info.written
              ? `${info.questions} written questions with model answers`
              : `${info.questions} questions · ${info.marks} marks · ${durationText(info.durationSeconds)}`}
          </p>
          <PaperProgress id={info.id} total={info.questions} />
        </div>
        {info.written ? (
          <div className="space-y-2">
            <Link href={`/neet/${info.id}/practice`} className="btn btn-primary">
              Read questions and model answers
            </Link>
            <p className="text-sm text-muted">{rules(info)[0]}</p>
          </div>
        ) : (
          <TestLauncher info={info} base="/neet" rules={rules(info)} />
        )}
        <div>
          <h2 className="mb-2 font-semibold">Practise one subject</h2>
          <div className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
            {Object.entries(info.subjects).map(([subject, s]) => (
              <Link
                key={subject}
                href={`/neet/${info.id}/practice?subject=${subject}`}
                className="rounded-lg border border-border bg-elevated p-3 transition hover:border-brand"
              >
                <div className="font-semibold capitalize">{subject}</div>
                <div className="mt-1 text-muted">
                  {info.written ? `${s.questions} questions` : `${s.questions} questions · ${s.marks} marks`}
                </div>
              </Link>
            ))}
          </div>
        </div>
        <div>
          <h2 className="mb-2 font-semibold">About this paper</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
            {rules(info).slice(1).map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
            <li hidden={info.written}>
              {Object.entries(info.types)
                .map(([type, count]) => `${TYPE_LABEL[type as AdvancedType]}: ${count}`)
                .join(" · ")}
            </li>
            {info.missing ? (
              <li>
                {info.missing} questions are not included because their figures were missing from the paper copy.
              </li>
            ) : null}
          </ul>
        </div>
      </div>
    </div>
  );
}
