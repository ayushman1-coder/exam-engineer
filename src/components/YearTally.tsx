const GAP = 5.5;
const GROUP = 33;

/** Strokes in fives, the fifth across the other four. A stroke leans a little, as strokes by hand do. */
function marks(n: number) {
  const parts: string[] = [];
  for (let i = 0; i < n; i++) {
    const at = Math.floor(i / 5) * GROUP + 4;
    const lean = ((i * 7) % 5) - 2;
    parts.push(i % 5 === 4 ? `M${at - 4} ${16 + lean * 0.5}L${at + 3 * GAP + 4} ${5 - lean * 0.4}` : `M${at + (i % 5) * GAP + lean * 0.35} ${2.5 + Math.abs(lean) * 0.4}l${lean * 0.3} 16`);
  }
  return parts.join("");
}

/** How many questions a chapter gave in each year, counted on the board in tally marks. */
export function YearTally({ rows, title = "Questions each year" }: { rows: Array<{ label: string; questions: number }>; title?: string }) {
  const years = rows.filter((r) => /^\d{4}$/.test(r.label)).sort((a, b) => Number(b.label) - Number(a.label)).slice(0, 10);
  if (years.length < 3) return null;
  return (
    <section className="board rounded-xl px-5 py-6 sm:px-6">
      <h2 className="chalk text-[1.5rem] text-[var(--main)]">{title}</h2>
      <ul className="mt-3">
        {years.map((r) => (
          <li key={r.label} className="flex min-h-10 items-center gap-4 border-b border-dashed border-border py-1.5 last:border-0">
            <span className="w-10 shrink-0 font-semibold tabular-nums">{r.label}</span>
            <svg aria-hidden viewBox={`0 0 ${Math.ceil(r.questions / 5) * GROUP} 21`} className="h-5 max-w-full min-w-0" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" preserveAspectRatio="xMinYMid meet">
              <path d={marks(r.questions)} />
            </svg>
            <span className="ml-auto shrink-0 text-muted tabular-nums">{r.questions}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
