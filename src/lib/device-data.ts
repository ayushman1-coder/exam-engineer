/** Everything this site keeps in the visitor's browser: download it, restore it on another device, or delete it. */
const PREFIXES = ["exam-engineer", "advanced:v1:", "custom:v1:", "pyq_", "question-lang"];

function ownKeys() {
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && PREFIXES.some((p) => key.startsWith(p))) keys.push(key);
  }
  return keys.sort();
}

export function downloadDeviceData() {
  const data: Record<string, unknown> = {};
  for (const key of ownKeys()) {
    const raw = localStorage.getItem(key) ?? "";
    try {
      data[key] = JSON.parse(raw);
    } catch {
      data[key] = raw;
    }
  }
  const file = new Blob([JSON.stringify({ savedAt: new Date().toISOString(), data }, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = "exam-engineer-progress.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

const MAX_FILE_BYTES = 30 * 1024 * 1024;

/** Adds the progress in a downloaded file to this browser. It saves everything or nothing. */
export async function restoreDeviceData(file: File) {
  if (file.size > MAX_FILE_BYTES) throw new Error("This file is too large to be a progress file.");
  const content = await file.text();
  // Loaded only when it is needed: most visitors never restore a file.
  const { mergeProgress, readProgressFile } = await import("./progress-file");
  const keys = ownKeys();
  const read = (key: string): unknown => {
    const raw = localStorage.getItem(key);
    if (raw == null) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return raw;
    }
  };
  const { entries, removed, counts } = mergeProgress(readProgressFile(content), keys, read);
  const before = new Map([...removed, ...entries.keys()].map((key) => [key, localStorage.getItem(key)]));
  try {
    for (const key of removed) localStorage.removeItem(key);
    for (const [key, value] of entries) localStorage.setItem(key, typeof value === "string" ? value : JSON.stringify(value));
  } catch {
    // Make room first, then put everything back as it was.
    for (const key of entries.keys()) localStorage.removeItem(key);
    for (const [key, raw] of before) if (raw != null) localStorage.setItem(key, raw);
    throw new Error("This browser does not have enough space for this file. Nothing was changed.");
  }
  window.dispatchEvent(new Event("exam-engineer-days"));
  return counts;
}

export async function deleteDeviceData() {
  // The server first: if it fails, the visitor can try again with nothing half deleted.
  const res = await fetch("/api/guest", { method: "DELETE", credentials: "include" });
  if (!res.ok) throw new Error("Nothing was deleted. Check your connection and try again.");
  for (const key of ownKeys()) localStorage.removeItem(key);
}
