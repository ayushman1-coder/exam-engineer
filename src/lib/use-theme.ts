import { useSyncExternalStore } from "react";

type Theme = "light" | "dark";
const EVENT = "pyq-theme";

const current = (): Theme => (document.documentElement.classList.contains("dark") ? "dark" : "light");

function toggle() {
  const next: Theme = current() === "light" ? "dark" : "light";
  document.documentElement.classList.toggle("dark", next === "dark");
  try {
    localStorage.setItem("pyq_theme", next);
  } catch {
    /* storage is blocked: the choice lasts until the page is closed */
  }
  window.dispatchEvent(new Event(EVENT));
}

/**
 * The colours in use. Call it in the component that shows them, not in a
 * provider above it: the server draws the light button, and only the component
 * itself may change it after React has taken over the page.
 */
export function useTheme() {
  const theme = useSyncExternalStore<Theme>(
    (changed) => {
      window.addEventListener(EVENT, changed);
      return () => window.removeEventListener(EVENT, changed);
    },
    current,
    () => "light",
  );
  return { theme, toggle };
}
