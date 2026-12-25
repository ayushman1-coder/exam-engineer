"use client";

import { MathText } from "./MathText";

/** True when latex is usable on its own (not empty / placeholder OCR). */
function hasUsableLatex(latex: string | null | undefined): boolean {
  const t = (latex || "").trim();
  if (!t) return false;
  if (/^(image|figure|see\s*figure|diagram|\.+\s*)$/i.test(t)) return false;
  // lone option letter leftovers
  if (/^[A-D]$/i.test(t)) return false;
  return true;
}

export function OptionList({
  options,
  selected,
  onSelect,
  revealCorrect,
  correctOption,
  disabled,
}: {
  options: Array<{ label: string; latex: string | null; image_url: string | null }>;
  selected?: string | null;
  onSelect?: (label: string) => void;
  revealCorrect?: boolean;
  correctOption?: string | null;
  disabled?: boolean;
}) {
  return (
    <div className="grid gap-2" role="radiogroup" aria-label="Choose one option">
      {options.map((opt) => {
        const isSelected = selected === opt.label;
        // "A,B" means that both options are accepted.
        const matchesKey = (correctOption || "").split(",").some((label) => label.trim() === opt.label);
        const isCorrect = revealCorrect && matchesKey;
        const isWrong = revealCorrect && isSelected && correctOption && !matchesKey;
        const showLatex = hasUsableLatex(opt.latex);
        // Prefer text latex when usable; if latex is empty/broken, show the option figure.
        const showImage = Boolean(opt.image_url) && !showLatex;
        const state = isCorrect ? "good" : isWrong ? "bad" : isSelected ? "on" : undefined;
        return (
          <button
            key={opt.label}
            type="button"
            disabled={disabled}
            onClick={() => onSelect?.(opt.label)}
            role="radio"
            aria-checked={isSelected}
            className="option"
            data-state={state}
          >
            <span className="bubble" data-state={state}>
              {opt.label}
            </span>
            <div className="min-w-0 flex-1 self-center text-[1.0625rem] leading-snug [&_.katex-display]:my-0 [&_.math-display]:my-1 [&_.math-display]:overflow-x-auto [&_.katex]:text-[0.95em]">
              {showLatex ? <MathText latex={opt.latex!} /> : null}
              {showImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={opt.image_url!}
                  alt={`Option ${opt.label}`}
                  className="mt-1 max-h-48 max-w-full rounded bg-white p-2"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = "none";
                  }}
                />
              ) : null}
              {!showLatex && !showImage ? (
                <span className="text-sm text-muted">This option’s picture is missing</span>
              ) : null}
            </div>
          </button>
        );
      })}
    </div>
  );
}
