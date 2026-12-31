"use client";

import { useEffect, useState } from "react";
import { AttemptRows } from "@/components/AttemptRows";
import { CustomSetRows } from "@/components/CustomSetRows";
import { EmptyState } from "@/components/EmptyState";
import { SavedSetRows, useUsedSets } from "@/components/SavedSetRows";
import { Loading } from "@/components/ui/Loading";
import { loadCustomSets, type CustomSet } from "@/lib/custom-sets";
import type { SavedSet } from "@/lib/saved-sets";
import { useAttempts } from "@/lib/use-attempts";

export function HistoryView({ sets }: { sets: SavedSet[] }) {
  const attempts = useAttempts();
  const used = useUsedSets(sets);
  const [custom, setCustom] = useState<CustomSet[]>([]);
  useEffect(() => setCustom(loadCustomSets()), []);
  if (!attempts || !used) return <Loading label="Loading history" />;
  if (!attempts.length && !custom.length && !used.length) {
    return (
      <EmptyState
        title="Nothing started yet"
        body="Every set you start is listed here with its score, so you can open it again. Choose an exam to begin."
        exams
      />
    );
  }
  return (
    <div className="space-y-10">
      {attempts.length ? (
        <section>
          <h2 className="mb-3">JEE Main</h2>
          <AttemptRows attempts={attempts} />
        </section>
      ) : null}
      {used.length ? (
        <section>
          <h2 className="mb-3">Papers and chapters of other exams</h2>
          <SavedSetRows sets={used} />
        </section>
      ) : null}
      {custom.length ? (
        <section>
          <h2 className="mb-3">Custom tests and revision</h2>
          <CustomSetRows sets={custom} />
        </section>
      ) : null}
    </div>
  );
}
