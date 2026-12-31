"use client";

import Link from "next/link";
import { useState } from "react";
import { chapterLabel, count, subjectLabel } from "@/lib/labels";
import { answered, percent, type ChapterScore } from "@/lib/results";
import { ChapterSlate } from "./ChapterSlate";

export type WallExam = { key: string; label: string; chapters: Array<{ id: string; name: string; subject: string; href: string }> };

/** Every chapter as a slate. The chalk shows in full once a question of the chapter has been checked. */
export function ChapterWall({ exams, scores }: { exams: WallExam[]; scores: ChapterScore[] }) {
  // The exam that was practised most opens first.
  const [examKey, setExam] = useState(() => {
    const n = (key: string) => scores.filter((s) => s.exam === key).reduce((sum, s) => sum + answered(s), 0);
    return [...exams].sort((a, b) => n(b.key) - n(a.key))[0]!.key;
  });
  const [wanted, setSubject] = useState<string | null>(null);
  const exam = exams.find((e) => e.key === examKey)!;
  const subjects = [...new Set(exam.chapters.map((c) => c.subject))];
  const subject = wanted && subjects.includes(wanted) ? wanted : subjects[0]!;
  const done = new Map(scores.filter((s) => s.exam === examKey && answered(s)).map((s) => [s.key, s]));
  const lit = exam.chapters.filter((c) => done.has(c.id)).length;

  return (
    <section aria-labelledby="wall" className="board wall overflow-hidden rounded-xl">
      <div className="px-4 pt-6 pb-8 sm:px-8 sm:pt-8 sm:pb-10">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div>
            <h2 id="wall" className="text-2xl">Your wall of chapters</h2>
            <p className="mt-1 max-w-[54ch] text-muted">
              Each chapter has its own drawing. Practise the chapter and its chalk lights up.
            </p>
          </div>
          <p className="chalk text-2xl text-[var(--main)]">
            {lit} of {exam.chapters.length} lit
          </p>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <select aria-label="Exam" className="field w-auto" value={examKey} onChange={(e) => setExam(e.target.value)}>
            {exams.map((e) => (
              <option key={e.key} value={e.key}>
                {e.label}
              </option>
            ))}
          </select>
          <select aria-label="Subject" className="field w-auto" value={subject} onChange={(e) => setSubject(e.target.value)}>
            {subjects.map((s) => (
              <option key={s} value={s}>
                {subjectLabel(s)}
              </option>
            ))}
          </select>
        </div>
        <ul className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(8.25rem,1fr))] gap-x-3 gap-y-5 sm:gap-x-4">
          {exam.chapters
            .filter((c) => c.subject === subject)
            .map((c) => {
              const score = done.get(c.id);
              return (
                <li key={c.id}>
                  <Link href={c.href} className="group block rounded-lg">
                    <ChapterSlate id={c.id} dim={!score} className="aspect-[3/2] w-full" />
                    <span className="mt-1.5 block text-sm leading-snug font-semibold underline decoration-transparent underline-offset-2 group-hover:decoration-current">
                      {chapterLabel(c.name)}
                    </span>
                    <span className="block text-sm text-muted">
                      {score ? `${percent(score)}% of ${count(answered(score), "answer")}` : "Not started"}
                    </span>
                  </Link>
                </li>
              );
            })}
        </ul>
      </div>
    </section>
  );
}
