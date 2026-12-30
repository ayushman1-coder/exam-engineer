/** True when an option's text can stand alone (not empty, and not a leftover of the import). */
export function hasUsableLatex(latex: string | null | undefined, hasImage = true): boolean {
  const t = (latex || "").trim();
  if (!t) return false;
  if (/^(image|figure|see\s*figure|diagram|\.+\s*)$/i.test(t)) return false;
  // A lone letter is a leftover of the import only when the option has a picture.
  // Without one it is the answer itself: carbon "C", boron "B", figure "A".
  if (hasImage && /^[A-D]$/i.test(t)) return false;
  return true;
}
