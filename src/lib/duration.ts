/** 10800 → "3 hours", 12000 → "3 hours 20 minutes" */
export function durationText(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  const hours = h ? `${h} hour${h === 1 ? "" : "s"}` : "";
  return [hours, m ? `${m} minutes` : ""].filter(Boolean).join(" ");
}
