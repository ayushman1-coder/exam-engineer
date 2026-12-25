"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { deviceAttempts, type DeviceAttempt } from "@/lib/attempt-state";

/** The unfinished JEE Main set the visitor used last, when there is one. */
export function ResumeLink() {
  const [last, setLast] = useState<DeviceAttempt | null>(null);
  useEffect(() => setLast(deviceAttempts().find((a) => a.status === "in_progress") || null), []);
  if (!last) return null;
  return (
    <p>
      You have an unfinished set:{" "}
      <Link href={`/attempt/${last.id}`} className="link">
        continue {last.title}
      </Link>
    </p>
  );
}
