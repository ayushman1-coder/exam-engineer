"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { loadTest, type TestState } from "@/lib/advanced-progress";
import type { AdvancedPaperInfo } from "@/lib/advanced-types";

/** Practice and test buttons. The instructions come before a new test starts. */
export function TestLauncher({ info }: { info: AdvancedPaperInfo }) {
  const router = useRouter();
  const [saved, setSaved] = useState<TestState | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => setSaved(loadTest(info.id)), [info.id]);
  const testUrl = `/advanced/${info.id}/test`;
  return (
    <>
      <div className="flex flex-wrap gap-3">
        <Link href={`/advanced/${info.id}/practice`} className="btn btn-primary">
          Practice mode
        </Link>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => (saved ? router.push(testUrl) : setOpen(true))}
        >
          {saved?.submitted ? "See test result" : saved ? "Continue test" : "Test mode"}
        </button>
      </div>
      <p className="text-sm text-muted">
        In practice mode you check each answer and read its solution at once. Test mode gives you a timer
        and shows answers only after you submit.
      </p>
      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="panel max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl p-6" role="dialog" aria-modal="true">
            <h2 className="font-[family-name:var(--font-source-serif)] text-2xl font-semibold">Test instructions</h2>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-sm">
              <li>
                {info.questions} questions, {info.marks} marks, {info.durationSeconds / 3600} hours.
              </li>
              <li>The marks for a correct and a wrong answer are written above each question. They can change from section to section.</li>
              <li>Your answer is saved as soon as you choose it. Use Clear answer to leave a question blank.</li>
              <li>The timer keeps running if you close the page. The test is submitted when the time ends.</li>
            </ul>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
                Cancel
              </button>
              <button type="button" className="btn btn-primary" onClick={() => router.push(testUrl)}>
                Start test
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
