"use client";

import { createContext, useContext, useEffect, useState } from "react";

const GuestCtx = createContext<{ guestId: string | null; ready: boolean }>({
  guestId: null,
  ready: false,
});

/**
 * Only peeks at an existing guest cookie. New guests are created on intentional
 * write flows (start practice/test, bookmark, report) via POST /api/guest or
 * mutation routes — never on every page load.
 */
export function GuestProvider({ children }: { children: React.ReactNode }) {
  const [guestId, setGuestId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const peek = await fetch("/api/guest", { credentials: "include" });
        const peekData = (await peek.json().catch(() => ({}))) as {
          hasGuest?: boolean;
        };
        // Cookie is httpOnly — never expect the raw id in JSON.
        if (!cancelled) {
          setGuestId(peekData.hasGuest ? "guest" : null);
        }
      } catch {
        if (!cancelled) setGuestId(null);
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return <GuestCtx.Provider value={{ guestId, ready }}>{children}</GuestCtx.Provider>;
}

export function useGuest() {
  return useContext(GuestCtx);
}
