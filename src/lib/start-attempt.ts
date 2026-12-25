import { saveAttemptState } from "./attempt-state";
import { apiSend } from "./client-api";

type Input = {
  mode: "practice" | "test";
  sourceType: "paper" | "chapter" | "custom" | "revision" | "bookmark";
  title: string;
  paperId?: string;
  questionIds?: string[];
  count?: number;
  durationSeconds?: number | null;
  order?: "original" | "random" | "q_no";
  filter?: Record<string, unknown>;
};

/** Create a JEE Main attempt, keep it in this browser, and return where it opens. */
export async function startAttempt(input: Input): Promise<string> {
  const data = await apiSend<{ attempt?: { id?: string }; state?: unknown }>("/api/attempts", "POST", input);
  const id = data.attempt?.id;
  if (!id) throw new Error("The questions did not open. Please try again.");
  if (data.state) saveAttemptState(id, data.state);
  return `/attempt/${id}`;
}
