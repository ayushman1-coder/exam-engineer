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
    <div className={clsx("space-y-2", className)}>
      {title ? <div className="text-sm font-medium">{title}</div> : null}
      <div className={clsx("flex flex-wrap gap-2", dense && "max-h-48 overflow-auto")}>
        {options.map((opt) => {
          const on = selected.includes(opt.value);
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => toggle(opt.value)}
              className={clsx("btn text-xs capitalize", on ? "btn-primary" : "btn-ghost")}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
