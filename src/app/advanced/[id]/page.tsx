import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PaperProgress } from "@/components/advanced/PaperProgress";
import { TestLauncher } from "@/components/advanced/TestLauncher";
import { advancedPaperInfo } from "@/lib/advanced";
import { durationText } from "@/lib/duration";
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
    <div className="space-y-4">
      <Link href="/advanced" className="text-sm text-brand">
        ← All JEE Advanced papers
      </Link>
      <div className="panel max-w-3xl space-y-5 rounded-xl p-5 sm:p-6">
        <div>
          <h1 className="font-[family-name:var(--font-source-serif)] text-3xl font-semibold">
            JEE Advanced {info.year} Paper {info.paper}
          </h1>
          <p className="mt-1 text-muted">
            {info.questions} questions · {info.marks} marks · {durationText(info.durationSeconds)}
          </p>
          <PaperProgress id={info.id} total={info.questions} />
        </div>
        <TestLauncher info={info} />
        <div>
          <h2 className="mb-2 font-semibold">Practise one subject</h2>
          <div className="grid gap-2 text-sm sm:grid-cols-3">
            {Object.entries(info.subjects).map(([subject, s]) => (
              <Link
                key={subject}
                href={`/advanced/${info.id}/practice?subject=${subject}`}
                className="rounded-lg border border-border bg-elevated p-3 transition hover:border-brand"
              >
                <div className="font-semibold capitalize">{subject}</div>
                <div className="mt-1 text-muted">
                  {s.questions} questions · {s.marks} marks
                </div>
              </Link>
            ))}
          </div>
        </div>
        <div>
          <h2 className="mb-2 font-semibold">Question types</h2>
          <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
            {Object.entries(info.types).map(([type, count]) => (
              <li key={type}>
                {TYPE_LABEL[type as AdvancedType]}: {count}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
