import type { Metadata } from "next";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: "Page not found — Exam Engineer" };

// No drawing here: Next.js sends this page along with every other page of the site.
export default function NotFound() {
  return (
    <div className="space-y-8">
      <PageHeader title="This page does not exist">
        The address may be mistyped, or the page has moved.
      </PageHeader>
      <EmptyState title="Find your way back" body="Every paper is under its exam." exams />
    </div>
  );
}
