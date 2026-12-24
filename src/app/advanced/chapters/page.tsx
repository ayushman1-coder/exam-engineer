import type { Metadata } from "next";
import Link from "next/link";
import { AdvancedTabs } from "@/components/advanced/AdvancedTabs";
import { PaperProgress } from "@/components/advanced/PaperProgress";
import { advancedChapters } from "@/lib/advanced";

export const metadata: Metadata = {
  title: "JEE Advanced chapter-wise PYQs — Exam Engineer",
  description: "JEE Advanced previous year questions sorted by chapter in Physics, Chemistry and Mathematics.",
};

export default function AdvancedChaptersPage() {
  const chapters = advancedChapters();
  const subjects = [...new Set(chapters.map((c) => c.subject))];
  const total = chapters.reduce((sum, c) => sum + c.questions, 0);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-[family-name:var(--font-source-serif)] text-3xl font-semibold">
          JEE Advanced chapter-wise PYQs
        </h1>
        <p className="mt-1 max-w-2xl text-muted">
          {total.toLocaleString("en-IN")} questions from 2007 to 2026, sorted into {chapters.length} chapters. A
          question that uses more than one chapter is listed under its main one.
        </p>
      </div>
      <AdvancedTabs active="chapters" />
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {subjects.map((s) => (
          <a key={s} href={`#${s}`} className="font-medium text-brand capitalize">
            {s} ↓
          </a>
        ))}
      </div>
      {subjects.map((subject) => {
        const list = chapters.filter((c) => c.subject === subject);
        return (
          <section key={subject} id={subject} className="scroll-mt-24">
            <h2 className="font-[family-name:var(--font-source-serif)] text-2xl font-semibold capitalize">{subject}</h2>
            <p className="mt-1 text-sm text-muted">
              {list.length} chapters · {list.reduce((sum, c) => sum + c.questions, 0)} questions
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {list.map((c) => (
                <Link
                  key={c.id}
                  href={`/advanced/chapters/${c.id}/practice`}
                  className="panel rounded-xl p-4 transition hover:-translate-y-0.5"
                >
                  <div className="font-semibold">{c.name}</div>
                  <div className="mt-1 text-sm text-muted">
                    {c.questions} {c.questions === 1 ? "question" : "questions"}
                  </div>
                  <PaperProgress id={c.id} total={c.questions} />
                </Link>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
