"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";
import { QuestionPreview } from "@/components/QuestionPreview";
import { Loading } from "@/components/ui/Loading";
import { useBookmarks } from "@/lib/use-bookmarks";

export function BookmarksView() {
  const { items, remove } = useBookmarks();
  return (
    <div className="space-y-6">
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
          body="Press the bookmark button beside any question to keep it here. Choose an exam to begin."
          exams
        />
      )}
    </div>
  );
}
