"use client";

import { useEffect, useState } from "react";
import { deviceAttempts, type DeviceAttempt } from "./attempt-state";
import { apiGet } from "./client-api";

/** JEE Main attempts, newest first: from the server when it keeps them, otherwise from this browser. */
export function useAttempts() {
  const [attempts, setAttempts] = useState<DeviceAttempt[] | null>(null);
  useEffect(() => {
    const local = deviceAttempts();
    apiGet<{ attempts?: DeviceAttempt[] }>("/api/attempts?limit=100")
      .then((d) => {
        const known = new Set(d.attempts?.map((a) => a.id));
        setAttempts([...(d.attempts || []), ...local.filter((a) => !known.has(a.id))]);
      })
      .catch(() => setAttempts(local));
  }, []);
  return attempts;
}
