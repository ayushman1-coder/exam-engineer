import { useEffect, useState } from "react";
import { apiSend } from "./client-api";

export type QuestionStats = {
  /** How many answers are counted. */
  answers: number;
  /** Percent of the answers that were correct. */
  right: number;
  /** Percent of the visitors who opened the question and left it blank. */
  skipped: number;
  /** Average time of an answer. */
  seconds: number | null;
};

export type PublicStats = {
  /** False while the site has no place to count answers. */
  on: boolean;
  stats: Record<string, QuestionStats>;
};

/** What other visitors did on these questions. Null until it is known, or when it cannot be loaded. */
export function useQuestionStats(ids: string[] | null) {
  const [found, setFound] = useState<PublicStats | null>(null);
  const key = ids?.join("\n") || "";
  useEffect(() => {
    if (!key) return;
    let live = true;
    apiSend<PublicStats>("/api/stats", "POST", { ids: key.split("\n") })
      .then((res) => live && setFound(res))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [key]);
  return found?.on ? found.stats : null;
}
