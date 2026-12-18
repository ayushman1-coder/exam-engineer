"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const SETS = [
  {
    key: "incorrect" as const,
    label: "Incorrect notebook",
    body: "Retry questions you previously got wrong.",
    filter: { onlyIncorrectForGuest: true },
  },
  {
    key: "bookmark" as const,
    label: "Bookmarked",
    body: "Practise from your bookmark list.",
    filter: { bookmarkedGuestId: true },
  },
  {
    key: "unattempted" as const,
    label: "Unattempted",
    body: "Fill gaps on questions you have not tried.",
    filter: { onlyUnattemptedForGuest: true },
  },
  {
    key: "weak" as const,
    label: "Weak chapters",
    body: "Open chapter analytics, then practise the weakest ones.",
    href: "/analytics",
  },
];

export default function RevisionPage() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start(filter: Record<string, unknown>, title: string) {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/attempts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        mode: "practice",
        sourceType: "revision",
        title,
        count: 20,
        order: "random",
        filter,
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(data.error || "Could not start revision set");
      return;
    }
    router.push(`/attempt/${data.attempt.id}`);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-[family-name:var(--font-source-serif)] text-3xl font-semibold">
          Revision Centre
        </h1>
        <p className="mt-1 text-muted">
          Retry incorrect, bookmarked or unattempted questions from your guest history.
        </p>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {SETS.map((item) => (
          <button
            key={item.key}
            className="panel rounded-xl p-5 text-left transition hover:-translate-y-0.5"
            disabled={busy}
            type="button"
            onClick={() => {
              if ("href" in item && item.href) {
                router.push(item.href);
                return;
              }
              start(item.filter!, `Revision · ${item.label}`);
            }}
          >
            <div className="font-semibold">{item.label}</div>
            <div className="mt-2 text-sm text-muted">{item.body}</div>
          </button>
        ))}
      </div>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </div>
  );
}
