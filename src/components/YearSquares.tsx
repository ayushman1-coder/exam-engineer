"use client";

import { useEffect, useState } from "react";
import { deviceAttempts } from "@/lib/attempt-state";

/** One square for each paper of a year, grouped by month. Papers the visitor has opened are filled. */
export function YearSquares({ months }: { months: Array<{ name: string; ids: string[] }> }) {
  const [opened, setOpened] = useState<Set<string>>(new Set());
  useEffect(() => setOpened(new Set(deviceAttempts().flatMap((a) => (a.paper_id ? [a.paper_id] : [])))), []);
  const done = months.flatMap((m) => m.ids).filter((id) => opened.has(id)).length;
  return (
    <span className="flex flex-wrap content-center gap-x-5 gap-y-2 py-4 pr-4" data-tone="main">
      {months.map((m) => (
        <span key={m.name}>
          <span className="block text-sm text-muted">{m.name}</span>
          <span aria-hidden className="mt-1 flex flex-wrap gap-1">
            {m.ids.map((id) => (
              <span key={id} className={`size-3.5 rounded-[3px] border-[1.5px] border-tone ${opened.has(id) ? "bg-tone" : "bg-tone-tint"}`} />
            ))}
          </span>
        </span>
      ))}
      {done ? <span className="sr-only">{done} opened</span> : null}
    </span>
  );
}
