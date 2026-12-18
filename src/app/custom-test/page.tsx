"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { FilterPanel } from "@/components/FilterPanel";

export default function CustomTestPage() {
  const router = useRouter();
  const [filters, setFilters] = useState<{
    subjects: string[];
    chapters: Array<{ id: string; name: string; subject_id: string }>;
    years: number[];
    types: string[];
  } | null>(null);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [chapters, setChapters] = useState<string[]>([]);
  const [years, setYears] = useState<string[]>([]);
  const [types, setTypes] = useState<string[]>([]);
  const [count, setCount] = useState(30);
  const [duration, setDuration] = useState(60);
  const [mode, setMode] = useState<"practice" | "test">("test");
  const [name, setName] = useState("Custom test");
  const [available, setAvailable] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/meta/filters", { credentials: "include" })
      .then((r) => r.json())
      .then(setFilters)
      .catch(() => setError("Could not load filters"));
  }, []);

  const chapterOptions = useMemo(() => {
    if (!filters?.chapters) return [];
    if (!subjects.length) return filters.chapters;
    return filters.chapters.filter((c) => subjects.includes(c.subject_id));
  }, [filters, subjects]);

  useEffect(() => {
    const sp = new URLSearchParams();
    if (subjects.length) sp.set("subjects", subjects.join(","));
    if (chapters.length) sp.set("chapters", chapters.join(","));
    if (years.length) sp.set("years", years.join(","));
    if (types.length) sp.set("types", types.join(","));
    fetch(`/api/questions/count?${sp}`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setAvailable(d.count ?? 0))
      .catch(() => setAvailable(null));
  }, [subjects, chapters, years, types]);

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/attempts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          mode,
          sourceType: "custom",
          title: name,
          count,
          durationSeconds: mode === "test" ? duration * 60 : null,
          order: "random",
          filter: {
            subjectIds: subjects.length ? subjects : undefined,
            chapterIds: chapters.length ? chapters : undefined,
            years: years.length ? years.map(Number) : undefined,
            types: types.length ? types : undefined,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create test");
        return;
      }
      await fetch("/api/saved-tests", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name,
          filter: { subjects, chapters, years: years.map(Number), types },
          questionCount: count,
          durationSeconds: duration * 60,
          mode,
          orderMode: "random",
        }),
      }).catch(() => null);
      router.push(`/attempt/${data.attempt.id}`);
    } finally {
      setBusy(false);
    }
  }

  if (!filters && !error) return <p className="text-muted">Loading filters…</p>;
  if (!filters) return <p className="text-danger">{error}</p>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-[family-name:var(--font-source-serif)] text-3xl font-semibold">
          Custom Test
        </h1>
        <p className="mt-1 text-muted">
          Combine filters with AND across categories and OR within a category.
        </p>
      </div>
      <div className="panel space-y-4 rounded-xl p-5">
        <label className="block text-sm">
          Test name
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 w-full rounded-md border border-border bg-elevated px-3 py-2"
          />
        </label>

        <FilterPanel
          title="Subjects"
          options={(filters.subjects || []).map((s) => ({ value: s, label: s }))}
          selected={subjects}
          onChange={setSubjects}
        />

        <FilterPanel
          title="Chapters"
          dense
          options={chapterOptions.map((c) => ({ value: c.id, label: c.name }))}
          selected={chapters}
          onChange={setChapters}
        />

        <FilterPanel
          title="Years"
          options={(filters.years || []).map((y) => ({ value: String(y), label: String(y) }))}
          selected={years}
          onChange={setYears}
        />

        <FilterPanel
          title="Question types"
          options={(filters.types || []).map((t) => ({ value: t, label: t.replaceAll("_", " ") }))}
          selected={types}
          onChange={setTypes}
        />

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-sm">
            Questions
            <input
              type="number"
              min={1}
              max={300}
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              className="mt-1 w-full rounded-md border border-border bg-elevated px-3 py-2"
            />
          </label>
          <label className="text-sm">
            Duration (min)
            <input
              type="number"
              min={5}
              max={360}
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
              className="mt-1 w-full rounded-md border border-border bg-elevated px-3 py-2"
            />
          </label>
          <label className="text-sm">
            Mode
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as "practice" | "test")}
              className="mt-1 w-full rounded-md border border-border bg-elevated px-3 py-2"
            >
              <option value="test">Test Mode</option>
              <option value="practice">Practice Mode</option>
            </select>
          </label>
        </div>
        <p className="text-sm">
          Available matching questions: <strong>{available ?? "…"}</strong>
        </p>
        <button
          className="btn btn-primary"
          disabled={busy || available == null || available < count}
          onClick={create}
          type="button"
        >
          Create {mode === "test" ? "test" : "practice"}
        </button>
        {error ? <p className="text-sm text-danger">{error}</p> : null}
      </div>
    </div>
  );
}
