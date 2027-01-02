/** 10800 → "3 hours", 12000 → "3 hours 20 minutes" */
export function durationText(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  const hours = h ? `${h} hour${h === 1 ? "" : "s"}` : "";
  return [hours, m ? `${m} minutes` : ""].filter(Boolean).join(" ");
}

/** Time spent on a question or a subject: 42 → "42 s", 95 → "1 min 35 s", 4000 → "1 h 7 min" */
export function spentText(seconds: number) {
  const s = Math.round(seconds);
  if (s < 60) return `${s} s`;
  if (s < 600) return s % 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s / 60} min`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min`;
  return m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`;
}
