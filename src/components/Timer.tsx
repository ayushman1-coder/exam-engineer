"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

function useNow(enabled: boolean) {
  return useSyncExternalStore(
    (onStoreChange) => {
      if (!enabled) return () => {};
      const id = setInterval(onStoreChange, 1000);
      return () => clearInterval(id);
    },
    () => Date.now(),
    () => 0,
  );
}

export function Timer({
  endsAt,
  onExpire,
}: {
  endsAt?: string | null;
  onExpire?: () => void;
}) {
  const enabled = Boolean(endsAt);
  const now = useNow(enabled);
  const expiredRef = useRef(false);
  const [expiredOnce, setExpiredOnce] = useState(false);

  const left =
    endsAt && now
      ? Math.max(0, Math.floor((new Date(endsAt).getTime() - now) / 1000))
      : null;

  useEffect(() => {
    expiredRef.current = false;
    setExpiredOnce(false);
  }, [endsAt]);

  useEffect(() => {
    if (left == null || left > 0 || expiredRef.current) return;
    expiredRef.current = true;
    setExpiredOnce(true);
  }, [left]);

  useEffect(() => {
    if (expiredOnce) onExpire?.();
  }, [expiredOnce, onExpire]);

  if (left == null) return null;
  const h = Math.floor(left / 3600);
  const m = Math.floor((left % 3600) / 60);
  const s = left % 60;
  const urgent = left <= 5 * 60;
  return (
    <div
      className="rounded-md border border-border bg-elevated px-3 py-1.5 font-mono text-sm font-semibold"
      style={
        urgent
          ? {
              color: "var(--danger)",
              borderColor: "color-mix(in oklab, var(--danger) 40%, var(--border))",
            }
          : undefined
      }
    >
      {String(h).padStart(2, "0")}:{String(m).padStart(2, "0")}:{String(s).padStart(2, "0")}
    </div>
  );
}
