"use client";

import { useRef, useState } from "react";
import { deleteDeviceData, downloadDeviceData, restoreDeviceData } from "@/lib/device-data";
import { Dialog } from "./ui/Dialog";

type Counts = Awaited<ReturnType<typeof restoreDeviceData>>;

function restoredText({ sets, scores, customTests, bookmarks, days, unreadable }: Counts) {
  const count = (n: number, one: string, many: string) => (n ? [`${n} ${n === 1 ? one : many}`] : []);
  const parts = [
    ...count(sets, "set of questions", "sets of questions"),
    ...count(scores, "test score", "test scores"),
    ...count(customTests, "custom test", "custom tests"),
    ...count(bookmarks, "bookmark", "bookmarks"),
    ...count(days, "practice day", "practice days"),
  ];
  const last = parts.pop();
  const done = last
    ? `Your progress is restored: ${parts.length ? `${parts.join(", ")} and ${last}` : last}.`
    : unreadable
      ? "Nothing was restored."
      : "Everything in this file is already in this browser.";
  if (!unreadable) return done;
  return `${done} ${unreadable === 1 ? "1 entry in the file is damaged and was" : `${unreadable} entries in the file are damaged and were`} left out.`;
}

export function DataControls() {
  const picker = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function remove() {
    setBusy(true);
    setError("");
    try {
      await deleteDeviceData();
      setOpen(false);
      setMessage("Your progress was deleted from this browser.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Nothing was deleted. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function restore(file: File) {
    setBusy(true);
    setMessage("Restoring your progress…");
    try {
      setMessage(restoredText(await restoreDeviceData(file)));
    } catch (e) {
      setMessage(e instanceof DOMException ? "This browser blocks saved data, so nothing was restored." : e instanceof Error ? e.message : "Nothing was restored. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="max-w-[68ch]">
      <h2>Move it to another phone or laptop</h2>
      <ol className="mt-3 list-decimal space-y-1 pl-6">
        <li>On your old device, choose “Download my progress”. You get a file named exam-engineer-progress.json.</li>
        <li>Send the file to your new device, for example by email or USB cable.</li>
        <li>On the new device, open this page, choose “Restore my progress” and select the file.</li>
      </ol>
      <p className="mt-3">
        Restoring adds to the progress that is already there. The file is read in your browser and is not uploaded. Your
        colour theme and other settings stay as they are.
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            try {
              downloadDeviceData();
              setMessage("");
            } catch {
              setMessage("This browser blocks saved data, so there is nothing to download.");
            }
          }}
        >
          Download my progress
        </button>
        <button type="button" className="btn btn-primary" onClick={() => picker.current?.click()} disabled={busy}>
          Restore my progress
        </button>
        <input
          ref={picker}
          type="file"
          accept=".json,application/json"
          className="hidden"
          aria-label="Progress file"
          onChange={(e) => {
            const file = e.target.files?.[0];
            // Cleared, so that the same file can be chosen again.
            e.target.value = "";
            if (file) void restore(file);
          }}
        />
        <button type="button" className="btn btn-ghost" onClick={() => setOpen(true)}>
          Delete my progress
        </button>
      </div>
      <p role="status" className="mt-4 font-semibold">
        {message}
      </p>
      <Dialog open={open} onClose={() => setOpen(false)} title="Delete your progress?">
        <p className="mt-3">
          Your answers, scores, bookmarks and custom tests will be removed from this browser. This cannot be undone.
        </p>
        {error ? <p className="mt-3 text-danger">{error}</p> : null}
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)} disabled={busy}>
            Keep it
          </button>
          <button type="button" className="btn btn-primary" onClick={remove} disabled={busy}>
            {busy ? "Deleting…" : "Delete my progress"}
          </button>
        </div>
      </Dialog>
    </section>
  );
}
