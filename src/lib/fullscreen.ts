"use client";

import { useSyncExternalStore } from "react";

const KEY = "exam-engineer-fullscreen";

export const canFullscreen = () => typeof document !== "undefined" && document.fullscreenEnabled === true;

/** Must run inside a click: browsers refuse full screen otherwise. */
export function enterFullscreen() {
  if (canFullscreen() && !document.fullscreenElement) {
    document.documentElement.requestFullscreen({ navigationUI: "hide" }).catch(() => undefined);
  }
}

export function leaveFullscreen() {
  if (typeof document !== "undefined" && document.fullscreenElement) document.exitFullscreen().catch(() => undefined);
}

export function wantsFullscreen() {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function setWantsFullscreen(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "1" : "0");
  } catch {
    /* the choice is not kept */
  }
  window.dispatchEvent(new Event(KEY));
}

/** For every button that starts or continues a paper. */
export function enterFullscreenIfWanted() {
  if (wantsFullscreen()) enterFullscreen();
}

const never = () => () => {};
export const useCanFullscreen = () => useSyncExternalStore(never, canFullscreen, () => false);

export const useIsFullscreen = () =>
  useSyncExternalStore(
    (changed) => {
      document.addEventListener("fullscreenchange", changed);
      return () => document.removeEventListener("fullscreenchange", changed);
    },
    () => Boolean(document.fullscreenElement),
    () => false,
  );

export const useWantsFullscreen = () =>
  useSyncExternalStore(
    (changed) => {
      window.addEventListener(KEY, changed);
      return () => window.removeEventListener(KEY, changed);
    },
    wantsFullscreen,
    () => false,
  );
