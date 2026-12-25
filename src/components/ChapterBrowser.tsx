"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PaperProgress } from "@/components/advanced/PaperProgress";
import { count, subjectLabel } from "@/lib/labels";

export type ChapterItem = { id: string; subject: string; name: string; questions: number; href: string };

/** Chapters of one subject at a time, with a box that finds a chapter by name in all of them. */
export function ChapterBrowser({ chapters, showProgress = false }: { chapters: ChapterItem[]; showProgress?: boolean }) {
  const subjects = [...new Set(chapters.map((c) => c.subject))];
  const [subject, setSubject] = useState(subjects[0]!);
  const [find, setFind] = useState("");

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
  const list = chapters.filter((c) => (words ? c.name.toLowerCase().includes(words) : c.subject === subject));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div role="group" aria-label="Subject" className="flex flex-wrap gap-2">
          {subjects.map((s) => (
            <button key={s} type="button" className="chip" aria-pressed={!words && s === subject} onClick={() => choose(s)}>
              {subjectLabel(s)}
            </button>
          ))}
        </div>
        <input
          type="search"
          value={find}
          onChange={(e) => setFind(e.target.value)}
          className="field sm:ml-auto sm:w-64"
          placeholder="Find a chapter"
          aria-label="Find a chapter"
        />
      </div>
      {list.length ? (
        <ul className="-mx-3.5 grid gap-x-6 md:grid-cols-2">
          {list.map((c) => (
            <li key={c.id}>
              <Link href={c.href} className="row">
                <span>
                  <span className="font-semibold">{c.name}</span>
                  {words ? <span className="text-muted">, {subjectLabel(c.subject)}</span> : null}
                  {showProgress ? <PaperProgress id={c.id} total={c.questions} /> : null}
                </span>
                <span className="shrink-0 text-muted">{count(c.questions, "question")}</span>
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
