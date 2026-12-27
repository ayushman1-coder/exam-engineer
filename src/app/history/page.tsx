"use client";

import { useEffect, useState } from "react";
import { AttemptRows } from "@/components/AttemptRows";
import { CustomSetRows } from "@/components/CustomSetRows";
import { EmptyState } from "@/components/EmptyState";
import { Loading } from "@/components/ui/Loading";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTabs } from "@/components/ui/SectionTabs";
import { loadCustomSets, type CustomSet } from "@/lib/custom-sets";
import { useAttempts } from "@/lib/use-attempts";

export default function HistoryPage() {
  const attempts = useAttempts();
  const [sets, setSets] = useState<CustomSet[]>([]);
  useEffect(() => setSets(loadCustomSets()), []);
  return (
    <div className="space-y-6">
      <PageHeader title="History">
        Your JEE Main sets and custom tests, newest first. JEE Advanced, NEET, BITSAT and NDA paper scores are on each paper&apos;s
        page.
      </PageHeader>
      <SectionTabs set="progress" active="/history" />
      {!attempts ? (
        <Loading label="Loading history" />
      ) : attempts.length || sets.length ? (
        <div className="space-y-8">
          {sets.length ? (
            <section>
              <h2 className="mb-3">Custom tests with JEE Advanced, NEET, BITSAT or NDA</h2>
              <CustomSetRows sets={sets} />
            </section>
          ) : null}
          {attempts.length ? (
            <section>
              <h2 className="mb-3">JEE Main</h2>
              <AttemptRows attempts={attempts} />
            </section>
          ) : null}
        </div>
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
