"use client";

import { useState } from "react";
import { CONTACT_EMAIL } from "@/lib/contact";
import { Dialog } from "./ui/Dialog";

const CATEGORIES = [
  "Wrong answer",
  "Typing mistake",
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
      if (!res.ok) throw new Error("The report could not be sent from this page.");
      onSubmitted?.();
      onClose();
      setDetails("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "The report was not sent");
    } finally {
      setBusy(false);
    }
  }

  // The same report as an email, for when the site cannot store it.
  const mailLink = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`Report: ${category} (question ${questionId})`)}&body=${encodeURIComponent(
    `Question: ${questionId}\nProblem: ${category}\n\n${details.trim()}`,
  )}`;

  return (
    <Dialog open={open} onClose={onClose} title="Report this question">
        <label className="mt-4 block font-semibold">
          What is wrong?
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="field mt-1"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label className="mt-4 block font-semibold">
          Details (optional)
          <textarea
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            rows={4}
            className="field mt-1"
            placeholder="Describe what looks wrong…"
          />
        </label>
        {error ? (
          <p className="mt-2 text-sm text-danger" role="alert">
            {error}{" "}
            <a className="font-semibold underline" href={mailLink}>
              Send it by email instead
            </a>
          </p>
        ) : null}
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={submit} disabled={busy}>
            {busy ? "Sending…" : "Send report"}
          </button>
        </div>
    </Dialog>
  );
}
