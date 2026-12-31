import type { Metadata } from "next";
import { CustomTestForm, type CustomChapter } from "@/components/CustomTestForm";
import { Sketch } from "@/components/Sketch";
import { PageHeader } from "@/components/ui/PageHeader";
import { advancedChapters, advancedPapers } from "@/lib/advanced";
import { bitsatChapters } from "@/lib/bitsat";
import { catalogFilters } from "@/lib/catalog";
import { chapterLabel } from "@/lib/labels";
import { ndaChapters } from "@/lib/nda";
import { neetChapters, neetPapers } from "@/lib/neet";
import { sscPapers } from "@/lib/ssc";

export const metadata: Metadata = {
  title: "Custom test — Exam Engineer",
  description: "Build your own test from the previous-year questions of JEE Main, JEE Advanced, NEET, NDA, SSC CGL and SSC CHSL and from BITSAT practice questions, or mix them.",
};

/** One list for all exams: most chapters are in more than one, under the same id. */
function sharedChapters(): CustomChapter[] {
  const all = new Map<string, CustomChapter>();
  for (const c of catalogFilters().chapters) {
    const id = c.id === "chemistry:thermodynamics-c" ? "chemistry-thermodynamics" : c.id.replace(":", "-");
    all.set(id, { id, name: chapterLabel(c.name), subject: c.subject_id, exams: ["main"], mainId: c.id });
  }
  for (const c of advancedChapters()) {
    const known = all.get(c.id);
    if (known) known.exams.push("advanced");
    else all.set(c.id, { id: c.id, name: chapterLabel(c.name), subject: c.subject, exams: ["advanced"] });
  }
  for (const c of neetChapters()) {
    const id = c.id.replace(/^neet-/, "");
    const known = all.get(id);
    if (known) known.exams.push("neet");
    else all.set(id, { id, name: c.name, subject: c.subject, exams: ["neet"] });
  }
  for (const c of bitsatChapters()) {
    const known = all.get(c.id);
    if (known) known.exams.push("bitsat");
    else all.set(c.id, { id: c.id, name: chapterLabel(c.name), subject: c.subject, exams: ["bitsat"] });
  }
  for (const c of ndaChapters()) {
    const known = all.get(c.id);
    if (known) known.exams.push("nda");
    else all.set(c.id, { id: c.id, name: c.name, subject: c.subject, exams: ["nda"] });
  }
  return [...all.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export default function CustomTestPage() {
  const years = new Set([...catalogFilters().years, ...advancedPapers().map((p) => p.year), ...neetPapers().map((p) => p.year), ...sscPapers().map((p) => p.year!)]);
  return (
    <div className="space-y-6">
      <PageHeader title="Custom test" sketch={<Sketch name="mix" />}>
        Build a test from the questions of any exam here, or mix several. Leave a choice empty to include everything in it.
      </PageHeader>
      <CustomTestForm chapters={sharedChapters()} years={[...years].sort((a, b) => b - a).map(String)} />
    </div>
  );
}
