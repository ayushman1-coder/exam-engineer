"use client";

import clsx from "clsx";
import { AdvancedText } from "./AdvancedText";
import { TYPE_LABEL } from "@/lib/advanced-types";
import type {
  AdvancedAnswer,
  AdvancedMarking,
  AdvancedOption,
  AdvancedPassage,
  AdvancedPublicQuestion,
  AdvancedResponse,
  AdvancedResult,
} from "@/lib/advanced-types";

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "0");

export function markingText(m: AdvancedMarking) {
  const parts = [`Correct ${signed(m.full)}`, `Wrong ${signed(m.perRow ? m.perRow.wrong : m.negative)}`];
  if (m.perRow) {
    parts[1] += " per row";
    parts.push(`${signed(m.perRow.correct)} for each correct row`);
  }
  if (m.partial.length) parts.push("partial marks for some correct options and no wrong one");
  return parts.join(" · ");
}

function ItemBody({ item }: { item: AdvancedOption }) {
  return <AdvancedText text={item.text || ""} images={item.image ? [item.image] : undefined} />;
}

function ListColumn({ title, items }: { title: string; items: AdvancedOption[] }) {
  return (
    <div className="min-w-0 rounded-lg border border-border p-3">
      <div className="mb-2 text-sm font-semibold">{title}</div>
      <ul className="adv-option space-y-2.5">
        {items.map((item) => (
          <li key={item.key} className="flex gap-2">
            <span className="w-8 shrink-0 font-semibold">({item.key})</span>
            <div className="min-w-0 flex-1 overflow-x-auto">
              <ItemBody item={item} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The accepted answer in words. */
export function answerText(answer: AdvancedAnswer) {
  if (answer.matches) {
    return Object.entries(answer.matches)
      .map(([row, sets]) => `${row} → ${sets.map((s) => s.join(", ")).join(" or ")}`)
      .join("; ");
  }
  if (answer.options) {
    const sets = answer.options.filter((s) => s.length);
    return sets.length ? sets.map((s) => s.join(", ")).join(" or ") : "No option is correct";
  }
  if (answer.values) return answer.values.join(" or ");
  const ranges = (answer.ranges || []).filter(([a, b]) => a !== b).map(([a, b]) => `${a} to ${b}`);
  return ranges.length ? `${answer.value} (accepted: ${ranges.join(" or ")})` : String(answer.value);
}

const OUTCOME = {
  correct: { label: "Correct", tone: "text-ok" },
  partial: { label: "Partly correct", tone: "text-warn" },
  incorrect: { label: "Incorrect", tone: "text-danger" },
  unattempted: { label: "Not attempted", tone: "text-muted" },
  cancelled: { label: "Cancelled question", tone: "text-muted" },
} as const;

export function AdvancedQuestionView({
  question: q,
  passage,
  response,
  onChange,
  result,
  number,
  source,
}: {
  question: AdvancedPublicQuestion;
  passage?: AdvancedPassage | null;
  response: AdvancedResponse;
  onChange: (next: AdvancedResponse) => void;
  result?: AdvancedResult | null;
  /** Shown in place of the number printed in the paper. */
  number?: number;
  /** The paper that the question comes from. */
  source?: string;
}) {
  const locked = Boolean(result);
  const multi = q.type === "multiple_correct";
  const chosen = response.options || [];
  const right = result?.answer.options?.flat() || [];
  const isNumber = q.type === "integer" || q.type === "numerical";
  const written = q.type === "descriptive";
  const lists = q.match ? (["list_1", "list_2", "list_3"] as const).filter((k) => q.match![k]?.length) : [];
  const listName = (k: (typeof lists)[number]) => {
    const roman = { list_1: "I", list_2: "II", list_3: "III" }[k];
    return `${q.type === "matrix_match" || lists.length === 3 ? "Column" : "List"} ${roman}`;
  };

  function pick(key: string) {
    if (locked) return;
    if (!multi) return onChange({ options: [key] });
    const next = chosen.includes(key) ? chosen.filter((k) => k !== key) : [...chosen, key].sort();
    onChange(next.length ? { options: next } : {});
  }

  function toggleCell(row: string, col: string) {
    if (locked) return;
    const now = response.matches?.[row] || [];
    const cells = now.includes(col) ? now.filter((c) => c !== col) : [...now, col].sort();
    const matches = { ...response.matches, [row]: cells };
    if (!cells.length) delete matches[row];
    onChange(Object.keys(matches).length ? { matches } : {});
  }

  return (
    <div className="space-y-4">
      <div className="panel rounded-xl p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          <span className="rounded bg-[color-mix(in_oklab,var(--brand)_12%,transparent)] px-2 py-0.5 font-semibold text-brand-ink">
            Q{number ?? q.number}
          </span>
          {source ? <span className="font-medium text-fg">{source}</span> : null}
          {typeof q.section === "string" ? (
            <span className="font-medium text-fg">
              Section {q.section}
              {q.section === "B" ? " (any 10 of 15 are marked)" : ""}
            </span>
          ) : null}
          <span className="font-medium">{TYPE_LABEL[q.type]}</span>
          <span>{written ? "Write your answer, then compare it with the model answer" : markingText(q.marking)}</span>
        </div>
        {passage ? (
          <div className="mb-4 rounded-lg border border-border bg-[color-mix(in_oklab,var(--brand)_5%,transparent)] p-4">
            <div className="mb-2 text-sm font-semibold">Passage</div>
            <AdvancedText text={passage.text} images={passage.images} />
            {passage.note ? <p className="mt-3 text-xs text-muted">{passage.note}</p> : null}
          </div>
        ) : null}
        <AdvancedText text={q.stem} images={q.images} className="text-[1.05rem]" />
        {lists.length ? (
          <div className={clsx("mt-4 grid grid-cols-1 gap-3", lists.length === 3 ? "md:grid-cols-3" : "sm:grid-cols-2")}>
            {lists.map((k) => (
              <ListColumn key={k} title={listName(k)} items={q.match![k]!} />
            ))}
          </div>
        ) : null}
      </div>

      {q.options.length ? (
        <div
          className="grid grid-cols-1 gap-2"
          role={multi ? "group" : "radiogroup"}
          aria-label={multi ? "Choose one or more options" : "Choose one option"}
        >
          {multi && !locked ? <p className="text-sm text-muted">Choose one or more options.</p> : null}
          {q.options.map((opt) => {
            const on = chosen.includes(opt.key);
            const good = locked && right.includes(opt.key);
            const bad = locked && on && !good && !result?.cancelled;
            return (
              <button
                key={opt.key}
                type="button"
                role={multi ? "checkbox" : "radio"}
                aria-checked={on}
                disabled={locked}
                onClick={() => pick(opt.key)}
                className={clsx(
                  "adv-option flex w-full items-start gap-3 rounded-xl border px-3 py-2.5 text-left transition",
                  on
                    ? "border-brand bg-[color-mix(in_oklab,var(--brand)_10%,transparent)]"
                    : "border-border bg-elevated",
                  good && "border-ok bg-[color-mix(in_oklab,var(--ok)_12%,transparent)]",
                  bad && "border-danger bg-[color-mix(in_oklab,var(--danger)_10%,transparent)]",
                )}
              >
                <span
                  className={clsx(
                    "inline-flex h-7 w-7 shrink-0 items-center justify-center border text-sm font-semibold",
                    multi ? "rounded-md" : "rounded-full",
                    on ? "border-brand bg-brand text-white" : "border-border",
                  )}
                >
                  {opt.key}
                </span>
                <div className="min-w-0 flex-1 overflow-x-auto overflow-y-hidden pt-0.5">
                  <ItemBody item={opt} />
                </div>
              </button>
            );
          })}
        </div>
      ) : null}

      {q.type === "matrix_match" && q.match ? (
        <div className="panel overflow-x-auto rounded-xl p-4">
          <p className="mb-3 text-sm text-muted">Tick every match for each row.</p>
          <table className="text-sm">
            <thead>
              <tr>
                <th className="pr-3" />
                {q.match.list_2!.map((c) => (
                  <th key={c.key} className="px-2 pb-1 font-semibold">
                    {c.key}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {q.match.list_1!.map((r) => (
                <tr key={r.key}>
                  <th className="pr-3 text-left font-semibold">{r.key}</th>
                  {q.match!.list_2!.map((c) => {
                    const on = response.matches?.[r.key]?.includes(c.key) || false;
                    const good = locked && result?.answer.matches?.[r.key]?.[0]?.includes(c.key);
                    return (
                      <td key={c.key} className="p-1">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={on}
                          aria-label={`${r.key} matches ${c.key}`}
                          disabled={locked}
                          onClick={() => toggleCell(r.key, c.key)}
                          className={clsx(
                            "h-10 w-10 rounded-md border text-base font-bold",
                            on ? "bg-brand text-white" : "bg-elevated",
                            good ? "border-ok ring-2 ring-ok" : on ? "border-brand" : "border-border",
                          )}
                        >
                          {on ? "✓" : ""}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {isNumber ? (
        <div className="panel rounded-xl p-4">
          <label className="text-sm font-medium" htmlFor={`answer-${q.id}`}>
            {q.type === "integer" ? "Your answer (whole number)" : "Your answer (number, decimals allowed)"}
          </label>
          <div className="mt-2 flex max-w-xs gap-2">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={locked}
              aria-label="Change the sign"
              onClick={() => {
                const v = response.value || "";
                const next = v.startsWith("-") ? v.slice(1) : `-${v}`;
                onChange(next ? { value: next } : {});
              }}
            >
              ±
            </button>
            <input
              id={`answer-${q.id}`}
              value={response.value || ""}
              disabled={locked}
              inputMode="decimal"
              autoComplete="off"
              onChange={(e) => {
                const v = e.target.value.replace(/[^0-9.,+\-−]/g, "").slice(0, 16);
                onChange(v ? { value: v } : {});
              }}
              className="w-full rounded-md border border-border bg-elevated px-3 py-2 disabled:opacity-80"
            />
          </div>
        </div>
      ) : null}

      {result && written ? (
        <div className="panel rounded-xl p-4 sm:p-5">
          {result.note ? <p className="mb-2 text-sm text-muted">{result.note}</p> : null}
          <h3 className="mb-2 font-semibold">Model answer</h3>
          <AdvancedText text={result.solution} />
        </div>
      ) : null}

      {result && !written ? (
        <div className="panel rounded-xl p-4 sm:p-5">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className={clsx("font-semibold", OUTCOME[result.outcome].tone)}>
              {OUTCOME[result.outcome].label}
            </span>
            <span className="text-sm text-muted">Marks: {signed(result.marks)}</span>
          </div>
          <div className="mt-2">
            <span className="font-medium">Answer:</span> {answerText(result.answer)}
          </div>
          {result.cancelled ? (
            <p className="mt-2 text-sm text-warn">
              {result.cancelled === "bonus"
                ? "Every candidate got full marks for this question in the real exam, so you get them too."
                : "This question was not evaluated in the real exam."}
            </p>
          ) : null}
          {result.note ? <p className="mt-2 text-sm text-muted">{result.note}</p> : null}
          <h3 className="mt-4 mb-2 font-semibold">Solution</h3>
          <AdvancedText text={result.solution} />
        </div>
      ) : null}
    </div>
  );
}
