import { spentText } from "@/lib/duration";
import { marks, subjectLabel } from "@/lib/labels";

export type ScoreRow = {
  subject: string;
  marks: number;
  total: number;
  correct: number;
  partial?: number;
  incorrect: number;
  unattempted: number;
  /** Time spent on the questions of this subject, when it was measured. */
  seconds?: number;
};

const STATES = [
  { key: "correct", label: "correct", colour: "var(--palette-answered)" },
  { key: "partial", label: "partly correct", colour: "var(--warn)" },
  { key: "incorrect", label: "incorrect", colour: "var(--palette-not-answered)" },
  { key: "unattempted", label: "not attempted", colour: "var(--palette-not-visited)" },
] as const;

const tidy = (n: number) => Math.round(n * 100) / 100;

/** The result of a finished set, chalked on the board, with each subject on its own line below. */
export function ScoreBoard({ rows, practice = false, actions }: { rows: ScoreRow[]; practice?: boolean; actions?: React.ReactNode }) {
  const sum = (key: "marks" | "total" | "correct" | "partial" | "incorrect" | "unattempted") =>
    tidy(rows.reduce((n, r) => n + (r[key] || 0), 0));
  const seconds = rows.reduce((n, r) => n + (r.seconds || 0), 0);
  const tried = sum("correct") + sum("partial") + sum("incorrect");
  const share = tried ? sum("correct") / tried : 0;
  // Accuracy alone would praise a test that was left almost blank.
  const scored = practice || !sum("total") ? 1 : sum("marks") / sum("total");
  const mostlyBlank = !practice && sum("unattempted") > tried;
  const best = rows
    .map((r) => ({ subject: r.subject, tried: r.correct + (r.partial || 0) + r.incorrect, right: r.correct }))
    .filter((r) => r.tried >= 3)
    .sort((a, b) => b.right / b.tried - a.right / a.tried);
  const [top, low] = [best[0], best.at(-1)];
  const remark = () => {
    if (!tried) return "Nothing answered yet.";
    if (mostlyBlank) return "Most questions were left blank. Try more of them next time.";
    if (top && low && top !== low && top.right / top.tried - low.right / low.tried >= 0.15)
      return `${subjectLabel(top.subject)} went best. Look at ${subjectLabel(low.subject)} again.`;
    if (share >= 0.7 && scored < (share >= 0.9 ? 0.75 : 0.5)) return "Good accuracy. Try more questions for a higher score.";
    if (share >= 0.9) return "Excellent. Very little to correct.";
    if (share >= 0.7) return "Good work. Read the few you missed.";
    if (share >= 0.4) return "A fair start. Go through the wrong ones.";
    return "Read the solutions, then try this set again.";
  };
  const facts = [
    ["Accuracy", tried ? `${Math.round((sum("correct") / tried) * 100)}%` : "None yet"],
    ["Correct", sum("correct")],
    ...(sum("partial") ? [["Partly correct", sum("partial")]] : []),
    ["Incorrect", sum("incorrect")],
    ["Not attempted", sum("unattempted")],
    ...(seconds ? [["Time spent", spentText(seconds)]] : []),
  ];
  return (
    <section aria-label="Result" className="panel overflow-hidden rounded-xl">
      <div className="board px-5 py-6 sm:px-8 sm:py-7">
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
          <div>
            <h2 className="chalk text-[1.625rem] leading-tight text-[var(--main)]">{practice ? "Your practice" : "Your score"}</h2>
            <p className="ringed mt-3 w-fit font-display text-5xl leading-none font-extrabold tracking-[-0.035em] tabular-nums sm:text-6xl">
              {practice ? sum("correct") : marks(sum("marks"))}{" "}
              <span className="text-xl font-semibold tracking-normal text-muted">
                {practice ? `of ${tried} correct` : `out of ${sum("total")}`}
              </span>
              <svg viewBox="0 0 200 80" preserveAspectRatio="none" aria-hidden fill="none">
                <path pathLength={1} d="M118 7 C52 1 6 16 5 41 C4 68 62 76 112 74 C166 72 197 58 195 36 C193 13 142 3 74 9" />
              </svg>
            </p>
          </div>
          <p className="chalk max-w-[22ch] text-2xl leading-snug max-sm:order-last sm:text-right">{remark()}</p>
          {actions}
        </div>
        <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-3">
          {facts.map(([name, value]) => (
            <div key={name} className="flex flex-col-reverse">
              <dt className="text-sm text-muted">{name}</dt>
              <dd className="font-display text-xl font-bold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <ul className="divide-y divide-rule px-5 sm:px-8">
        {rows.map((r) => {
          const parts = STATES.map((s) => ({ ...s, n: r[s.key] || 0 })).filter((s) => s.n);
          return (
            <li key={r.subject} data-tone={r.subject} className="py-4">
              <div className="flex items-baseline justify-between gap-4">
                <h3 className="text-tone">{subjectLabel(r.subject)}</h3>
                <p className="font-semibold tabular-nums">
                  {practice ? r.correct : marks(tidy(r.marks))}{" "}
                  <span className="font-normal text-muted">
                    {practice ? `of ${r.correct + (r.partial || 0) + r.incorrect} correct` : `of ${tidy(r.total)} marks`}
                  </span>
                </p>
              </div>
              <div aria-hidden className="mt-2 flex h-3 gap-0.5 overflow-hidden rounded-full">
                {parts.map((s) => (
                  <span key={s.key} style={{ flexGrow: s.n, background: s.colour }} />
                ))}
              </div>
              <div className="mt-2 flex flex-wrap justify-between gap-x-4 text-sm text-muted">
                <p>{parts.map((s) => `${s.n} ${s.label}`).join(", ")}</p>
                {seconds ? (
                  <p>
                    Time spent: <span className="font-semibold text-fg tabular-nums">{spentText(r.seconds || 0)}</span>
                  </p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
