"use client";

import { nanoid } from "nanoid";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiSend } from "@/lib/client-api";
import { customSetHref, saveCustomSet, type CustomSet } from "@/lib/custom-sets";
import {
  CUSTOM_SUBJECTS,
  CUSTOM_TYPE_LABEL,
  EXAM_LABEL,
  EXAMS,
  MAX_CUSTOM,
  MINUTES_EACH,
  perExam,
  type CustomType,
  type ExamCounts,
  type ExamKey,
} from "@/lib/custom-types";
import { enterFullscreenIfWanted, leaveFullscreen } from "@/lib/fullscreen";
import { count as plural, subjectLabel } from "@/lib/labels";
import { startAttempt } from "@/lib/start-attempt";
import { FilterPanel } from "./FilterPanel";
import { FullscreenChoice } from "./FullscreenChoice";
import { SetSize } from "./SetSize";

export type CustomChapter = {
  id: string;
  name: string;
  subject: string;
  exams: ExamKey[];
  /** The chapter's id in the JEE Main catalog. */
  mainId?: string;
};

const SUBJECTS: Record<ExamKey, string[]> = {
  main: ["physics", "chemistry", "mathematics"],
  advanced: ["physics", "chemistry", "mathematics"],
  neet: ["physics", "chemistry", "botany", "zoology"],
  bitsat: ["physics", "chemistry", "english", "logical_reasoning", "mathematics"],
  nda: ["mathematics", "english", "physics", "chemistry", "general_science", "history_and_polity", "geography", "current_affairs"],
  cgl: ["reasoning", "quantitative_aptitude", "english", "general_awareness", "computer", "finance"],
  chsl: ["reasoning", "quantitative_aptitude", "english", "general_awareness", "computer"],
};
const TYPES: Record<ExamKey, CustomType[]> = {
  main: ["one", "number"],
  advanced: ["one", "many", "number", "matrix"],
  neet: ["one"],
  bitsat: ["one"],
  nda: ["one"],
  cgl: ["one"],
  chsl: ["one"],
};
/** Exams whose questions are not sorted by chapter. */
const NO_CHAPTERS: ExamKey[] = ["cgl", "chsl"];
/** Names of the question types in the JEE Main catalog. */
const MAIN_TYPES: Partial<Record<CustomType, string[]>> = {
  one: ["mcq_single", "assert_reason"],
  number: ["numerical"],
};

/** Share the questions evenly between the exams, as far as each one has enough. */
function split(total: number, exams: ExamKey[], available: ExamCounts | null): ExamCounts {
  const out = perExam(() => 0);
  let left = total;
  let open = exams.filter((e) => !available || available[e] > 0);
  while (left > 0 && open.length) {
    const each = Math.max(1, Math.floor(left / open.length));
    for (const e of open) {
      const add = Math.min(each, left, available ? available[e] - out[e] : each);
      out[e] += add;
      left -= add;
    }
    open = open.filter((e) => !available || out[e] < available[e]);
  }
  return out;
}

