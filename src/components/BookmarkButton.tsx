"use client";

import { Bookmark } from "lucide-react";

export function BookmarkButton({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  const label = on ? "Remove bookmark" : "Bookmark this question";
  return (
    <button type="button" className="btn btn-ghost btn-icon" aria-pressed={on} aria-label={label} title={label} onClick={onToggle}>
      <Bookmark aria-hidden size={20} fill={on ? "currentColor" : "none"} />
    </button>
  );
}
