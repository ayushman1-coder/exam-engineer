"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Dialog } from "@/components/ui/Dialog";
import { ModeChoice } from "@/components/PaperPage";
import { PracticeLink } from "@/components/PracticeStart";
import { loadSummary, loadTest, type TestState } from "@/lib/advanced-progress";
import { enterFullscreenIfWanted } from "@/lib/fullscreen";
import { durationText } from "@/lib/duration";

type PaperFacts = { id: string; questions: number; marks: number; durationSeconds: number };

/** Practice and test buttons. Both ask first when they start something new. */
export function TestLauncher({
  info,
  base = "/advanced",
  rules,
  solutions,
}: {
  info: PaperFacts;
  /** Where the paper's pages are: /advanced, /neet, /bitsat or /nda. */
  base?: string;
  /** Marking rules for the instructions. JEE Advanced's are used when left out. */
  rules?: string[];
  /** False while the paper has answers but no worked solutions. */
  solutions?: boolean;
}) {
  const router = useRouter();
  const [saved, setSaved] = useState<TestState | null>(null);
  const [open, setOpen] = useState(false);
  const [practised, setPractised] = useState(false);
  useEffect(() => {
    setSaved(loadTest(info.id));
    setPractised(Boolean(loadSummary(info.id).checked));
  }, [info.id]);
  const openTest = () => {
    enterFullscreenIfWanted();
    router.push(`${base}/${info.id}/test`);
  };
  return (
    <>
      <ModeChoice
        solutions={solutions}
        practice={
          <PracticeLink
            href={`${base}/${info.id}/practice`}
            paperId={info.id}
            facts={`${info.questions} questions, ${info.marks} marks`}
            className="btn btn-primary"
          >
            {practised ? "Continue practice" : "Start practice"}
          </PracticeLink>
        }
        test={
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => (saved ? openTest() : setOpen(true))}
          >
            {saved?.submitted ? "See your result" : saved ? "Continue test" : "Start test"}
          </button>
        }
      />
      <Dialog open={open} onClose={() => setOpen(false)} title="Before you start">
        <ul className="mt-4 list-disc space-y-2 pl-5">
          <li>
            {info.questions} questions, {info.marks} marks, {durationText(info.durationSeconds)}.
          </li>
          {(
            rules || [
              "The marks for a correct and a wrong answer are written above each question. They can change from section to section.",
            ]
          ).map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
          <li>Your answer is saved as soon as you choose it. Use Clear answer to leave a question blank.</li>
          <li>The timer keeps running if you close the page. The test is submitted when the time ends.</li>
        </ul>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={openTest}>
            Start test
          </button>
        </div>
      </Dialog>
    </>
  );
}
