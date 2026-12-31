import type { SyntheticEvent } from "react";

const WAITS = [800, 2500, 6000];

/** A picture that did not load is asked for again a few times before it is hidden. */
export function retryImage(event: SyntheticEvent<HTMLImageElement>) {
  const img = event.currentTarget;
  const tries = Number(img.dataset.tries || 0);
  const wait = WAITS[tries];
  if (wait === undefined) {
    img.style.display = "none";
    return;
  }
  const src = img.dataset.src || img.getAttribute("src") || "";
  img.dataset.src = src;
  img.dataset.tries = String(tries + 1);
  window.setTimeout(() => {
    // The question may have changed meanwhile.
    if (img.isConnected && img.dataset.src === src) img.src = `${src}${src.includes("?") ? "&" : "?"}try=${tries + 1}`;
  }, wait);
}
