"use client";

const SIZES = [10, 20, 30, 50, 75];

/** How many questions: common sizes, or any number. */
export function SetSize({ value, onChange, max }: { value: number; onChange: (n: number) => void; max: number }) {
  return (
    <fieldset>
      <legend className="mb-2 font-semibold">Number of questions</legend>
      <div className="flex flex-wrap items-center gap-2">
        {SIZES.map((n) => (
          <button key={n} type="button" className="chip" aria-pressed={value === n} hidden={n > max} onClick={() => onChange(n)}>
            {n}
          </button>
        ))}
        <input
          type="number"
          inputMode="numeric"
          min={1}
          max={max}
          value={SIZES.includes(value) ? "" : value || ""}
          placeholder="Other"
          onChange={(e) => onChange(Math.min(max, Math.max(0, Math.floor(Number(e.target.value)) || 0)))}
          className="field w-24"
          aria-label="Another number of questions"
        />
      </div>
    </fieldset>
  );
}
