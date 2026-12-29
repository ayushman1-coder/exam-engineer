"use client";

import { nanoid } from "nanoid";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiSend } from "@/lib/client-api";
import { customSetHref, saveCustomSet, type CustomSet } from "@/lib/custom-sets";
import { enterFullscreenIfWanted, leaveFullscreen } from "@/lib/fullscreen";
import { count } from "@/lib/labels";
import { FilterPanel } from "./FilterPanel";
import { FullscreenChoice } from "./FullscreenChoice";
import { SetSize } from "./SetSize";

const EXAM_NAME = { neet: "NEET", bitsat: "BITSAT", nda: "NDA" };

export type ChapterGroup = {
  /** A year, or a name such as "Practice papers". */
  label: string;
  questions: number;
  /** The papers to take questions from. Left out for NEET, where the label is the year. */
  papers?: string[];
};

/** Choose years and a number of questions from one chapter, then start. Like ChapterSetup for JEE Main. */
export function PaperChapterSetup({
  exam,
  id,
  title,
  questions,
  groups,
  minutesEach = 1,
}: {
  exam: keyof typeof EXAM_NAME;
  /** The id of the chapter page, such as "neet-physics-gravitation". */
  id: string;
  title: string;
  /** All questions of the chapter, with the ones that cannot be marked. */
  questions: number;
  /** Newest first, without the questions that cannot be marked. */
  groups: ChapterGroup[];
  /** Time for one question in a test. */
  minutesEach?: number;
}) {
  const router = useRouter();
  const total = groups.reduce((n, g) => n + g.questions, 0);
  const [years, setYears] = useState<string[]>([]);
  const [size, setSize] = useState(20);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const chosen = years.length ? groups.filter((g) => years.includes(g.label)) : groups;
  const available = chosen.reduce((n, g) => n + g.questions, 0);
  const take = Math.min(size, available, 100);
  const minutes = Math.max(Math.ceil(take * minutesEach), 10);

  async function start(mode: "practice" | "test") {
    enterFullscreenIfWanted();
    setBusy(true);
    setError(null);
    try {
      const { ids } = await apiSend<{ ids: string[] }>("/api/custom", "POST", {
        filters: {
          subjects: [],
          chapters: [id.slice(exam.length + 1)],
          years: exam === "neet" ? years.map(Number) : [],
          types: [],
          papers: exam === "neet" || !years.length ? undefined : chosen.flatMap((g) => g.papers || []),
        },
        counts: { [exam]: take },
      });
      const set: CustomSet = {
        id: `custom-${nanoid(12)}`,
        title: `${EXAM_NAME[exam]}, ${title}`,
        mode,
        exams: [exam],
        ids,
        seconds: minutes * 60,
        createdAt: new Date().toISOString(),
      };
      if (!saveCustomSet(set)) throw new Error("Your browser is blocking storage for this site, so the questions cannot open.");
      router.push(customSetHref(set));
    } catch (e) {
      leaveFullscreen();
      setError(e instanceof Error ? e.message : "The questions did not open. Please try again.");
      setBusy(false);
    }
  }

  return (
    <div className="panel max-w-3xl space-y-6 rounded-xl p-5 sm:p-6">
      <SetSize value={size} onChange={setSize} max={100} />
      <div>
        <FilterPanel title="Years" options={groups.map((g) => ({ value: g.label, label: g.label }))} selected={years} onChange={setYears} />
        <p className="mt-2 text-sm text-muted">
          {years.length ? `${count(available, "question")} in these years` : `All years, ${count(available, "question")}`}
        </p>
      </div>
      <FullscreenChoice />
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn btn-primary" disabled={busy || !take} onClick={() => start("practice")}>
          Practise {count(take, "question")}
        </button>
        <button type="button" className="btn btn-secondary" disabled={busy || !take} onClick={() => start("test")}>
          Take as a {minutes}-minute test
        </button>
      </div>
      {error ? (
        <p role="alert" className="text-danger">
          {error}
        </p>
      ) : null}
      <p className="border-t border-border pt-4 text-sm text-muted">
        Or{" "}
        <Link className="link" href={`/${exam}/chapters/${id}/practice`}>
          go through all {count(questions, "question")} in order
        </Link>
        , newest paper first. Your progress there is kept.
        {questions > total
          ? ` ${count(questions - total, "question")} of this chapter ${questions - total === 1 ? "has" : "have"} no marks, so the random sets leave ${questions - total === 1 ? "it" : "them"} out.`
          : null}
      </p>
    </div>
  );
}
