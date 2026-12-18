"use client";

import { useState } from "react";

const CATEGORIES = [
  "Wrong answer key",
  "Typo / OCR error",
  "Missing figure",
  "Incorrect solution",
  "Other",
];

export function ReportDialog({
  open,
  questionId,
  onClose,
  onSubmitted,
}: {
  open: boolean;
  questionId: string;
  onClose: () => void;
  onSubmitted?: () => void;
}) {
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          questionId,
          category,
          details: details.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not submit report");
      onSubmitted?.();
      onClose();
      setDetails("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not submit report");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="panel w-full max-w-md rounded-xl p-5 shadow-lg" role="dialog" aria-modal="true">
        <h2 className="font-[family-name:var(--font-source-serif)] text-xl font-semibold">
          Report question
        </h2>
        <p className="mt-1 text-xs text-muted">ID: {questionId}</p>
        <label className="mt-4 block text-sm">
          Category
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="mt-1 w-full rounded-md border border-border bg-elevated px-3 py-2"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label className="mt-3 block text-sm">
          Details (optional)
          <textarea
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            rows={4}
            className="mt-1 w-full rounded-md border border-border bg-elevated px-3 py-2"
            placeholder="Describe what looks wrong…"
          />
        </label>
        {error ? <p className="mt-2 text-sm text-danger">{error}</p> : null}
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="btn btn-danger" onClick={submit} disabled={busy}>
            {busy ? "Sending…" : "Submit report"}
          </button>
        </div>
      </div>
    </div>
  );
}
