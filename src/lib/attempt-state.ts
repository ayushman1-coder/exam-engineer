const PREFIX = "exam-engineer-attempt:";

export function saveAttemptState(attemptId: string, state: unknown) {
  if (!attemptId || state == null || typeof sessionStorage === "undefined") return;
  try {
    sessionStorage.setItem(PREFIX + attemptId, JSON.stringify(state));
  } catch {
    /* quota or private mode */
  }
}

export function loadAttemptState(attemptId: string): unknown | null {
  if (!attemptId || typeof sessionStorage === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(PREFIX + attemptId);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function rememberAttemptResponse(attemptId: string, payload: { state?: unknown } | null) {
  if (payload?.state) saveAttemptState(attemptId, payload.state);
}
