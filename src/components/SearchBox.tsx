"use client";

import clsx from "clsx";
import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useMemo, useRef, useState } from "react";
import { EXAM_PLACES } from "@/lib/exams";
import { subjectLabel } from "@/lib/labels";
import type { SearchExam } from "@/lib/search-types";
import { suggest, type SuggestData } from "@/lib/suggest";

/** The list is the same for everyone, so one visit loads it once. */
let loading: Promise<SuggestData> | null = null;
function loadList() {
  loading ??= fetch("/search/suggestions").then((res) => {
    if (!res.ok) throw new Error("No suggestions");
    return res.json() as Promise<SuggestData>;
  });
  loading.catch(() => (loading = null));
  return loading;
}

const EXAM = Object.fromEntries(EXAM_PLACES.map((e) => [e.key, e.label]));
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The letters that were typed stand out less than the ones that are offered. */
function Typed({ text, typed }: { text: string; typed: string }) {
  const at = text.toLowerCase().indexOf(typed.trim().toLowerCase());
  if (at < 0) return text;
  const end = at + typed.trim().length;
  return (
    <>
      <strong className="font-bold">{text.slice(0, at)}</strong>
      <span className="font-normal">{text.slice(at, end)}</span>
      <strong className="font-bold">{text.slice(end)}</strong>
    </>
  );
}

/**
 * The search box. While a visitor types it offers chapters, words and papers. A chapter or a paper opens at once;
 * a word, or Enter, searches the questions. Enter on the name of a chapter or a paper opens it.
 */
export function SearchBox({
  value,
  onChange,
  exam = null,
  onSearch,
}: {
  value: string;
  onChange: (text: string) => void;
  exam?: SearchExam | null;
  onSearch: (text: string) => void;
}) {
  const router = useRouter();
  const id = useId();
  const [data, setData] = useState<SuggestData | null>(null);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  const box = useRef<HTMLFormElement>(null);

  const found = useMemo(() => (data ? suggest(data, value, exam) : null), [data, value, exam]);
  const total = found ? found.words.length + found.chapters.length + found.papers.length : 0;
  const shown = open && total > 0 && found;

  // Every choice in the order it is drawn, for the arrow keys.
  const choices: Array<{ href: string } | { word: string }> = shown
    ? [
        ...found.chapters.flatMap((c) => c.places.map((p) => ({ href: p.href }))),
        ...found.words.map((word) => ({ word })),
        ...found.papers.map((p) => ({ href: p.href })),
        { word: value.trim() },
      ]
    : [];

  const load = () => void loadList().then(setData, () => undefined);
  function search(text: string) {
    setOpen(false);
    setAt(-1);
    onChange(text);
    onSearch(text);
  }
  function choose(choice: (typeof choices)[number]) {
    if ("word" in choice) return search(choice.word);
    setOpen(false);
    router.push(choice.href);
  }
  function submit() {
    if (at >= 0 && choices[at]) return choose(choices[at]);
    if (found?.enter) return choose({ href: found.enter });
    search(value);
  }
  function move(step: number) {
    if (!choices.length) return setOpen(true);
    const next = at + step < -1 ? choices.length - 1 : at + step >= choices.length ? -1 : at + step;
    setAt(next);
    document.getElementById(`${id}-${next}`)?.scrollIntoView({ block: "nearest" });
  }

  const placeOf = (href: string) => choices.findIndex((c) => "href" in c && c.href === href);
  const firstWord = choices.findIndex((c) => "word" in c);
  /** The same for every choice: it keeps the cursor in the box, and knows its place for the arrow keys. */
  const option = (mine: number, className: string) =>
    ({
      id: `${id}-${mine}`,
      role: "option",
      "aria-selected": at === mine,
      onPointerDown: (e: React.PointerEvent) => e.preventDefault(),
      onClick: () => choose(choices[mine]!),
      className: clsx("cursor-pointer", className, at === mine ? "bg-brand-tint" : "hover:bg-brand-tint"),
    }) as const;

  return (
    <form
      ref={box}
      role="search"
      className="relative flex max-w-2xl gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      onBlur={(e) => {
        if (!box.current?.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <input
        type="search"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          setAt(-1);
          load();
        }}
        onFocus={load}
        onClick={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            move(e.key === "ArrowDown" ? 1 : -1);
          } else if (e.key === "Escape" && shown) {
            e.preventDefault();
            setOpen(false);
            setAt(-1);
          }
        }}
        className="field"
        placeholder="Type a chapter, a word or a paper"
        maxLength={100}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="search"
        role="combobox"
        aria-label="Search questions"
        aria-autocomplete="list"
        aria-expanded={Boolean(shown)}
        aria-controls={`${id}-list`}
        aria-activedescendant={shown && at >= 0 ? `${id}-${at}` : undefined}
        autoFocus
      />
      <button className="btn btn-primary" type="submit">
        Search
      </button>

      {shown ? (
        <div
          id={`${id}-list`}
          role="listbox"
          aria-label="Suggestions"
          className="panel absolute inset-x-0 top-full z-30 mt-2 max-h-[min(30rem,60dvh)] overflow-y-auto rounded-xl p-2 shadow-[0_12px_32px_-12px_rgb(0_0_0/0.35)]"
        >
          {found.chapters.length ? (
            <div role="group" aria-label="Chapters">
              <p aria-hidden className="px-3 pt-1.5 pb-1 text-sm text-muted">
                Chapters
              </p>
              {found.chapters.map((c) => (
                <div key={`${c.subject}-${c.name}`} data-tone={c.subject} role="presentation" className="px-3 py-1.5">
                  <p aria-hidden className="leading-snug">
                    <Typed text={c.name} typed={value} /> <span className="text-sm text-tone">{subjectLabel(c.subject)}</span>
                  </p>
                  <div role="presentation" className="mt-1.5 flex flex-wrap gap-1.5">
                    {c.places.map((p) => (
                      <span
                        key={p.href}
                        aria-label={`${c.name}, ${subjectLabel(c.subject)}, ${EXAM[p.exam]}`}
                        {...option(placeOf(p.href), "chip inline-flex items-center border-tone! text-tone")}
                      >
                        {EXAM[p.exam]}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : null}
          {found.words.length ? (
            <div role="group" aria-label="Words in the questions" className={found.chapters.length ? "mt-1 border-t border-rule pt-1" : undefined}>
              {found.words.map((word, i) => (
                <div key={word} {...option(firstWord + i, "flex min-h-11 items-center gap-3 rounded-lg px-3")}>
                  <Search aria-hidden size={16} className="shrink-0 text-muted" />
                  <span>
                    <Typed text={capital(word)} typed={value} />
                  </span>
                </div>
              ))}
            </div>
          ) : null}
          {found.papers.length ? (
            <div role="group" aria-label="Papers" className={found.chapters.length || found.words.length ? "mt-1 border-t border-rule pt-1" : undefined}>
              <p aria-hidden className="px-3 pt-1.5 pb-1 text-sm text-muted">
                Papers
              </p>
              {found.papers.map((p) => (
                <div key={p.href} {...option(placeOf(p.href), "flex min-h-11 items-center rounded-lg px-3 font-semibold")}>
                  {p.name}
                </div>
              ))}
            </div>
          ) : null}
          <div className="mt-1 border-t border-rule pt-1">
            <div {...option(choices.length - 1, "flex min-h-11 items-center gap-3 rounded-lg px-3 text-muted")}>
              <Search aria-hidden size={16} className="shrink-0" />
              <span>Find “{value.trim()}” in the questions</span>
            </div>
          </div>
        </div>
      ) : null}
    </form>
  );
}
