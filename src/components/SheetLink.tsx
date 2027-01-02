import Link from "next/link";
import { count } from "@/lib/labels";
import { sheetInfo, sheetKey, sheetWord } from "@/lib/sheets";

/** The way from a chapter of any exam to its formula sheet. Nothing when the chapter has none. */
export function SheetLink({ id, exam }: { id: string; exam: string }) {
  const key = sheetKey(id);
  const sheet = key && sheetInfo(key);
  if (!sheet) return null;
  return (
    <Link href={`/formulas/${sheet.key}?exam=${exam}`} data-tone={sheet.subject} className="sheet-thumb group">
      <span className="sheet-thumb-page flex items-center gap-4 !p-4">
        <svg viewBox="0 0 240 150" aria-hidden className="!w-32 shrink-0">
          <use href={`/figures/${sheet.figure}.svg#f`} />
        </svg>
        <span className="min-w-0">
          <span className="block font-hand text-[1.375rem] leading-tight text-tone underline decoration-transparent underline-offset-4 group-hover:decoration-current">{sheetWord(sheet.subject)}</span>
          <span className="mt-1 block text-sm text-muted">
            {sheet.size}
            {sheet.tricks ? ` and ${count(sheet.tricks, "memory line")}` : ""}
          </span>
        </span>
      </span>
    </Link>
  );
}
