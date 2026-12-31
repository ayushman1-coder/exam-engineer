"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { deviceBookmarks, deviceIncorrectIds, deviceStats, type DeviceStats } from "@/lib/attempt-state";
import { loadSummary } from "@/lib/advanced-progress";
import { loadCustomSets } from "@/lib/custom-sets";
import type { SavedSet } from "@/lib/saved-sets";
import { formatDuration } from "@/lib/client-api";
import { subjectLabel } from "@/lib/labels";
import { useAttempts } from "@/lib/use-attempts";
import { AttemptRows } from "./AttemptRows";
import { EmptyState } from "./EmptyState";
import { SavedSetRows, useUsedSets } from "./SavedSetRows";
import { StudyDays } from "./StudyDays";
import { Loading } from "./ui/Loading";

export function DashboardView({ sets }: { sets: SavedSet[] }) {
  const attempts = useAttempts();
  const [stats, setStats] = useState<DeviceStats | null>(null);
  const used = useUsedSets(sets);
  const [custom, setCustom] = useState({ checked: 0, right: 0, tests: 0, sets: 0 });
  const [saved, setSaved] = useState({ wrong: 0, bookmarks: 0 });

  useEffect(() => {
    setStats(deviceStats());
    const own = loadCustomSets().map((x) => loadSummary(x.id));
    setCustom({
      checked: own.reduce((n, x) => n + (x.checked || 0), 0),
      right: own.reduce((n, x) => n + (x.right || 0), 0),
      tests: own.filter((x) => x.lastTest).length,
      sets: own.length,
    });
    setSaved({ wrong: deviceIncorrectIds().length, bookmarks: deviceBookmarks().length });
  }, []);

  if (!attempts || !stats || !used) return <Loading label="Loading your progress" />;

  const checked = stats.solved + used.reduce((n, s) => n + (s.summary.checked || 0), 0) + custom.checked;
  const right = stats.correct + used.reduce((n, s) => n + (s.summary.right || 0), 0) + custom.right;
  if (!attempts.length && !used.length && !custom.sets) {
    return (
      <div className="space-y-6">
        <EmptyState
          title="Your first question starts this page"
          body="Practise a chapter or take a paper. Your answers, your scores and the questions you got wrong collect here. Choose an exam to begin."
          exams
        />
        <StudyDays />
      </div>
    );
  }
  const open = attempts.filter((a) => a.status === "in_progress");
  const done = attempts.filter((a) => a.status !== "in_progress");

  return (
    <div className="space-y-10">
      <StudyDays />
      <dl className="flex flex-wrap gap-x-12 gap-y-5">
        {[
          ["Questions checked", checked.toLocaleString("en-IN")],
          ["Correct", checked ? `${Math.round((right / checked) * 100)}%` : "None yet"],
          ["Tests finished", String(done.filter((a) => a.mode === "test").length + used.filter((s) => s.summary.lastTest).length + custom.tests)],
          ["Time on JEE Main", formatDuration(stats.seconds)],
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

        {stats.subjects.length ? (
          <section>
            <h2 className="mb-4">JEE Main answers by subject</h2>
            <SubjectBars subjects={stats.subjects} />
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
    </div>
  );
}

export function SubjectBars({ subjects }: { subjects: DeviceStats["subjects"] }) {
  return (
    <ul className="space-y-4">
      {subjects.map((s) => {
        const pct = Math.round((s.correct / s.solved) * 100);
        return (
          <li key={s.subject} data-tone={s.subject}>
            <div className="flex justify-between">
              <span className="font-semibold">{subjectLabel(s.subject)}</span>
              <span>
                {pct}% <span className="text-muted">({s.correct} of {s.solved})</span>
              </span>
            </div>
            <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-border">
              <div className="h-full rounded-full bg-tone" style={{ width: `${pct}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
