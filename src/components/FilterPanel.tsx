"use client";

import clsx from "clsx";

export type FilterOption = { value: string; label: string };

type Props = {
  title?: string;
  options: FilterOption[];
  selected: string[];
  onChange: (next: string[]) => void;
  multi?: boolean;
  className?: string;
  dense?: boolean;
};

export function FilterPanel({
  title,
  options,
  selected,
  onChange,
  multi = true,
  className,
  dense,
}: Props) {
  function toggle(value: string) {
    if (!multi) {
      onChange(selected.includes(value) ? [] : [value]);
      return;
    }
    onChange(
      selected.includes(value)
        ? selected.filter((v) => v !== value)
        : [...selected, value],
    );
  }

  return (
    <fieldset className={clsx("min-w-0", className)}>
      {title ? <legend className="mb-2 font-semibold">{title}</legend> : null}
      <div className={clsx("flex flex-wrap gap-2", dense && "max-h-56 overflow-auto")}>
        {options.map((opt) => {
          const on = selected.includes(opt.value);
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => toggle(opt.value)}
              data-tone={opt.value}
              aria-pressed={on}
              className="chip"
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
