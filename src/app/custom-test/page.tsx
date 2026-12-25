import type { Metadata } from "next";
import { CustomTestForm } from "@/components/CustomTestForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { catalogFilters } from "@/lib/catalog";
import { chapterLabel } from "@/lib/labels";

export const metadata: Metadata = { title: "Custom test — Exam Engineer" };

export default function CustomTestPage() {
  const filters = catalogFilters();
  return (
    <div className="space-y-6">
      <PageHeader title="Custom test">
        Build a set from JEE Main questions. Leave a choice empty to include everything in it.
      </PageHeader>
      <CustomTestForm
        chapters={filters.chapters
          .map((c) => ({ id: c.id, name: chapterLabel(c.name), subject: c.subject_id }))
          .sort((a, b) => a.name.localeCompare(b.name))}
        years={filters.years.map(String)}
        types={filters.types}
      />
    </div>
  );
}
