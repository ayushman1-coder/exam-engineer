"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { deviceBookmarks, deviceIncorrectIds, deviceSeconds } from "@/lib/attempt-state";
import { loadCustomSets } from "@/lib/custom-sets";
import type { SavedSet } from "@/lib/saved-sets";
import { formatDuration } from "@/lib/client-api";
import { answered, loadResults, percent, sum, zero, type Counts, type Results } from "@/lib/results";
import { useAttempts } from "@/lib/use-attempts";
import { AttemptRows } from "./AttemptRows";
import { ChapterWall, type WallExam } from "./ChapterWall";
import { EmptyState } from "./EmptyState";
import { SubjectBars } from "./ResultBars";
import { SavedSetRows, useUsedSets } from "./SavedSetRows";
import { StudyDays } from "./StudyDays";
import { Loading } from "./ui/Loading";

export function DashboardView({ sets, wall }: { sets: SavedSet[]; wall: WallExam[] }) {
  const attempts = useAttempts();
  const [seconds, setSeconds] = useState(0);
  const used = useUsedSets(sets);
  const [results, setResults] = useState<Results | null>(null);
  const [customSets, setCustomSets] = useState(0);
  const [saved, setSaved] = useState({ wrong: 0, bookmarks: 0 });

  useEffect(() => {
    setSeconds(deviceSeconds());
    setResults(loadResults(sets));
    setCustomSets(loadCustomSets().length);
    setSaved({ wrong: deviceIncorrectIds().length, bookmarks: deviceBookmarks().length });
  }, [sets]);

  if (!attempts || !used || !results) return <Loading label="Loading your progress" />;

  if (!attempts.length && !used.length && !customSets) {
    return (
      <div className="space-y-6">
        <EmptyState
          title="Your first question starts this page"
          body="Practise a chapter or take a paper. Your answers, your scores and the questions you got wrong collect here. Choose an exam to begin."
          exams
        />
        <StudyDays />
        <ChapterWall exams={wall} scores={results.chapters} />
      </div>
    );
  }
  const subjects: Record<string, Counts> = {};
  for (const rows of Object.values(results.subjects)) {
    for (const [s, c] of Object.entries(rows)) subjects[s] = sum([subjects[s] || zero(), c]);
  }
  const all = sum(Object.values(results.exams));
  const open = attempts.filter((a) => a.status === "in_progress");
  const done = attempts.filter((a) => a.status !== "in_progress");

  return (
    <div className="space-y-10">
      <StudyDays />
      <dl className="flex flex-wrap gap-x-12 gap-y-5">
        {[
          ["Answers", answered(all).toLocaleString("en-IN")],
          ["Correct", answered(all) ? `${percent(all)}%` : "None yet"],
          ["Tests finished", String(results.tests.length)],
          ["Time on JEE Main", formatDuration(seconds)],
        ].map(([name, value]) => (
          <div key={name} className="flex flex-col-reverse">
            <dt className="text-muted">{name}</dt>
            <dd className="font-display text-3xl font-extrabold">{value}</dd>
          </div>
        ))}
      </dl>

      {open.length ? (
        <section>
          <h2 className="mb-3">Pick up where you stopped</h2>
          <AttemptRows attempts={open.slice(0, 4)} />
        </section>
      ) : null}

      <div className="grid items-start gap-10 lg:grid-cols-2">
        {used.length ? (
          <section>
            <div className="mb-3 flex items-baseline justify-between gap-4">
              <h2>Papers and chapters of other exams</h2>
              {used.length > 6 ? (
                <Link href="/history" className="link shrink-0">
                  See all {used.length}
                </Link>
              ) : null}
            </div>
            <SavedSetRows sets={used.slice(0, 6)} />
          </section>
        ) : null}

        {done.length ? (
          <section>
            <div className="mb-3 flex items-baseline justify-between">
              <h2>Finished JEE Main sets</h2>
              <Link href="/history" className="link">
                Full history
              </Link>
            </div>
            <AttemptRows attempts={done.slice(0, 5)} />
          </section>
        ) : null}

        {Object.keys(subjects).length ? (
          <section>
            <div className="mb-4 flex items-baseline justify-between gap-4">
              <h2>Correct answers by subject</h2>
              <Link href="/analytics" className="link shrink-0">
                Analytics
              </Link>
            </div>
            <SubjectBars subjects={subjects} />
          </section>
        ) : null}

        {saved.wrong || saved.bookmarks ? (
          <section>
            <h2>Revise</h2>
            <p className="mt-2 max-w-[48ch]">
              You have {saved.wrong} {saved.wrong === 1 ? "question" : "questions"} to try again and{" "}
              {saved.bookmarks} bookmarked.
            </p>
            <Link href="/revision" className="btn btn-primary mt-4">
              Open revision
            </Link>
          </section>
        ) : null}
      </div>

      <ChapterWall exams={wall} scores={results.chapters} />
    </div>
  );
}
