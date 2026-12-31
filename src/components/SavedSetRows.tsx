"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { loadSummary, type PaperSummary } from "@/lib/advanced-progress";
import { marks } from "@/lib/labels";
import type { SavedSet } from "@/lib/saved-sets";

export type UsedSet = SavedSet & { summary: PaperSummary };

/** The sets the visitor has begun. Null until the browser's storage has been read. */
export function useUsedSets(sets: SavedSet[]) {
  const [used, setUsed] = useState<UsedSet[] | null>(null);
  useEffect(
    () => setUsed(sets.map((s) => ({ ...s, summary: loadSummary(s.id) })).filter((s) => s.summary.checked || s.summary.lastTest)),
    [sets],
  );
  return used;
}

export function SavedSetRows({ sets }: { sets: UsedSet[] }) {
  return (
    <ul className="panel rounded-xl p-2">
      {sets.map((s) => (
        <li key={s.id}>
          <Link href={s.href} className="row">
            <span className="min-w-0 font-semibold">{s.name}</span>
            <span className="shrink-0 text-right text-sm text-muted">
              {s.summary.checked ? <span className="block">{s.summary.checked} of {s.total} practised</span> : null}
              {s.summary.lastTest ? (
                <span className="block font-semibold text-fg">
                  Test: {marks(s.summary.lastTest.marks)} of {s.summary.lastTest.total}
                </span>
              ) : null}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
