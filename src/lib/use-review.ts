import { useCallback, useEffect, useState } from "react";

const open = () => new URLSearchParams(window.location.search).has("analysis");

/**
 * A finished set has two pages: the summary, and the analysis question by question. The analysis has its
 * own address, so the browser's Back button returns to the summary.
 */
export function useReview() {
  const [review, setReview] = useState(false);
  useEffect(() => {
    const read = () => setReview(open());
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, []);
  const go = useCallback((next: boolean) => {
    if (open() !== next) {
      const url = new URL(window.location.href);
      if (next) url.searchParams.set("analysis", "1");
      else url.searchParams.delete("analysis");
      window.history[next ? "pushState" : "replaceState"](null, "", url);
    }
    setReview(next);
    window.scrollTo({ top: 0 });
  }, []);
  return [review, go] as const;
}
