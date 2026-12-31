import type { WallExam } from "@/components/ChapterWall";
import { advancedChapters } from "./advanced";
import { bitsatChapterPages } from "./bitsat";
import { catalogChapters } from "./catalog";
import { ndaChapterPages } from "./nda";
import { neetChapters } from "./neet";

/** The chapters of every exam that has them, for the wall on the progress page. */
export function wallExams(): WallExam[] {
  const from = (base: string, end = "") => (c: { id: string; name: string; subject: string }) => ({
    id: c.id,
    name: c.name,
    subject: c.subject,
    href: `${base}/${c.id}${end}`,
  });
  return [
    {
      key: "main",
      label: "JEE Main",
      chapters: ["physics", "chemistry", "mathematics"].flatMap((subject) =>
        catalogChapters(subject).map((c) => ({ id: c.id, name: c.name, subject, href: `/chapters/${encodeURIComponent(c.id)}` })),
      ),
    },
    { key: "advanced", label: "JEE Advanced", chapters: advancedChapters().map(from("/advanced/chapters", "/practice")) },
    { key: "neet", label: "NEET", chapters: neetChapters().map(from("/neet/chapters")) },
    { key: "bitsat", label: "BITSAT", chapters: bitsatChapterPages().map(from("/bitsat/chapters")) },
    { key: "nda", label: "NDA", chapters: ndaChapterPages().map(from("/nda/chapters")) },
  ];
}
