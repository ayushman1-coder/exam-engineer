"use client";

import { useEffect, useState } from "react";
import { deviceAttempts, type DeviceAttempt } from "@/lib/attempt-state";
import { marks } from "@/lib/labels";

/** What the visitor did with a JEE Main paper, or its size when nothing yet. */
export function MainPaperStatus({ id, fallback }: { id: string; fallback: string }) {
  const [last, setLast] = useState<DeviceAttempt | null>(null);
  useEffect(() => setLast(deviceAttempts().find((a) => a.paper_id === id) || null), [id]);
  if (!last) return fallback;
  if (last.status === "in_progress") return <span className="font-semibold text-brand">Started</span>;
  return (
    <span className="font-semibold text-ok">
      {marks(last.marks_obtained)} of {last.total_marks ?? 0} marks
    </span>
  );
}
