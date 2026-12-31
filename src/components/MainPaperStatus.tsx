"use client";

import { useEffect, useState } from "react";
import { deviceAttempts, type DeviceAttempt } from "@/lib/attempt-state";
import { AttemptScore } from "./AttemptRows";

/** What the visitor did with a JEE Main paper, or its size when nothing yet. */
export function MainPaperStatus({ id, fallback }: { id: string; fallback: React.ReactNode }) {
  const [last, setLast] = useState<DeviceAttempt | null>(null);
  useEffect(() => setLast(deviceAttempts().find((a) => a.paper_id === id) || null), [id]);
  if (!last) return fallback;
  if (last.status === "in_progress") return <span className="font-semibold text-brand">Started</span>;
  return (
    <span className="font-semibold text-ok">
      <AttemptScore attempt={last} />
    </span>
  );
}
