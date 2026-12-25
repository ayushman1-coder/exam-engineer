import type { Metadata } from "next";
import { CustomTestForm, type CustomChapter } from "@/components/CustomTestForm";
import { Sketch } from "@/components/Sketch";
import { PageHeader } from "@/components/ui/PageHeader";
import { advancedChapters, advancedPapers } from "@/lib/advanced";
import { catalogFilters } from "@/lib/catalog";
import { chapterLabel } from "@/lib/labels";
import { neetPapers } from "@/lib/neet";

export const metadata: Metadata = {
  title: "Custom test — Exam Engineer",
  description: "Build your own test from JEE Main, JEE Advanced and NEET previous-year questions, or mix them.",
};

/** One list for JEE Main and JEE Advanced: most chapters are in both, under the same id. */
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
  return [...all.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export default function CustomTestPage() {
  const years = new Set([...catalogFilters().years, ...advancedPapers().map((p) => p.year), ...neetPapers().map((p) => p.year)]);
  return (
    <div className="space-y-6">
      <PageHeader title="Custom test" sketch={<Sketch name="mix" />}>
        Build a test from JEE Main, JEE Advanced and NEET questions. Leave a choice empty to include everything in it.
      </PageHeader>
      <CustomTestForm chapters={sharedChapters()} years={[...years].sort((a, b) => b - a).map(String)} />
    </div>
  );
}
