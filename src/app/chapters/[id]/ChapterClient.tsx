"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { FilterPanel } from "@/components/FilterPanel";
import { saveAttemptState } from "@/lib/attempt-state";

function decodeChapterId(raw: string | string[] | undefined) {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) return "";
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function subjectLabel(subjectId: string | null | undefined) {
  if (!subjectId) return "";
  return subjectId.charAt(0).toUpperCase() + subjectId.slice(1);
}

function titleFromChapterId(chapterId: string) {
  const slug = chapterId.includes(":") ? chapterId.split(":").slice(1).join(":") : chapterId;
  return slug
    .split("-")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export default function ChapterClient() {
  const params = useParams<{ id: string }>();
  const id = useMemo(() => decodeChapterId(params.id), [params.id]);
  const router = useRouter();
  const [chapterName, setChapterName] = useState("");
  const [subjectId, setSubjectId] = useState<string>("");
  const [count, setCount] = useState<number | null>(null);
  const [years, setYears] = useState<string[]>([]);
  const [yearOptions, setYearOptions] = useState<string[]>([]);
  const [n, setN] = useState(20);
  const [onlyIncorrect, setOnlyIncorrect] = useState(false);
  const [onlyUnattempted, setOnlyUnattempted] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    fetch("/api/meta/filters", { credentials: "include" })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Failed to load filters");
        const validYears = (d.years || [])
          .map((y: number) => Number(y))
          .filter((y: number) => Number.isFinite(y))
          .sort((a: number, b: number) => b - a)
          .map((y: number) => String(y));
        setYearOptions(validYears);
        const ch = (d.chapters || []).find((c: any) => c.id === id);
        if (ch?.name) setChapterName(ch.name);
        if (ch?.subject_id) setSubjectId(ch.subject_id);
        else if (id.includes(":")) setSubjectId(id.split(":")[0] || "");
      })
      .catch((e) => setError(String(e.message || e)));
  }, [id]);

  useEffect(() => {
    if (!id) return;
    const sp = new URLSearchParams({ chapters: id });
    if (years.length) sp.set("years", years.join(","));
    if (onlyIncorrect) sp.set("incorrect", "1");
    if (onlyUnattempted) sp.set("unattempted", "1");
    if (bookmarked) sp.set("bookmarked", "1");
    fetch(`/api/questions/count?${sp}`, { credentials: "include" })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Count failed");
        setCount(Number(d.count ?? 0));
      })
      .catch((e) => {
        setCount(0);
        setError(String(e.message || e));
      });
  }, [id, years, onlyIncorrect, onlyUnattempted, bookmarked]);

  async function start(mode: "practice" | "test") {
    if (!id) return;
    const available = count ?? 0;
    if (available <= 0) {
      setError("No questions match these filters. Clear year/status filters and try again.");
      return;
    }
    const take = Math.min(Math.max(1, n), available, 100);
    setBusy(true);
    setError(null);
    const title = `${subjectLabel(subjectId) || subjectLabel(id.split(":")[0]) || "Chapter"} · ${
      chapterName || titleFromChapterId(id)
    }`;
    const body = {
      mode,
      sourceType: "chapter" as const,
      title,
      count: take,
      order: "random" as const,
      durationSeconds: mode === "test" ? Math.max(take * 2 * 60, 600) : null,
      filter: {
        chapterIds: [id],
        years: years.length ? years.map(Number) : undefined,
        onlyIncorrect: onlyIncorrect || undefined,
        onlyUnattempted: onlyUnattempted || undefined,
        bookmarked: bookmarked || undefined,
      },
    };

    const attemptOnce = async () => {
      const res = await fetch("/api/attempts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(90_000),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Could not create practice set (${res.status})`);
      if (!data?.attempt?.id) throw new Error("Practice set was created but no attempt id was returned.");
      if (data.state) saveAttemptState(data.attempt.id, data.state);
      return data.attempt.id as string;
    };

    try {
      let attemptId: string;
      try {
        attemptId = await attemptOnce();
      } catch (first) {
        // One retry for flaky gateway / cold DB.
        await new Promise((r) => setTimeout(r, 800));
        attemptId = await attemptOnce();
      }
      router.push(`/attempt/${attemptId}`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(
        /timeout|aborted/i.test(msg)
          ? "Starting practice timed out. Please try again — the server may be waking up."
          : msg,
      );
    } finally {
      setBusy(false);
    }
  }

  const resolvedSubject = subjectId || (id.includes(":") ? id.split(":")[0] : "");
  const resolvedName = chapterName || (id ? titleFromChapterId(id) : "");
  const heading =
    resolvedSubject && resolvedName
      ? `${subjectLabel(resolvedSubject)} · ${resolvedName}`
      : resolvedName || "Chapter practice";

  return (
    <div className="space-y-4">
      <Link href="/chapters" className="text-sm text-brand">
        ← All chapters
      </Link>
      <div className="panel max-w-3xl space-y-4 rounded-xl p-6">
        <div>
          {resolvedSubject ? (
            <p className="text-sm font-medium tracking-wide text-muted uppercase">
              {subjectLabel(resolvedSubject)}
            </p>
          ) : null}
          <h1 className="mt-1 font-[family-name:var(--font-source-serif)] text-3xl font-semibold">
            {resolvedName || "Loading chapter…"}
          </h1>
          <p className="mt-2 text-sm text-muted">{heading}</p>
        </div>
        <p className="text-muted">
          Matching questions: <strong className="text-fg">{count ?? "…"}</strong>
        </p>
        <label className="block text-sm">
          Number of questions
          <input
            type="number"
            min={1}
            max={100}
            value={n}
            onChange={(e) => setN(Number(e.target.value) || 1)}
            className="mt-1 w-full rounded-md border border-border bg-elevated px-3 py-2"
          />
        </label>
        <FilterPanel
          title="Years (optional)"
          options={yearOptions.map((y) => ({ value: y, label: y }))}
          selected={years}
          onChange={setYears}
          dense
        />
        <div className="flex flex-wrap gap-4 text-sm">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={onlyIncorrect}
              onChange={(e) => setOnlyIncorrect(e.target.checked)}
            />{" "}
            Only incorrect
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={onlyUnattempted}
              onChange={(e) => setOnlyUnattempted(e.target.checked)}
            />{" "}
            Only unattempted
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={bookmarked}
              onChange={(e) => setBookmarked(e.target.checked)}
            />{" "}
            Bookmarked
          </label>
        </div>
        <div className="flex gap-3">
          <button
            className="btn btn-primary"
            disabled={busy || count === 0}
            onClick={() => start("practice")}
            type="button"
          >
            {busy ? "Starting…" : "Practice"}
          </button>
          <button
            className="btn btn-secondary"
            disabled={busy || count === 0}
            onClick={() => start("test")}
            type="button"
          >
            Timed test
          </button>
        </div>
        {error ? <p className="text-sm text-danger">{error}</p> : null}
      </div>
    </div>
  );
}
