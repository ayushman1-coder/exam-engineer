import { advancedChapters, advancedPapers } from "./advanced";
import { bitsatChapterPages, bitsatPapers } from "./bitsat";
import { ndaChapterPages, ndaPapers } from "./nda";
import { neetChapters, neetPapers } from "./neet";
import { sscPapers } from "./ssc";

/** Everything outside JEE Main that keeps its progress in the browser: papers and chapters. */
export type SavedSet = { id: string; name: string; href: string; total: number };

export function savedSets(): SavedSet[] {
  const paper = (base: string) => (p: { id: string; title: string; questions: number }) => ({
    id: p.id,
    name: p.title,
    href: `${base}/${p.id}`,
    total: p.questions,
  });
  const chapter = (base: string, exam: string) => (c: { id: string; name: string; questions: number }) => ({
    id: c.id,
    name: `${c.name}, ${exam}`,
    href: `${base}/chapters/${c.id}/practice`,
    total: c.questions,
  });
  return [
    ...advancedPapers().map((p) => paper("/advanced")({ ...p, title: `JEE Advanced ${p.year} Paper ${p.paper}` })),
    ...neetPapers().map(paper("/neet")),
    ...ndaPapers().map(paper("/nda")),
    ...sscPapers().map(paper("/ssc")),
    ...bitsatPapers().map(paper("/bitsat")),
    ...advancedChapters().map(chapter("/advanced", "JEE Advanced")),
    ...neetChapters().map(chapter("/neet", "NEET")),
    ...ndaChapterPages().map(chapter("/nda", "NDA")),
    ...bitsatChapterPages().map(chapter("/bitsat", "BITSAT")),
  ];
}
