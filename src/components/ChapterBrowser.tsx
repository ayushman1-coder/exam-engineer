"use client";

import { NotebookPen } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PaperProgress } from "@/components/advanced/PaperProgress";
import { count, subjectLabel } from "@/lib/labels";
import { ChapterSlate } from "./ChapterSlate";

export type ChapterItem = {
  id: string;
  subject: string;
  name: string;
  questions: number;
  href: string;
  /** The formula sheet, where the chapter opens its questions directly. */
  sheet?: string;
  /** Questions in each recent year, oldest first. */
  recent: number[];
};

/** Small bars: how many questions came each year. */
function YearBars({ recent, years }: { recent: number[]; years: number[] }) {
  const top = Math.max(1, ...recent);
  return (
    <span
      role="img"
      aria-label={`Questions a year: ${recent.map((n, i) => `${years[i]}: ${n}`).join(", ")}`}
      title={recent.map((n, i) => `${years[i]}: ${n}`).join("\n")}
      className="flex h-7 w-16 shrink-0 items-end gap-[2px] sm:w-24 sm:gap-[3px]"
    >
      {recent.map((n, i) => (
        <span key={i} className="flex-1 rounded-[1.5px] bg-tone" style={{ height: n ? `${Math.max(14, (n / top) * 100)}%` : "2px", opacity: n ? 0.35 + 0.65 * (n / top) : 0.3 }} />
      ))}
    </span>
  );
}

/** Chapters of one subject at a time, with a box that finds a chapter by name in all of them. */
export function ChapterBrowser({
  chapters,
  from,
  to,
  years = Array.from({ length: to - from + 1 }, (_, i) => from + i),
  barsNote = `The bars show how many questions came each year, ${from} to ${to}.`,
  mostLabel = "Most asked",
  showProgress = false,
}: {
  chapters: ChapterItem[];
  /** First and last year of the bars. */
  from: number;
  to: number;
  /** The year of each bar, when some years between the first and the last are left out. */
  years?: number[];
  barsNote?: string;
  /** Name of the order that puts the chapters with the tallest bars first. */
  mostLabel?: string;
  showProgress?: boolean;
}) {
  const router = useRouter();
  const subjects = [...new Set(chapters.map((c) => c.subject))];
  const [subject, setSubject] = useState(subjects[0]!);
  const [find, setFind] = useState("");
  const [sort, setSort] = useState<"syllabus" | "asked">("syllabus");

  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("subject");
    if (wanted && chapters.some((c) => c.subject === wanted)) setSubject(wanted);
  }, [chapters]);

  function choose(next: string) {
    setSubject(next);
    setFind("");
    window.history.replaceState(null, "", `?subject=${next}`);
  }

  const words = find.trim().toLowerCase();
  const recentTotal = (c: ChapterItem) => c.recent.reduce((n, x) => n + x, 0);
  const list = chapters
    .filter((c) => (words ? c.name.toLowerCase().includes(words) : c.subject === subject))
    .sort((a, b) => (sort === "asked" ? recentTotal(b) - recentTotal(a) : 0));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div role="group" aria-label="Subject" className="flex flex-wrap gap-2">
          {subjects.map((s) => (
            <button key={s} type="button" data-tone={s} className="chip" aria-pressed={!words && s === subject} onClick={() => choose(s)}>
              {subjectLabel(s)}
            </button>
          ))}
        </div>
        <div className="flex gap-2 max-sm:w-full sm:ml-auto">
          <select
            aria-label="Order"
            value={sort}
            onChange={(e) => setSort(e.target.value as typeof sort)}
            className="field w-auto"
          >
            <option value="syllabus">A to Z</option>
            <option value="asked">{mostLabel}</option>
          </select>
          <input
            type="search"
            value={find}
            onChange={(e) => setFind(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && words && list[0]) router.push(list[0].href);
            }}
            className="field sm:w-52"
            placeholder="Find a chapter"
            aria-label="Find a chapter"
          />
        </div>
      </div>
      {list.length ? (
        <>
          <p className="text-sm text-muted">{barsNote}</p>
          <ul className="ruled ruled-2">
            {list.map((c) => (
              <li key={c.id} data-tone={c.subject} className={c.sheet ? "flex items-center" : undefined}>
                <Link href={c.href} className="row group h-full min-h-16 min-w-0 flex-1 gap-3 sm:gap-4">
                  <ChapterSlate id={c.id} className="h-13 w-19 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block leading-snug font-semibold group-hover:underline group-hover:decoration-tone group-hover:decoration-2 group-hover:underline-offset-4">{c.name}</span>
                    <span className="block text-sm text-muted tabular-nums">
                      {words ? `${subjectLabel(c.subject)}, ` : ""}
                      {count(c.questions, "question")}
                    </span>
                    {showProgress ? <PaperProgress id={c.id} total={c.questions} /> : null}
                  </span>
                  <YearBars recent={c.recent} years={years} />
                </Link>
                {c.sheet ? (
                  <Link href={c.sheet} aria-label={`Formula sheet: ${c.name}`} title="Formula sheet" className="btn btn-ghost btn-icon text-tone">
                    <NotebookPen aria-hidden size={20} />
                  </Link>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p>No chapter has “{find.trim()}” in its name. Try a shorter word.</p>
      )}
    </div>
  );
}
