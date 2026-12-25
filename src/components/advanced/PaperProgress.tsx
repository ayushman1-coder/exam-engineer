"use client";

import { useEffect, useState } from "react";
import { loadSummary, type PaperSummary } from "@/lib/advanced-progress";

const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Progress saved on this device for one paper. */
export function PaperProgress({ id, total }: { id: string; total: number }) {
  const [summary, setSummary] = useState<PaperSummary>({});
  useEffect(() => setSummary(loadSummary(id)), [id]);
  const parts: string[] = [];
  if (summary.checked) parts.push(`Practised ${summary.checked} of ${total}`);
  if (summary.lastTest) parts.push(`last test ${summary.lastTest.marks} of ${summary.lastTest.total} marks`);
  return parts.length ? <span className="block text-sm font-semibold text-ok">{upper(parts.join(", "))}</span> : null;
}
