"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";
import { QuestionPreview } from "@/components/QuestionPreview";
import { Loading } from "@/components/ui/Loading";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTabs } from "@/components/ui/SectionTabs";
import { useBookmarks } from "@/lib/use-bookmarks";

export default function BookmarksPage() {
  const { items, remove } = useBookmarks();
  return (
    <div className="space-y-6">
      <PageHeader title="Bookmarks">JEE Main questions you saved while practising.</PageHeader>
      <SectionTabs set="progress" active="/bookmarks" />
      {!items ? (
        <Loading label="Loading bookmarks" />
      ) : items.length ? (
        <>
          <Link href="/revision" className="btn btn-primary">
            Practise these questions
          </Link>
          <ul className="space-y-3">
            {items.map((q) => (
              <QuestionPreview key={q.id} question={q}>
                <button type="button" className="btn btn-ghost btn-icon -mt-2 -mr-2" aria-label="Remove bookmark" onClick={() => remove(q)}>
                  <X aria-hidden size={20} />
                </button>
              </QuestionPreview>
            ))}
          </ul>
        </>
      ) : (
        <EmptyState
          title="No bookmarks yet"
          body="Press the bookmark button beside any JEE Main question to keep it here."
          action={{ href: "/chapters", label: "Practise a chapter" }}
        />
      )}
    </div>
  );
}
