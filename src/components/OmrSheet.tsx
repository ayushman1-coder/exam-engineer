"use client";

import clsx from "clsx";
import Link from "next/link";
import { useEffect, useState } from "react";
import { deviceAttempts } from "@/lib/attempt-state";
import { loadSummary } from "@/lib/advanced-progress";

export type SheetBubble = {
  mark: string;
  name: string;
  href: string;
  /** Saved progress under any of these fills the bubble. */
  ids: string[];
  kind: "main" | "device";
} | null;
export type SheetRow = { year: number; bubbles: SheetBubble[] };

/**
 * Every paper on one answer sheet: one row a year, one bubble a paper. A bubble
 * opens its paper, and is filled once the visitor has started it.
 */
export function OmrSheet({ rows }: { rows: SheetRow[] }) {
  const [started, setStarted] = useState<Set<string>>(new Set());
  useEffect(() => {
    const done = new Set(deviceAttempts().flatMap((a) => (a.paper_id ? [a.paper_id] : [])));
    for (const row of rows) {
      for (const b of row.bubbles) {
        if (b?.kind !== "device") continue;
        for (const id of b.ids) {
          const s = loadSummary(id);
          if (s.checked || s.lastTest) done.add(id);
        }
      }
    }
    setStarted(done);
  }, [rows]);

  const half = Math.ceil(rows.length / 2);
  return (
    <div className="omr-sheet p-3 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-1 pb-3">
        <p className="font-display text-lg font-extrabold tracking-[-0.01em]">Answer sheet</p>
        <p className="text-sm">Darken one bubble to open that paper</p>
      </div>
      <div className="omr-frame grid min-w-0 gap-x-8 px-1 py-3 sm:grid-cols-2 sm:px-3">
        {[rows.slice(0, half), rows.slice(half)].map((part, i) => (
          <table key={i} className="w-full table-fixed self-start">
            <thead className={clsx("align-bottom text-sm leading-tight max-sm:text-[0.6875rem] max-sm:tracking-tight", i > 0 && "max-sm:sr-only")}>
              <tr>
                <th scope="col" rowSpan={2} className="w-5 p-0">
                  <span className="sr-only">Timing mark</span>
                </th>
                <th scope="col" rowSpan={2} className="w-14 pb-2 pl-2 text-left font-bold max-sm:w-12 max-sm:pl-1.5">
                  Year
                </th>
                <th scope="col" rowSpan={2} className="pb-2 font-bold">
                  JEE Main
                </th>
                <th scope="colgroup" colSpan={2} className="font-bold">
                  JEE Advanced
                </th>
                <th scope="col" rowSpan={2} className="pb-2 font-bold">
                  NEET
                </th>
                <th scope="col" rowSpan={2} className="pb-2 font-bold">
                  BITSAT
                </th>
              </tr>
              <tr>
                <th scope="col" className="pt-0.5 pb-2 font-medium">
                  Paper 1
                </th>
                <th scope="col" className="pt-0.5 pb-2 font-medium">
                  Paper 2
                </th>
              </tr>
            </thead>
            <tbody>
              {part.map((row) => (
                <tr key={row.year}>
                  <td aria-hidden className="p-0">
                    <span className="mark" />
                  </td>
                  <th scope="row" className="pl-2 text-left font-display font-extrabold text-fg tabular-nums">
                    {row.year}
                  </th>
                  {row.bubbles.map((b, n) => (
                    <td key={n} className="text-center">
                      {b ? (
                        <Link href={b.href} title={b.name} className="inline-flex size-11 items-center justify-center rounded-full">
                          <span className="bubble" data-state={b.ids.some((id) => started.has(id)) ? "on" : undefined}>
                            <span aria-hidden>{b.mark}</span>
                            <span className="sr-only">
                              {b.name}
                              {b.ids.some((id) => started.has(id)) ? ", started" : ""}
                            </span>
                          </span>
                        </Link>
                      ) : null}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        ))}
      </div>
    </div>
  );
}
