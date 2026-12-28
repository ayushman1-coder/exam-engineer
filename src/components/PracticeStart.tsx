"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { loadSummary } from "@/lib/advanced-progress";
import { enterFullscreenIfWanted } from "@/lib/fullscreen";
import { Dialog } from "./ui/Dialog";

/** Asked before a new practice starts, as "Before you start" is for a test. */
export function PracticeDialog({
  open,
  onClose,
  onStart,
  facts,
  written = false,
  busy = false,
}: {
  open: boolean;
  onClose: () => void;
  onStart: () => void;
  /** What is about to open, such as "130 questions, 390 marks". */
  facts: string;
  /** Written questions with model answers: there is nothing to check. */
  written?: boolean;
  busy?: boolean;
}) {
  return (
    <Dialog open={open} onClose={onClose} title="Ready to practise?">
      <ul className="mt-4 list-disc space-y-2 pl-5">
        <li>{facts}.</li>
        <li>There is no timer, so take as long as you need.</li>
        {written ? (
          <li>Try each question yourself before you read its model answer.</li>
        ) : (
          <>
            <li>Choose an answer and press Check answer. You then see if it is right, with the solution.</li>
            <li>Your progress is saved in this browser. You can stop at any time and continue later.</li>
          </>
        )}
      </ul>
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          Not now
        </button>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={onStart}>
          Start practice
        </button>
      </div>
    </Dialog>
  );
}

/** A link to a paper's practice page. It asks first, unless practice on that paper has already begun. */
export function PracticeLink({
  href,
  paperId,
  facts,
  written,
  className,
  children,
}: {
  href: string;
  paperId: string;
  facts: string;
  written?: boolean;
  className: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Link
        href={href}
        className={className}
        onClick={(e) => {
          // A new tab or window opens the page itself, as with any link.
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
          if (loadSummary(paperId).checked) return enterFullscreenIfWanted();
          e.preventDefault();
          setOpen(true);
        }}
      >
        {children}
      </Link>
      <PracticeDialog
        open={open}
        onClose={() => setOpen(false)}
        onStart={() => {
          enterFullscreenIfWanted();
          router.push(href);
        }}
        facts={facts}
        written={written}
      />
    </>
  );
}
