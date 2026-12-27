"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { deviceBookmarks, deviceIncorrectIds, deviceStats, type DeviceStats } from "@/lib/attempt-state";
import { loadSummary, type PaperSummary } from "@/lib/advanced-progress";
import { customSetHref, loadCustomSets } from "@/lib/custom-sets";
import { formatDuration } from "@/lib/client-api";
import { marks, subjectLabel } from "@/lib/labels";
import { useAttempts } from "@/lib/use-attempts";
import { AttemptRows } from "./AttemptRows";
import { EmptyState } from "./EmptyState";
import { StudyDays } from "./StudyDays";
import { Loading } from "./ui/Loading";

type Set = { id: string; name: string; href: string; total: number };
type Used = Set & { summary: PaperSummary };

export function DashboardView({ sets }: { sets: Set[] }) {
  const attempts = useAttempts();
  const [stats, setStats] = useState<DeviceStats | null>(null);
  const [used, setUsed] = useState<Used[]>([]);
  const [saved, setSaved] = useState({ wrong: 0, bookmarks: 0 });

  useEffect(() => {
    setStats(deviceStats());
    const custom = loadCustomSets().map((s) => ({ id: s.id, name: s.title, href: customSetHref(s), total: s.ids.length }));
    setUsed([...custom, ...sets].map((s) => ({ ...s, summary: loadSummary(s.id) })).filter((s) => s.summary.checked || s.summary.lastTest));
    setSaved({ wrong: deviceIncorrectIds().length, bookmarks: deviceBookmarks().length });
  }, [sets]);

  if (!attempts || !stats) return <Loading label="Loading your progress" />;

  const checked = stats.solved + used.reduce((n, s) => n + (s.summary.checked || 0), 0);
  const right = stats.correct + used.reduce((n, s) => n + (s.summary.right || 0), 0);
  if (!attempts.length && !used.length) {
    return (
      <div className="space-y-6">
      <StudyDays />
      <EmptyState
        title="Nothing here yet"
        body="Practise a chapter or take a paper. Your answers, scores and the questions you got wrong will collect on this page."
        action={{ href: "/", label: "Choose a paper" }}
      />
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
          ["Tests finished", String(done.filter((a) => a.mode === "test").length + used.filter((s) => s.summary.lastTest).length)],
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
            <h2 className="mb-3">JEE Advanced, NEET, BITSAT, NDA and mixed tests</h2>
            <ul className="panel rounded-xl p-2">
              {used.slice(0, 8).map((s) => (
                <li key={s.id}>
                  <Link href={s.href} className="row">
                    <span className="font-semibold">{s.name}</span>
                    <span className="text-right text-muted">
                      {s.summary.checked ? <span className="block">{s.summary.checked} of {s.total} practised</span> : null}
                      {s.summary.lastTest ? (
                        <span className="block">Test: {marks(s.summary.lastTest.marks)} of {s.summary.lastTest.total}</span>
                      ) : null}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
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
            <h2 className="mb-4">Correct answers by subject</h2>
            <SubjectBars subjects={stats.subjects} />
          </section>
        ) : null}

        {saved.wrong || saved.bookmarks ? (
          <section>
            <h2>Revise</h2>
            <p className="mt-2 max-w-[48ch]">
              You have {saved.wrong} JEE Main {saved.wrong === 1 ? "question" : "questions"} to try again and{" "}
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
