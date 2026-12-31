"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Loading } from "@/components/ui/Loading";
import { EmptyState } from "@/components/EmptyState";
import { deviceIncorrectIds } from "@/lib/attempt-state";
import { count } from "@/lib/labels";
import { MAX_REVISION, openQuestions } from "@/lib/open-questions";
import { useBookmarks } from "@/lib/use-bookmarks";

export function RevisionView() {
  const router = useRouter();
  const { items } = useBookmarks();
  const [wrong, setWrong] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setWrong(deviceIncorrectIds()), []);

  async function start(ids: string[], title: string) {
    setBusy(true);
    setError(null);
    try {
      router.push(await openQuestions(ids.slice(0, MAX_REVISION), title, "random"));
    } catch (e) {
      setError(e instanceof Error ? e.message : "The questions did not open. Please try again.");
      setBusy(false);
    }
  }

  if (!wrong || !items) return <Loading label="Loading your questions" />;
  if (!wrong.length && !items.length) {
    return (
      <EmptyState
        title="Nothing to revise yet"
        body="Questions you answer wrongly wait here until you get them right, next to the ones you bookmark. Choose an exam to begin."
        exams
      />
    );
  }
  const sets = [
    {
      title: "Questions you got wrong",
      body: "A question leaves this list once you answer it correctly.",
      empty: "Nothing to retry. Questions you answer wrongly will wait here.",
      ids: wrong,
      name: "Revision, wrong answers",
    },
    {
      title: "Bookmarked questions",
      body: "The questions you saved while practising.",
      empty: "No bookmarks yet. Press the bookmark button beside a question to save it.",
      ids: items.map((q) => q.id),
      name: "Revision, bookmarks",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-3 md:grid-cols-2">
        {sets.map((s) => (
          <section key={s.title} className="panel flex flex-col items-start rounded-xl p-5 sm:p-6">
            <p className="font-display text-4xl leading-none font-extrabold tracking-[-0.03em] tabular-nums">{s.ids.length}</p>
            <h2 className="mt-2">{s.title}</h2>
            <p className="mt-1 mb-5 max-w-[44ch]">{s.ids.length ? s.body : s.empty}</p>
            {s.ids.length ? (
              <button type="button" className="btn btn-primary mt-auto" disabled={busy} onClick={() => start(s.ids, s.name)}>
                Practise {count(Math.min(s.ids.length, MAX_REVISION), "question")}
              </button>
            ) : null}
          </section>
        ))}
      </div>
      {error ? (
        <p role="alert" className="text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
