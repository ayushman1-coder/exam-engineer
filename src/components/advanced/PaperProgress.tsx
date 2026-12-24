"use client";

import { useEffect, useState } from "react";
import { loadSummary, type PaperSummary } from "@/lib/advanced-progress";

/** Progress saved on this device for one paper. */
export function PaperProgress({ id, total }: { id: string; total: number }) {
  const [summary, setSummary] = useState<PaperSummary>({});
  useEffect(() => setSummary(loadSummary(id)), [id]);
  const parts: string[] = [];
  if (summary.checked) parts.push(`Practised ${summary.checked}/${total}`);
  if (summary.lastTest) parts.push(`Last test ${summary.lastTest.marks}/${summary.lastTest.total}`);
  return parts.length ? <div className="mt-1 text-xs font-medium text-accent">{parts.join(" · ")}</div> : null;
}
