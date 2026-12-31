"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { loadSummary } from "@/lib/advanced-progress";

/** One shift of an exam day. Filled once the visitor has started it, like the bubbles on the answer sheet. */
export function ShiftChip({ id, href, label, name }: { id: string; href: string; label: string; name: string }) {
  const [started, setStarted] = useState(false);
  useEffect(() => {
    const s = loadSummary(id);
    setStarted(Boolean(s.checked || s.lastTest));
  }, [id]);
  return (
    <Link href={href} className="chip min-h-11 max-sm:px-3" data-tone="ssc" data-on={started || undefined} aria-label={`${name}${started ? ", started" : ""}`}>
      {label}
    </Link>
  );
}
