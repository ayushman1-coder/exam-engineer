"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { subjectLabel } from "@/lib/labels";
import type { SheetInfo } from "@/lib/sheets";

/** Every formula sheet as a small page with its own figure, one subject at a time. */
export function SheetBrowser({ sheets }: { sheets: SheetInfo[] }) {
  const subjects = [...new Set(sheets.map((s) => s.subject))];
  const [subject, setSubject] = useState(subjects[0]!);
  const [find, setFind] = useState("");
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("subject");
    if (wanted && sheets.some((s) => s.subject === wanted)) setSubject(wanted);
  }, [sheets]);

  const words = find.trim().toLowerCase();
  const list = sheets.filter((s) => (words ? s.name.toLowerCase().includes(words) : s.subject === subject));
  return (
    <div className="space-y-6">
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
                window.history.replaceState(null, "", `?subject=${s}`);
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
              <Link href={`/formulas/${s.key}`} className="sheet-thumb group">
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
