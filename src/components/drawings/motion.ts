import { useSyncExternalStore } from "react";

/** Motion on or off, for all drawings together. It starts off for visitors who ask their device for less motion. */
let choice: boolean | null = null;
const listeners = new Set<() => void>();
const QUERY = "(prefers-reduced-motion: reduce)";
const isMoving = () => choice ?? !window.matchMedia(QUERY).matches;
export const useMoving = () =>
  useSyncExternalStore(
    (changed) => {
      const media = window.matchMedia(QUERY);
      listeners.add(changed);
      media.addEventListener("change", changed);
      return () => {
        listeners.delete(changed);
        media.removeEventListener("change", changed);
      };
    },
    isMoving,
    () => true,
  );

export function setMoving(on: boolean) {
  choice = on;
  listeners.forEach((l) => l());
}
