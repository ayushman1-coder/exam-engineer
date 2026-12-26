/** Everything this site keeps in the visitor's browser: download it, or delete it. */
const PREFIXES = ["exam-engineer", "advanced:v1:", "custom:v1:", "pyq_"];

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

export async function deleteDeviceData() {
  // The server first: if it fails, the visitor can try again with nothing half deleted.
  const res = await fetch("/api/guest", { method: "DELETE", credentials: "include" });
  if (!res.ok) throw new Error("Nothing was deleted. Check your connection and try again.");
  for (const key of ownKeys()) localStorage.removeItem(key);
}
