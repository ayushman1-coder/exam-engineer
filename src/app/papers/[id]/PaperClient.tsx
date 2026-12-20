"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PALETTE_LEGEND, PALETTE_COLORS } from "@/components/QuestionPalette";
import { saveAttemptState } from "@/lib/attempt-state";

function shiftLabel(shift: number | null | undefined) {
  if (shift == null) return "Shift not specified";
  if (shift === 1) return "Shift 1 (Morning)";
  if (shift === 2) return "Shift 2 (Afternoon)";
  return `Shift ${shift}`;
}

function formatDuration(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h && m) return `${h} hr ${m} min`;
  if (h) return `${h} hr`;
  return `${m} min`;
}

export default function PaperClient() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [paper, setPaper] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showTestBriefing, setShowTestBriefing] = useState(false);

  useEffect(() => {
    fetch(`/api/papers/${id}`, { credentials: "include" })
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || "Failed to load paper");
        setPaper(data);
      })
      .catch((e) => setError(String(e.message || e)));
  }, [id]);

  async function start(mode: "practice" | "test") {
    setBusy(true);
    setError(null);
    const p = paper?.paper;
    const title = p
      ? `JEE Main ${p.year}${p.exam_date ? ` · ${p.exam_date}` : ""}${
          p.shift != null ? ` · ${shiftLabel(p.shift)}` : ""
        }`
      : id;
    const durationSeconds =
      mode === "test"
        ? paper?.breakdown?.durationSeconds || 3 * 60 * 60
        : null;
    const res = await fetch("/api/attempts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        mode,
        sourceType: "paper",
        title,
        paperId: id,
        durationSeconds,
        order: "q_no",
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(data.error || "Could not start attempt");
      return;
    }
    if (data.state) saveAttemptState(data.attempt.id, data.state);
    setShowTestBriefing(false);
    router.push(`/attempt/${data.attempt.id}`);
  }

  if (error && !paper?.paper) {
    return <p className="text-danger">{error}</p>;
  }
  if (!paper?.paper) return <p className="text-muted">Loading paper…</p>;
  if (paper.error) return <p className="text-danger">{paper.error}</p>;
  const p = paper.paper;
  const b = paper.breakdown || {};
  const bySubject = b.bySubject || {};

  return (
    <div className="space-y-4">
      <Link href={`/years/${p.year}`} className="text-sm text-brand">
        ← {p.year}
      </Link>
      <div className="panel max-w-3xl space-y-4 rounded-xl p-6">
        <h1 className="font-[family-name:var(--font-source-serif)] text-3xl font-semibold">
          JEE Main {p.year}
        </h1>
        <p className="text-muted">
          {[p.session_label, p.exam_date, shiftLabel(p.shift)]
            .filter(Boolean)
            .join(" · ")}{" "}
          · {p.live_question_count ?? p.question_count} questions
        </p>

        {b.total ? (
          <div className="grid gap-2 text-sm sm:grid-cols-3">
            {(["physics", "chemistry", "mathematics"] as const).map((subject) => {
              const row = bySubject[subject];
              if (!row?.total) return null;
              return (
                <div key={subject} className="rounded-lg border border-border bg-elevated p-3">
                  <div className="font-semibold capitalize">{subject}</div>
                  <div className="mt-1 text-muted">
                    {row.total} Q · {row.mcq} MCQ · {row.numerical} Numerical
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}

        <div className="flex flex-wrap gap-3">
          <button
            className="btn btn-primary"
            disabled={busy}
            onClick={() => start("practice")}
            type="button"
          >
            Practice Mode
          </button>
          <button
            className="btn btn-secondary"
            disabled={busy}
            onClick={() => setShowTestBriefing(true)}
            type="button"
          >
            Test Mode (exam)
          </button>
        </div>
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        <p className="text-sm text-muted">
          Practice: pick an option, press Submit to see correct/wrong and the solution on that
          question, then Next for the following one. Mark for review is test-only. Test Mode opens
          instructions first, then a timed exam with answers hidden until you finish.
        </p>
      </div>

      {showTestBriefing ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="panel max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl p-6">
            <h2 className="font-[family-name:var(--font-source-serif)] text-2xl font-semibold">
              Test instructions
            </h2>
            <p className="mt-1 text-sm text-muted">
              Read carefully, then confirm to start the timed paper.
            </p>

            <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div className="rounded-lg border border-border p-3">
                <div className="font-semibold">Paper</div>
                <div className="mt-1 text-muted">
                  {p.year} · {p.exam_date || "—"} · {shiftLabel(p.shift)}
                </div>
              </div>
              <div className="rounded-lg border border-border p-3">
                <div className="font-semibold">Duration</div>
                <div className="mt-1 text-muted">
                  {formatDuration(b.durationSeconds || 3 * 60 * 60)} countdown
                </div>
              </div>
              <div className="rounded-lg border border-border p-3">
                <div className="font-semibold">Questions</div>
                <div className="mt-1 text-muted">
                  {b.total ?? p.live_question_count ?? p.question_count} total · {b.mcq ?? "—"} MCQ ·{" "}
                  {b.numerical ?? "—"} Numerical
                </div>
              </div>
              <div className="rounded-lg border border-border p-3">
                <div className="font-semibold">Marking scheme</div>
                <div className="mt-1 text-muted">
                  MCQ: +{b.marking?.mcq?.correct ?? 4} / {b.marking?.mcq?.incorrect ?? -1}
                  <br />
                  Numerical: +{b.marking?.numerical?.correct ?? 4} /{" "}
                  {b.marking?.numerical?.incorrect ?? 0}
                </div>
              </div>
            </div>

            <div className="mt-4">
              <div className="text-sm font-semibold">Sections</div>
              <ul className="mt-2 space-y-1 text-sm text-muted">
                {(["physics", "chemistry", "mathematics"] as const).map((subject) => {
                  const row = bySubject[subject];
                  if (!row?.total) return null;
                  return (
                    <li key={subject} className="capitalize">
                      {subject}: {row.total} questions ({row.mcq} MCQ, {row.numerical} numerical)
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="mt-4">
              <div className="text-sm font-semibold">Palette colours</div>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {PALETTE_LEGEND.map((row) => (
                  <div key={row.status} className="flex items-center gap-2 text-sm text-muted">
                    <span
                      className="inline-block h-4 w-4 rounded-sm border border-border"
                      style={{ background: PALETTE_COLORS[row.status] }}
                    />
                    {row.label}
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm">
              Once you start, the timer begins. Answers stay hidden until you submit the test.
            </div>

            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                className="btn btn-ghost"
                type="button"
                disabled={busy}
                onClick={() => setShowTestBriefing(false)}
              >
                Cancel
              </button>
              <button
                className="btn btn-primary"
                type="button"
                disabled={busy}
                onClick={() => start("test")}
              >
                {busy ? "Starting…" : "I understand — start test"}
              </button>
            </div>
            {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
