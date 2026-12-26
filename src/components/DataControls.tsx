"use client";

import { useState } from "react";
import { deleteDeviceData, downloadDeviceData } from "@/lib/device-data";
import { Dialog } from "./ui/Dialog";

export function DataControls() {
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

  return (
    <section className="max-w-[68ch]">
      <h2>Download or delete it</h2>
      <p className="mt-3">The download is a JSON file with everything this site has saved in this browser.</p>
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