export function CustomTestForm({ chapters, years: allYears }: { chapters: CustomChapter[]; years: string[] }) {
  const router = useRouter();
  const [exams, setExams] = useState<ExamKey[]>(["main"]);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [years, setYears] = useState<string[]>([]);
  const [types, setTypes] = useState<string[]>([]);
  const [size, setSize] = useState(30);
  // Set when the visitor changes the share of an exam by hand.
  const [own, setOwn] = useState<Partial<ExamCounts> | null>(null);
  const [ownMinutes, setOwnMinutes] = useState<number | null>(null);
  const [mode, setMode] = useState<"test" | "practice">("test");
  const [available, setAvailable] = useState<ExamCounts | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const allSubjects = CUSTOM_SUBJECTS.filter((s) => exams.some((e) => SUBJECTS[e].includes(s)));
  const allTypes = (Object.keys(CUSTOM_TYPE_LABEL) as CustomType[]).filter((t) => exams.some((e) => TYPES[e].includes(t)));
  const sorted = subjects.filter((s) => chapters.some((c) => c.subject === s && exams.some((e) => c.exams.includes(e))));
  const inExams = (c: CustomChapter) => exams.some((e) => c.exams.includes(e));

  useEffect(() => {
    const stop = new AbortController();
    fetch("/api/custom/count", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ subjects, chapters: picked, years: years.map(Number), types }),
      signal: stop.signal,
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error())))
      .then((d) => setAvailable(d.available))
      .catch(() => undefined);
    return () => stop.abort();
  }, [subjects, picked, years, types]);

  const counts = own ? { ...perExam(() => 0), ...own } : split(size, exams, available);
  const total = exams.reduce((n, e) => n + counts[e], 0);
  const speed = Math.max(5, Math.round(exams.reduce((n, e) => n + counts[e] * MINUTES_EACH[e], 0) / 5) * 5);
  const minutes = ownMinutes ?? Math.min(360, speed);
  const short = available ? exams.filter((e) => counts[e] > available[e]) : [];
  const matching = available ? exams.reduce((n, e) => n + available[e], 0) : null;
  const wanted = own ? total : size;

  function chooseExams(next: string[]) {
    if (!next.length) return;
    const list = EXAMS.filter((e) => next.includes(e));
    setExams(list);
    setOwn(null);
    // Drop choices that the new exams do not have.
    setSubjects((all) => all.filter((s) => list.some((e) => SUBJECTS[e].includes(s))));
    setTypes((all) => all.filter((t) => list.some((e) => TYPES[e].includes(t as CustomType))));
    setPicked((ids) => ids.filter((id) => chapters.some((c) => c.id === id && list.some((e) => c.exams.includes(e)))));
  }

  function chooseSubjects(next: string[]) {
    setSubjects(next);
    setPicked((ids) => ids.filter((id) => next.includes(chapters.find((c) => c.id === id)?.subject || "")));
  }

  async function create() {
    enterFullscreenIfWanted();
    setBusy(true);
    setError(null);
    const what =
      picked.length === 1
        ? chapters.find((c) => c.id === picked[0])!.name
        : subjects.length && subjects.length < allSubjects.length
          ? subjects.map(subjectLabel).join(" and ")
          : "all subjects";
    const used = exams.filter((e) => counts[e] > 0);
    const title = `${used.map((e) => EXAM_LABEL[e]).join(" + ")}, ${what}`;
    try {
      // JEE Main alone keeps its own route, so wrong answers and bookmarks reach the Revision page.
      if (used.length === 1 && used[0] === "main") {
        const mainChapters = picked.flatMap((id) => chapters.find((c) => c.id === id)?.mainId || []);
        const mainTypes = types.flatMap((t) => MAIN_TYPES[t as CustomType] || []);
        router.push(
          await startAttempt({
            mode,
            sourceType: "custom",
            title,
            count: total,
            durationSeconds: mode === "test" ? minutes * 60 : null,
            order: "random",
            filter: {
              subjectIds: subjects.length ? subjects : undefined,
              chapterIds: mainChapters.length ? mainChapters : undefined,
              years: years.length ? years.map(Number) : undefined,
              types: mainTypes.length ? mainTypes : undefined,
            },
          }),
        );
        return;
      }
      const share = perExam(() => 0);
      for (const e of used) share[e] = counts[e];
      const { ids } = await apiSend<{ ids: string[] }>("/api/custom", "POST", {
        filters: { subjects, chapters: picked, years: years.map(Number), types },
        counts: share,
      });
      const set: CustomSet = {
        id: `custom-${nanoid(12)}`,
        title,
        mode,
        exams: used,
        ids,
        seconds: minutes * 60,
        createdAt: new Date().toISOString(),
      };
      if (!saveCustomSet(set)) throw new Error("Your browser is blocking storage for this site, so the test cannot open.");
      router.push(customSetHref(set));
    } catch (e) {
      leaveFullscreen();
      setError(e instanceof Error ? e.message : "The test did not open. Please try again.");
      setBusy(false);
    }
  }

  const ready = !busy && available != null && total > 0 && total === wanted && !short.length && (mode === "practice" || minutes >= 5);
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="panel space-y-7 rounded-xl p-5 sm:p-6">
        <div>
          <FilterPanel title="Exams" options={EXAMS.map((e) => ({ value: e, label: EXAM_LABEL[e] }))} selected={exams} onChange={chooseExams} />
          <p className="mt-2 text-sm text-muted">Choose one, or mix several.</p>
          {exams.includes("bitsat") || exams.includes("nda") ? (
            <p className="mt-1 text-sm text-muted">
              BITSAT questions and some NDA questions are original practice questions. They have no year, so choosing a year leaves them out.
            </p>
          ) : null}
          {exams.some((e) => NO_CHAPTERS.includes(e)) ? (
            <p className="mt-1 text-sm text-muted">
              SSC questions are not sorted by chapter, so choosing a chapter leaves them out. Most can be read in Hindi too, with the
              switch above the question.
            </p>
          ) : null}
        </div>
        <FilterPanel
          title="Subjects"
          options={allSubjects.map((s) => ({ value: s, label: subjectLabel(s) }))}
          selected={subjects}
          onChange={chooseSubjects}
        />
        {subjects.length ? (
          sorted.map((s) => (
            <details key={s}>
              <summary className="min-h-11 content-center font-semibold">
                {subjectLabel(s)} chapters{" "}
                <span className="font-normal text-muted">
                  ({picked.filter((id) => chapters.find((c) => c.id === id)?.subject === s).length || "all"})
                </span>
              </summary>
              <FilterPanel
                className="mt-2"
                options={chapters
                  .filter((c) => c.subject === s && inExams(c))
                  .map((c) => ({
                    value: c.id,
                    label: exams.every((e) => c.exams.includes(e))
                      ? c.name
                      : `${c.name} (${c.exams.filter((e) => exams.includes(e)).map((e) => EXAM_LABEL[e]).join(", ")} only)`,
                  }))}
                selected={picked}
                onChange={setPicked}
              />
            </details>
          ))
        ) : (
          exams.every((e) => NO_CHAPTERS.includes(e)) ? null : <p className="text-muted">Choose a subject to pick its chapters.</p>
        )}
        {allTypes.length > 1 ? (
          <FilterPanel
            title="Question types"
            options={allTypes.map((t) => ({ value: t, label: CUSTOM_TYPE_LABEL[t] }))}
            selected={types}
            onChange={setTypes}
          />
        ) : null}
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
        <SetSize
          value={own ? total : size}
          onChange={(n) => {
            setSize(n);
            setOwn(null);
          }}
          max={MAX_CUSTOM}
        />
        {exams.length > 1 ? (
          <fieldset>
            <legend className="mb-2 font-semibold">From each exam</legend>
            <div className="space-y-2">
              {exams.map((e) => (
                <label key={e} className="flex items-center justify-between gap-3">
                  <span>
                    {EXAM_LABEL[e]}
                    {available ? <span className="block text-sm text-muted">{available[e].toLocaleString("en-IN")} match</span> : null}
                  </span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={MAX_CUSTOM}
                    value={counts[e]}
                    onChange={(ev) => {
                      const others = total - counts[e];
                      const n = Math.min(MAX_CUSTOM - others, Math.max(0, Math.floor(Number(ev.target.value)) || 0));
                      setOwn(Object.fromEntries(exams.map((x) => [x, x === e ? n : counts[x]])));
                    }}
                    className="field w-24"
                  />
                </label>
              ))}
            </div>
          </fieldset>
        ) : null}
        {mode === "test" ? (
          <div>
            <label className="block font-semibold">
              Time in minutes
              <input
                type="number"
                inputMode="numeric"
                min={5}
                max={360}
                value={minutes || ""}
                onChange={(e) => setOwnMinutes(Math.min(360, Math.max(0, Math.floor(Number(e.target.value)) || 0)))}
                className="field mt-2 w-28 font-normal"
              />
            </label>
            {ownMinutes == null ? (
              <p className="mt-2 text-sm text-muted">About the speed of the real exam.</p>
            ) : (
              <button type="button" className="link mt-2 min-h-11 text-sm" onClick={() => setOwnMinutes(null)}>
                Use exam speed ({Math.min(360, speed)} minutes)
              </button>
            )}
          </div>
        ) : null}
        <div>
          <FullscreenChoice />
          <button type="button" className="btn btn-primary mt-2 w-full" disabled={!ready} onClick={create}>
            {mode === "test" ? "Start test" : "Start practice"}
          </button>
          <p className={`mt-2 text-sm ${available && (short.length || total < wanted) ? "text-danger" : "text-muted"}`} aria-live="polite">
            {matching == null
              ? "Counting questions"
              : short.length
                ? `${short.map((e) => `${EXAM_LABEL[e]} has only ${available![e]}`).join(", ")}. Ask for fewer, or widen your choices.`
                : total < wanted
                  ? `Only ${plural(matching, "question")} match. Ask for fewer, or widen your choices.`
                  : `${plural(total, "question")}, picked at random from ${matching.toLocaleString("en-IN")}`}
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
