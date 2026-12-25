"use client";

import { AttemptRows } from "@/components/AttemptRows";
import { EmptyState } from "@/components/EmptyState";
import { Loading } from "@/components/ui/Loading";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTabs } from "@/components/ui/SectionTabs";
import { useAttempts } from "@/lib/use-attempts";

export default function HistoryPage() {
  const attempts = useAttempts();
  return (
    <div className="space-y-6">
      <PageHeader title="History">
        Your JEE Main papers, chapter sets and custom tests, newest first. JEE Advanced and NEET scores are on each
        paper&apos;s page.
      </PageHeader>
      <SectionTabs set="progress" active="/history" />
      {!attempts ? (
        <Loading label="Loading history" />
      ) : attempts.length ? (
        <AttemptRows attempts={attempts} />
      ) : (
        <EmptyState
          title="No attempts yet"
          body="Every set you start is listed here with its score, so you can open it again."
          action={{ href: "/years", label: "Choose a JEE Main paper" }}
        />
      )}
    </div>
  );
}
