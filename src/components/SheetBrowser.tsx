"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { subjectLabel } from "@/lib/labels";
import type { SheetInfo } from "@/lib/sheets";
import { SectionTabs } from "./ui/SectionTabs";

type Exam = "main" | "advanced" | "neet" | "bitsat" | "nda";

/**
 * The formula sheets as small pages with their own figure, one subject at a time.
 * Opened from an exam ("?exam=main"), it shows the chapters of that exam only.
 */
export function SheetBrowser({ sheets: all, exams }: { sheets: SheetInfo[]; exams: Record<string, { label: string; keys: string[] }> }) {
  const [exam, setExam] = useState<Exam | null>(null);
  const keys = exam && new Set(exams[exam]!.keys);
  const sheets = keys ? all.filter((s) => keys.has(s.key)) : all;
  const subjects = [...new Set(sheets.map((s) => s.subject))];
  const [wanted, setSubject] = useState(subjects[0]!);
  const subject = subjects.includes(wanted) ? wanted : subjects[0]!;
  const [find, setFind] = useState("");
  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const from = query.get("exam");
    if (from && Object.hasOwn(exams, from)) setExam(from as Exam);
    const asked = query.get("subject");
    if (asked) setSubject(asked);
  }, [exams]);

  const words = find.trim().toLowerCase();
  const list = sheets.filter((s) => (words ? s.name.toLowerCase().includes(words) : s.subject === subject));
  return (
    <div className="space-y-6">
      {exam ? <SectionTabs set={exam} active={`/formulas?exam=${exam}`} /> : null}
      <div className="flex flex-wrap items-center gap-3">
        <div role="group" aria-label="Subject" className="flex flex-wrap gap-2">
          {subjects.map((s) => (
            <button
              key={s}
              type="button"
              data-tone={s}
              className="chip"
              aria-pressed={!words && s === subject}
              onClick={() => {
                setSubject(s);
                setFind("");
                window.history.replaceState(null, "", exam ? `?exam=${exam}&subject=${s}` : `?subject=${s}`);
              }}
            >
              {subjectLabel(s)}
            </button>
          ))}
        </div>
        <input type="search" value={find} onChange={(e) => setFind(e.target.value)} className="field sm:ml-auto sm:w-60" placeholder="Find a chapter" aria-label="Find a chapter" />
      </div>
      {list.length ? (
        <ul className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-6">
          {list.map((s) => (
            <li key={s.key} data-tone={s.subject}>
              <Link href={`/formulas/${s.key}${exam ? `?exam=${exam}` : ""}`} className="sheet-thumb group">
                <span className="sheet-thumb-page">
                  <svg viewBox="0 0 240 150" aria-hidden>
                    <use href={`/figures/${s.figure}.svg#f`} />
                  </svg>
                </span>
                <span className="mt-2.5 block leading-snug font-semibold underline decoration-transparent decoration-2 underline-offset-4 group-hover:decoration-[var(--tone)]">{s.name}</span>
                <span className="block text-sm text-muted">
                  {words ? `${subjectLabel(s.subject)}, ` : ""}
                  {s.size}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p>No chapter has “{find.trim()}” in its name. Try a shorter word.</p>
      )}
    </div>
  );
}
