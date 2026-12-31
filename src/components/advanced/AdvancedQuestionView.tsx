"use client";

import clsx from "clsx";
import { Check } from "lucide-react";
import { Tick } from "@/components/Tick";
import { MathText } from "@/components/MathText";
import { QuestionSheet } from "@/components/QuestionSheet";
import { subjectLabel } from "@/lib/labels";
import { AdvancedText } from "./AdvancedText";
import { TYPE_LABEL } from "@/lib/advanced-types";
import type {
  AdvancedAnswer,
  AdvancedImage,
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
  return parts.join(", ");
}

/** Question text of any exam. JEE Main text goes through its own clean-up. */
function RichText({
  text,
  images,
  format,
  className,
}: {
  text: string;
  images?: AdvancedImage[];
  format?: "main";
  className?: string;
}) {
  if (format !== "main") return <AdvancedText text={text} images={images} className={className} />;
  return (
    <div className={clsx("scroll-x leading-7 [&_.math-display]:max-w-full", className)}>
      {text ? <MathText latex={text} /> : null}
      {images?.map((img) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={img.url} src={img.url} alt={img.alt || "Figure"} className="adv-figure max-h-96 w-auto" />
      ))}
    </div>
  );
}

function ItemBody({ item, format }: { item: AdvancedOption; format?: "main" }) {
  if (!item.text && !item.image) return <span className="text-muted">This option’s picture is missing</span>;
  return <RichText text={item.text || ""} images={item.image ? [item.image] : undefined} format={format} />;
}

function ListColumn({ title, items }: { title: string; items: AdvancedOption[] }) {
  return (
    <div className="min-w-0 rounded-lg border border-border p-3">
      <div className="mb-2 text-sm font-semibold">{title}</div>
      <ul className="adv-option space-y-2.5">
        {items.map((item) => (
          <li key={item.key} className="flex gap-2">
            <span className="w-8 shrink-0 font-semibold">({item.key})</span>
            <div className="min-w-0 flex-1 scroll-x">
              <ItemBody item={item} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A dropped question can have no answer at all. */
const hasAnswer = (a: AdvancedAnswer) => a.options != null || a.values != null || a.matches != null || a.value != null || !!a.ranges?.length;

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
  tools,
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
  tools?: React.ReactNode;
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
      <QuestionSheet
        number={number ?? q.number}
        tone={q.subject}
        tools={tools}
        about={
          <>
            <p>
              <span className="font-semibold text-tone">{subjectLabel(q.subject)}</span>
              {source ? `, ${source}` : null}
            </p>
            <p>
              {[
                typeof q.section === "string"
                  ? `Section ${q.section}${q.section === "B" ? " (any 10 of 15 are marked)" : ""}`
                  : null,
                TYPE_LABEL[q.type],
                written ? "Write your answer, then compare it with the model answer" : markingText(q.marking),
              ]
                .filter(Boolean)
                .join(". ")}
            </p>
          </>
        }
      >
        {passage ? (
          <div className="mb-5 rounded-lg bg-background p-4">
            <h3 className="mb-2">Passage</h3>
            <AdvancedText text={passage.text} images={passage.images} />
            {passage.note ? <p className="mt-3 text-xs text-muted">{passage.note}</p> : null}
          </div>
        ) : null}
        <RichText format={q.format} text={q.stem} images={q.images} className="max-w-[78ch] text-lg" />
        {lists.length ? (
          <div className={clsx("mt-4 grid grid-cols-1 gap-3", lists.length === 3 ? "md:grid-cols-3" : "sm:grid-cols-2")}>
            {lists.map((k) => (
              <ListColumn key={k} title={listName(k)} items={q.match![k]!} />
            ))}
          </div>
        ) : null}
      </QuestionSheet>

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
            const state = good ? "good" : bad ? "bad" : on ? "on" : undefined;
            return (
              <button
                key={opt.key}
                type="button"
                role={multi ? "checkbox" : "radio"}
                aria-checked={on}
                disabled={locked}
                onClick={() => pick(opt.key)}
                className="adv-option option"
                data-state={state}
              >
                <span className={clsx("bubble", multi && "bubble-square")} data-state={state}>
                  {opt.key}
                </span>
                <div className="min-w-0 flex-1 self-center scroll-x text-[1.0625rem]">
                  <ItemBody item={opt} format={q.format} />
                </div>
              </button>
            );
          })}
        </div>
      ) : null}

      {q.type === "matrix_match" && q.match ? (
        <div className="panel scroll-x rounded-xl p-4">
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
                            "size-11 rounded-md border text-base font-bold",
                            on ? "bg-fg text-elevated" : "bg-elevated",
                            good ? "border-ok ring-2 ring-ok" : on ? "border-fg" : "border-control",
                          )}
                        >
                          {on ? <Check aria-hidden size={20} className="mx-auto" /> : null}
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
              className="field text-lg"
            />
          </div>
        </div>
      ) : null}

      {result && written ? (
        <div className="panel rounded-xl p-4 sm:p-6">
          {result.note ? <AdvancedText text={result.note} className="mb-2 text-sm text-muted" /> : null}
          <h3 className="mb-2">Model answer</h3>
          <AdvancedText text={result.solution} />
        </div>
      ) : null}

      {result && !written ? (
        <div className="panel rounded-xl p-4 sm:p-6">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className={clsx("flex items-center gap-2 text-2xl", OUTCOME[result.outcome].tone)}>{result.outcome === "correct" ? <Tick /> : null}{OUTCOME[result.outcome].label}</h2>
            <span className="text-sm text-muted">Marks: {signed(result.marks)}</span>
          </div>
          {result.cancelled && !hasAnswer(result.answer) ? null : (
            <div className="mt-2">
              <span className="font-medium">Answer:</span> {answerText(result.answer)}
            </div>
          )}
          {result.cancelled === "bonus" || (result.cancelled && !result.note) ? (
            <p className="mt-2 text-sm text-warn">
              {result.cancelled === "bonus"
                ? "Every candidate got full marks for this question in the real exam, so you get them too."
                : "This question was not evaluated in the real exam."}
            </p>
          ) : null}
          {result.note ? <AdvancedText text={result.note} className="mt-2 text-sm text-muted" /> : null}
          {result.solution ? (
            <>
              <h3 className="mt-5 mb-2">Solution</h3>
              <RichText format={q.format} text={result.solution} />
            </>
          ) : (
            <p className="mt-2 text-sm text-muted">A worked solution is not added for this question yet.</p>
          )}
        </div>
      ) : null}
    </div>
  );
}
