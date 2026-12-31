import Link from "next/link";
import { ChapterSlate } from "./ChapterSlate";

export type ExamRow = {
  key: string;
  name: string;
  about: string;
  years: string;
  papers: number;
  questions: number;
  papersHref: string;
  chaptersHref?: string;
  /** The chapter whose drawing stands for the exam. */
  drawing: string;
};

const n = (x: number) => x.toLocaleString("en-IN");

/** All exams in one register, set like the date sheet that a school pins up. */
export function ExamRegister({ rows }: { rows: ExamRow[] }) {
  return (
    <div>
      <div aria-hidden className="grid grid-cols-[18rem_minmax(0,1fr)_5rem_6rem_13rem] gap-x-6 border-b-2 border-fg pb-2 text-sm font-semibold text-muted max-lg:hidden">
        <span>Exam</span>
        <span>What is here</span>
        <span className="text-right">Papers</span>
        <span className="text-right">Questions</span>
        <span />
      </div>
      <ul className="max-lg:border-t-2 max-lg:border-fg">
        {rows.map((r) => (
          <li
            key={r.key}
            data-tone={r.key}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-1 border-b border-border py-4 lg:grid-cols-[18rem_minmax(0,1fr)_5rem_6rem_13rem]"
          >
            <h3 className="flex items-center gap-4">
              <ChapterSlate id={r.drawing} className="h-14 w-20 shrink-0" />
              <Link href={r.papersHref} className="year text-[1.625rem] leading-tight decoration-2 underline-offset-4 hover:underline">
                {r.name}
              </Link>
            </h3>
            <p className="text-right text-sm text-muted lg:hidden">
              {n(r.papers)} papers
              <br />
              {n(r.questions)} questions
            </p>
            <p className="text-muted max-lg:col-span-2">
              <span className="font-semibold text-fg">{r.years}.</span> {r.about}
            </p>
            <p className="text-right font-semibold max-lg:hidden">{n(r.papers)}</p>
            <p className="text-right font-semibold max-lg:hidden">{n(r.questions)}</p>
            <p className="flex gap-2 max-lg:col-span-2 max-lg:mt-2 lg:justify-end">
              <Link href={r.papersHref} className="btn btn-secondary px-3.5" aria-label={`${r.name} papers`}>
                Papers
              </Link>
              {r.chaptersHref ? (
                <Link href={r.chaptersHref} className="btn btn-secondary px-3.5" aria-label={`${r.name} chapters`}>
                  Chapters
                </Link>
              ) : null}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
