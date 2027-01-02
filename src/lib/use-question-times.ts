import { useCallback, useEffect, useRef, useState } from "react";
import { loadTimes, saveTimes, type Times } from "./question-times";

/**
 * Measures how long the question on the screen is open. It stops while the page is hidden, when `running`
 * is false, and at the end of the test.
 */
export function useQuestionTimes(set: string, questionId: string | undefined, running: boolean, endsAt?: string | null) {
  const [times, setTimes] = useState<Times>({});
  const all = useRef<Times>({});
  const stop = useRef<(() => void) | null>(null);

  const replace = useCallback((next: Times) => {
    all.current = next;
    setTimes(next);
  }, []);

  useEffect(() => {
    replace(loadTimes(set));
  }, [set, replace]);

  useEffect(() => {
    if (!running || !questionId) return;
    const end = endsAt ? Date.parse(endsAt) : Infinity;
    let since: number | null = null;
    const start = () => {
      if (since == null && !document.hidden) since = Date.now();
    };
    const pause = () => {
      if (since == null) return;
      const seconds = (Math.min(Date.now(), end) - since) / 1000;
      since = null;
      if (seconds <= 0) return;
      const next = { ...all.current, [questionId]: Math.round(((all.current[questionId] || 0) + seconds) * 10) / 10 };
      saveTimes(set, next);
      replace(next);
    };
    const onVisibility = () => (document.hidden ? pause() : start());
    start();
    stop.current = () => {
      pause();
      start();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", pause);
    window.addEventListener("pageshow", start);
    return () => {
      pause();
      stop.current = null;
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", pause);
      window.removeEventListener("pageshow", start);
    };
  }, [set, questionId, running, endsAt, replace]);

  /** The times up to this moment, with the question that is open now. */
  const read = useCallback(() => {
    stop.current?.();
    return all.current;
  }, []);
  const clear = useCallback(() => {
    stop.current?.();
    saveTimes(set, null);
    replace({});
  }, [set, replace]);

  return { times, read, clear };
}
