"use client";

import clsx from "clsx";

export const PALETTE_COLORS: Record<string, string> = {
  not_visited: "var(--palette-not-visited)",
  not_answered: "var(--palette-not-answered)",
  answered: "var(--palette-answered)",
  marked_for_review: "var(--palette-marked)",
  answered_marked_for_review: "var(--palette-answered-marked)",
};

export const PALETTE_LEGEND: Array<{ status: string; label: string }> = [
  { status: "not_visited", label: "Not visited" },
  { status: "not_answered", label: "Not answered" },
  { status: "answered", label: "Answered" },
  { status: "marked_for_review", label: "Marked for review" },
  { status: "answered_marked_for_review", label: "Answered and marked" },
];

export type PaletteGroup = {
  label?: string;
  items: Array<{ key: string; text: string | number; name: string; colour: string; current: boolean }>;
};

/** Every question as a bubble, coloured by its state. */
export function QuestionPalette({ groups, onPick }: { groups: PaletteGroup[]; onPick: (key: string) => void }) {
  return (
    <div className="space-y-5">
      {groups.map((group, i) => (
        <section key={group.label || i}>
          {group.label ? <h3 className="mb-2">{group.label}</h3> : null}
          <div className="grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-1">
            {group.items.map((item) => (
              <button
                key={item.key}
                type="button"
                aria-label={item.name}
                aria-current={item.current ? "true" : undefined}
                onClick={() => onPick(item.key)}
                className="flex h-11 items-center justify-center rounded-full"
              >
                <span
                  className={clsx(
                    "flex size-9 items-center justify-center rounded-full text-sm font-bold tabular-nums transition-transform",
                    item.colour === PALETTE_COLORS.not_visited ? "text-fg" : "text-white",
                    item.current && "scale-110 ring-2 ring-fg ring-offset-2 ring-offset-elevated",
                  )}
                  style={{ background: item.colour }}
                >
                  {item.text}
                </span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

export function PaletteLegend({ rows }: { rows: Array<{ colour: string; label: string }> }) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
      {rows.map((row) => (
        <li key={row.label} className="flex items-center gap-2">
          <span aria-hidden className="size-3 shrink-0 rounded-full" style={{ background: row.colour }} />
          {row.label}
        </li>
      ))}
    </ul>
  );
}
