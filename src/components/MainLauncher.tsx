"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { deviceAttempts, type DeviceAttempt } from "@/lib/attempt-state";
import { enterFullscreenIfWanted, leaveFullscreen } from "@/lib/fullscreen";
import { startAttempt } from "@/lib/start-attempt";
import { ModeChoice } from "./PaperPage";
import { Dialog } from "./ui/Dialog";

/** Practice and test buttons of a JEE Main paper. */
export function MainLauncher({ paperId, title, seconds, rules }: { paperId: string; title: string; seconds: number; rules: string[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unfinished, setUnfinished] = useState<DeviceAttempt[]>([]);
  useEffect(
    () => setUnfinished(deviceAttempts().filter((a) => a.paper_id === paperId && a.status === "in_progress")),
    [paperId],
  );
  const saved = (mode: string) => unfinished.find((a) => a.mode === mode);

  async function start(mode: "practice" | "test") {
    enterFullscreenIfWanted();
    setBusy(true);
    setError(null);
    try {
      router.push(
        await startAttempt({
          mode,
          sourceType: "paper",
          title,
          paperId,
          durationSeconds: mode === "test" ? seconds : null,
          order: "q_no",
        }),
      );
    } catch (e) {
      leaveFullscreen();
      setError(e instanceof Error ? e.message : "The paper did not open. Please try again.");
      setBusy(false);
      setOpen(false);
    }
  }

  const button = (mode: "practice" | "test", label: string, onStart: () => void) => {
    const last = saved(mode);
    return (
      <div className="flex flex-wrap gap-2">
        {last ? (
          <button type="button" className="btn btn-primary" onClick={() => {
              enterFullscreenIfWanted();
              router.push(`/attempt/${last.id}`);
            }}>
            Continue {mode}
          </button>
        ) : null}
        <button type="button" className={`btn ${last ? "btn-secondary" : "btn-primary"}`} disabled={busy} onClick={onStart}>
          {last ? "Start again" : label}
        </button>
      </div>
    );
  };

  return (
    <div className="space-y-3">
      <ModeChoice
        practice={button("practice", "Start practice", () => start("practice"))}
        test={button("test", "Start test", () => setOpen(true))}
      />
      {error ? (
        <p role="alert" className="text-danger">
          {error}
        </p>
      ) : null}
      <Dialog open={open} onClose={() => setOpen(false)} title="Before you start">
        <ul className="mt-4 list-disc space-y-2 pl-5">
          {rules.map((r) => (
            <li key={r}>{r}</li>
          ))}
          <li>The timer starts at once and keeps running if you close the page.</li>
          <li>Press Save and next to keep an answer. Mark a question for review to come back to it.</li>
        </ul>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => start("test")}>
            Start test
          </button>
        </div>
      </Dialog>
    </div>
  );
}
