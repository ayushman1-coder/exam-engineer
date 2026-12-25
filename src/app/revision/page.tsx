"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTabs } from "@/components/ui/SectionTabs";
import { deviceIncorrectIds } from "@/lib/attempt-state";
import { count } from "@/lib/labels";
import { startAttempt } from "@/lib/start-attempt";
import { useBookmarks } from "@/lib/use-bookmarks";

const MAX = 30;

export default function RevisionPage() {
  const router = useRouter();
  const { items } = useBookmarks();
  const [wrong, setWrong] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setWrong(deviceIncorrectIds()), []);

  async function start(ids: string[], title: string) {
    setBusy(true);
    setError(null);
    try {
      router.push(
        await startAttempt({
          mode: "practice",
          sourceType: "revision",
          title,
          questionIds: ids.slice(0, MAX),
          count: Math.min(ids.length, MAX),
          order: "random",
        }),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "The questions did not open. Please try again.");
      setBusy(false);
    }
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
      ids: (items || []).map((q) => q.id),
      name: "Revision, bookmarks",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Revision">
        Go back to JEE Main questions that need another look, up to {MAX} at a time.
      </PageHeader>
      <SectionTabs set="progress" active="/revision" />
      <div className="grid gap-3 md:grid-cols-2">
        {sets.map((s) => (
          <section key={s.title} className="panel flex flex-col items-start rounded-xl p-5 sm:p-6">
            <h2>{s.title}</h2>
            <p className="mt-1 mb-5 max-w-[44ch]">{s.ids.length ? s.body : s.empty}</p>
            {s.ids.length ? (
              <button type="button" className="btn btn-primary mt-auto" disabled={busy} onClick={() => start(s.ids, s.name)}>
                Practise {count(Math.min(s.ids.length, MAX), "question")}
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
