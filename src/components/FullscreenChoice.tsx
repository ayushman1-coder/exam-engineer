"use client";

import { setWantsFullscreen, useCanFullscreen, useWantsFullscreen } from "@/lib/fullscreen";

/** Asked before a paper opens. The answer is remembered for the next one. */
export function FullscreenChoice() {
  const possible = useCanFullscreen();
  const on = useWantsFullscreen();
  if (!possible) return null;
  return (
    <label className="inline-flex min-h-11 cursor-pointer items-center gap-3 font-semibold">
      <input
        type="checkbox"
        checked={on}
        onChange={(e) => setWantsFullscreen(e.target.checked)}
        className="size-5 accent-brand-fill"
      />
      Open in full screen
    </label>
  );
}
