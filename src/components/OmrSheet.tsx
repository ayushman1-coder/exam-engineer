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
const TONES = ["main", "advanced", "advanced", "neet"];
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
    <div className="omr panel rounded-xl p-4 sm:p-6">
      <div className="grid min-w-0 flex-1 gap-x-10 sm:grid-cols-2">
        {[rows.slice(0, half), rows.slice(half)].map((part, i) => (
          <table key={i} className="w-full table-fixed border-collapse self-start">
            <thead className={clsx("align-bottom text-sm leading-tight", i > 0 && "max-sm:sr-only")}>
              <tr>
                <th scope="col" rowSpan={2} className="w-14 pb-2 pl-2 text-left font-semibold">
                  Year
                </th>
                <th scope="col" rowSpan={2} data-tone="main" className="pb-2 font-semibold text-tone">
                  JEE Main
                </th>
                <th scope="colgroup" colSpan={2} data-tone="advanced" className="font-semibold text-tone">
                  JEE Advanced
                </th>
                <th scope="col" rowSpan={2} data-tone="neet" className="pb-2 font-semibold text-tone">
                  NEET
                </th>
              </tr>
              <tr>
                <th scope="col" className="pt-0.5 pb-2 font-normal">
                  Paper 1
                </th>
                <th scope="col" className="pt-0.5 pb-2 font-normal">
                  Paper 2
                </th>
              </tr>
            </thead>
            <tbody>
              {part.map((row) => (
                <tr key={row.year} className="odd:bg-background">
                  <th scope="row" className="pl-2 text-left font-display font-bold">
                    {row.year}
                  </th>
                  {row.bubbles.map((b, n) => (
                    <td key={n} className="text-center" data-tone={TONES[n]}>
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
