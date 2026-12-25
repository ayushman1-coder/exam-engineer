"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { count as plural, questionTypeLabel, subjectLabel } from "@/lib/labels";
import { startAttempt } from "@/lib/start-attempt";
import { FilterPanel } from "./FilterPanel";
import { SetSize } from "./SetSize";

type Props = {
  chapters: Array<{ id: string; name: string; subject: string }>;
  years: string[];
  types: string[];
};

export function CustomTestForm({ chapters, years: allYears, types: allTypes }: Props) {
  const router = useRouter();
  const [subjects, setSubjects] = useState<string[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [years, setYears] = useState<string[]>([]);
  const [types, setTypes] = useState<string[]>([]);
  const [size, setSize] = useState(30);
  const [minutes, setMinutes] = useState(60);
  const [mode, setMode] = useState<"test" | "practice">("test");
  const [available, setAvailable] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const sp = new URLSearchParams();
    if (subjects.length) sp.set("subjects", subjects.join(","));
    if (picked.length) sp.set("chapters", picked.join(","));
    if (years.length) sp.set("years", years.join(","));
    if (types.length) sp.set("types", types.join(","));
    const stop = new AbortController();
    fetch(`/api/questions/count?${sp}`, { credentials: "include", signal: stop.signal })
      .then((r) => r.json())
      .then((d) => setAvailable(d.count ?? 0))
      .catch(() => undefined);
    return () => stop.abort();
  }, [subjects, picked, years, types]);

  function chooseSubjects(next: string[]) {
    setSubjects(next);
    // Drop chapters of a subject that was switched off.
    setPicked((ids) => ids.filter((id) => next.includes(chapters.find((c) => c.id === id)?.subject || "")));
  }

  async function create() {
    setBusy(true);
    setError(null);
    const names = (subjects.length ? subjects : ["physics", "chemistry", "mathematics"]).map(subjectLabel);
    try {
      router.push(
        await startAttempt({
          mode,
          sourceType: "custom",
          title:
            picked.length === 1
              ? `Custom ${mode}, ${chapters.find((c) => c.id === picked[0])!.name}`
              : `Custom ${mode}, ${names.length === 3 ? "all subjects" : names.join(" and ")}`,
          count: size,
          durationSeconds: mode === "test" ? minutes * 60 : null,
          order: "random",
          filter: {
            subjectIds: subjects.length ? subjects : undefined,
            chapterIds: picked.length ? picked : undefined,
            years: years.length ? years.map(Number) : undefined,
            types: types.length ? types : undefined,
          },
        }),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "The test did not open. Please try again.");
      setBusy(false);
    }
  }

  const enough = available == null || available >= size;
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="panel space-y-7 rounded-xl p-5 sm:p-6">
        <FilterPanel
          title="Subjects"
          options={["physics", "chemistry", "mathematics"].map((s) => ({ value: s, label: subjectLabel(s) }))}
          selected={subjects}
          onChange={chooseSubjects}
        />
        {subjects.length ? (
          subjects.map((s) => (
            <details key={s} className="group" open={subjects.length === 1}>
              <summary className="min-h-11 content-center font-semibold">
                {subjectLabel(s)} chapters{" "}
                <span className="font-normal text-muted">
                  ({picked.filter((id) => id.startsWith(`${s}:`)).length || "all"})
                </span>
              </summary>
              <FilterPanel
                className="mt-2"
                options={chapters.filter((c) => c.subject === s).map((c) => ({ value: c.id, label: c.name }))}
                selected={picked}
                onChange={setPicked}
              />
            </details>
          ))
        ) : (
          <p className="text-muted">Choose a subject to pick its chapters.</p>
        )}
        <FilterPanel
          title="Question types"
          options={allTypes.map((t) => ({ value: t, label: questionTypeLabel(t) }))}
          selected={types}
          onChange={setTypes}
        />
        <FilterPanel title="Years" options={allYears.map((y) => ({ value: y, label: y }))} selected={years} onChange={setYears} />
      </div>

      <div className="panel space-y-6 rounded-xl p-5 sm:p-6 lg:sticky lg:top-22">
        <fieldset>
          <legend className="mb-2 font-semibold">Mode</legend>
          <div className="flex gap-2">
            {(["test", "practice"] as const).map((m) => (
              <button key={m} type="button" className="chip" aria-pressed={mode === m} onClick={() => setMode(m)}>
                {m === "test" ? "Timed test" : "Practice"}
              </button>
            ))}
          </div>
        </fieldset>
        <SetSize value={size} onChange={setSize} max={300} />
        {mode === "test" ? (
          <label className="block font-semibold">
            Time in minutes
            <input
              type="number"
              inputMode="numeric"
              min={5}
              max={360}
              value={minutes || ""}
              onChange={(e) => setMinutes(Math.min(360, Math.max(0, Math.floor(Number(e.target.value)) || 0)))}
              className="field mt-2 w-28 font-normal"
            />
          </label>
        ) : null}
        <div>
          <button
            type="button"
            className="btn btn-primary w-full"
            disabled={busy || !size || !available || !enough || (mode === "test" && minutes < 5)}
            onClick={create}
          >
            {mode === "test" ? "Start test" : "Start practice"}
          </button>
          <p className={`mt-2 text-sm ${enough ? "text-muted" : "text-danger"}`} aria-live="polite">
            {available == null
              ? "Counting questions"
              : enough
                ? `Picked at random from ${plural(available, "question")}`
                : `Only ${plural(available, "question")} match. Ask for fewer, or choose more chapters or years.`}
          </p>
        </div>
        {error ? (
          <p role="alert" className="text-danger">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}
