/** True when an option's text can stand alone (not empty, and not a leftover of the import). */
export function hasUsableLatex(latex: string | null | undefined): boolean {
  const t = (latex || "").trim();
  if (!t) return false;
  if (/^(image|figure|see\s*figure|diagram|\.+\s*)$/i.test(t)) return false;
  // lone option letter leftovers
  if (/^[A-D]$/i.test(t)) return false;
  return true;
}
