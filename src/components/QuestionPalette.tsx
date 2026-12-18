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
  { status: "not_visited", label: "Not visited (grey)" },
  { status: "not_answered", label: "Visited / not answered (red)" },
  { status: "answered", label: "Answered (green)" },
  { status: "marked_for_review", label: "Marked for review only (purple)" },
  {
    status: "answered_marked_for_review",
    label: "Answered + marked for review (blue)",
  },
];

export type PaletteItem = {
  position: number;
  status: string;
  subjectId?: string | null;
};

const SUBJECT_LABELS: Record<string, string> = {
  physics: "Physics",
  chemistry: "Chemistry",
  mathematics: "Mathematics",
};

const SUBJECT_ORDER = ["physics", "chemistry", "mathematics"];

export function QuestionPalette({
  items,
  current,
  onJump,
  groupBySubject = false,
  activeSubject,
  onSubjectChange,
}: {
  items: PaletteItem[];
  current: number;
  onJump: (position: number) => void;
  groupBySubject?: boolean;
  activeSubject?: string | null;
  onSubjectChange?: (subject: string) => void;
}) {
  const groups = groupBySubject
    ? SUBJECT_ORDER.map((id) => ({
        id,
        label: SUBJECT_LABELS[id] || id,
        items: items.filter((item) => (item.subjectId || "").toLowerCase() === id),
      })).filter((g) => g.items.length > 0)
    : [
        {
          id: "all",
          label: "Questions",
          items,
        },
      ];

  const selectedId =
    (activeSubject && groups.some((g) => g.id === activeSubject) && activeSubject) ||
    groups[0]?.id ||
    "all";
  const visibleGroup = groups.find((g) => g.id === selectedId) || groups[0];

  return (
    <div className="panel rounded-xl p-3">
      <div className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">
        Question palette
      </div>
      {groupBySubject && groups.length > 1 ? (
        <div className="mb-3 grid grid-cols-1 gap-1.5">
          {groups.map((group) => (
            <button
              key={group.id}
              type="button"
              onClick={() => onSubjectChange?.(group.id)}
              className={clsx(
                "w-full rounded-md px-2 py-1.5 text-left text-sm font-semibold transition",
                selectedId === group.id
                  ? "bg-brand/15 text-brand"
                  : "text-muted hover:bg-elevated",
              )}
            >
              {group.label}
              <span className="ml-2 font-normal text-muted">({group.items.length})</span>
            </button>
          ))}
        </div>
      ) : null}
      {visibleGroup ? (
        <div className="grid grid-cols-5 gap-2 sm:grid-cols-6">
          {visibleGroup.items.map((item) => (
            <button
              key={item.position}
              type="button"
              onClick={() => onJump(item.position)}
              className={clsx(
                "h-9 rounded-md text-sm font-semibold",
                current === item.position && "ring-2 ring-brand",
              )}
              style={{
                background: PALETTE_COLORS[item.status] || PALETTE_COLORS.not_visited,
              }}
            >
              {item.position}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function PaletteLegend() {
  return (
    <div className="panel space-y-1 rounded-xl p-3 text-xs text-muted">
      {PALETTE_LEGEND.map((row) => (
        <div key={row.status}>
          <span
            className="mr-2 inline-block h-3 w-3 rounded-sm"
            style={{ background: PALETTE_COLORS[row.status] }}
          />
          {row.label}
        </div>
      ))}
    </div>
  );
}
