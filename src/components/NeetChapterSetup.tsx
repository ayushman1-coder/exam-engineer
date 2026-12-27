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

/** Choose years and a number of questions from one NEET chapter, then start. Like ChapterSetup for JEE Main. */
export function NeetChapterSetup({
  id,
  title,
  yearCounts,
}: {
  /** The chapter id in neet-chapters.json, such as "neet-physics-gravitation". */
  id: string;
  title: string;
  yearCounts: Record<string, number>;
}) {
  const router = useRouter();
  const all = Object.keys(yearCounts).sort((a, b) => Number(b) - Number(a));
  const total = all.reduce((n, y) => n + yearCounts[y]!, 0);
  const [years, setYears] = useState<string[]>([]);
  const [size, setSize] = useState(20);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const available = (years.length ? years : all).reduce((n, y) => n + (yearCounts[y] || 0), 0);
  const take = Math.min(size, available, 100);
  // NEET gives about a minute for each question.
  const minutes = Math.max(take, 10);

  async function start(mode: "practice" | "test") {
    enterFullscreenIfWanted();
    setBusy(true);
    setError(null);
    try {
      const { ids } = await apiSend<{ ids: string[] }>("/api/custom", "POST", {
        filters: { subjects: [], chapters: [id.replace(/^neet-/, "")], years: years.map(Number), types: [] },
        counts: { main: 0, advanced: 0, neet: take, bitsat: 0 },
      });
      const set: CustomSet = {
        id: `custom-${nanoid(12)}`,
        title: `NEET, ${title}`,
        mode,
        exams: ["neet"],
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
        <FilterPanel title="Years" options={all.map((y) => ({ value: y, label: y }))} selected={years} onChange={setYears} />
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
        <Link className="link" href={`/neet/chapters/${id}/practice`}>
          go through all {count(total, "question")} in order
        </Link>
        , newest paper first. Your progress there is kept.
      </p>
    </div>
  );
}
