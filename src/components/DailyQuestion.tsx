"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { AdvancedPublicQuestion, AdvancedResult } from "@/lib/advanced-types";
import { apiSend } from "@/lib/client-api";
import { logAnswers } from "@/lib/day-log";
import { questionSlot, useQuestionSlot } from "@/lib/day-part";
import { subjectLabel } from "@/lib/labels";
import { MathText } from "./MathText";

/** Remembers only that this question was counted for the practice days, never the answer. */
const KEY = "exam-engineer-daily";
const NAMES = ["This morning’s question", "This afternoon’s question", "This evening’s question"];
const NEXT = ["this afternoon", "this evening", "tomorrow morning"];
type Answered = { option: string; result: AdvancedResult };

/** A real question for the morning, the afternoon and the evening. A reload clears the answer. */
export function DailyQuestion({ ids }: { ids: string[] }) {
  const slot = useQuestionSlot();
  return <SlotQuestion key={slot} ids={ids} />;
}

function SlotQuestion({ ids }: { ids: string[] }) {
  const [now] = useState(() => questionSlot());
  const [question, setQuestion] = useState<AdvancedPublicQuestion | null>(null);
  const [saved, setSaved] = useState<Answered | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [showSolution, setShowSolution] = useState(false);
  const [tries, setTries] = useState(0);
  const [unsent, setUnsent] = useState(false);

  useEffect(() => {
    // Three questions for each day. Their order turns, so that a time of day does not always get the same subject.
    const id = ids[(now.day * 3 + ((now.slot + now.day) % 3)) % ids.length]!;
    let current = true;
    apiSend<{ questions: AdvancedPublicQuestion[] }>("/api/custom/questions", "POST", { ids: [id] })
      .then((d) => {
        if (!current) return;
        setQuestion(d.questions[0] || null);
        setState(d.questions[0] ? "ready" : "failed");
      })
      .catch(() => current && setState("failed"));
    return () => {
      current = false;
    };
  }, [ids, now, tries]);

  async function answer(option: string) {
    if (!question || saved || picked) return;
    setPicked(option);
    setUnsent(false);
    try {
      const { result } = await apiSend<{ result: AdvancedResult }>("/api/custom/check", "POST", {
        questionId: question.id,
        response: { options: [option] },
      });
      setSaved({ option, result });
    } catch {
      setPicked(null);
      setUnsent(true);
      return;
    }
    try {
      if (localStorage.getItem(KEY) === now.key) return;
      localStorage.setItem(KEY, now.key);
      logAnswers(1);
    } catch {
      /* storage is blocked: practice days are not counted */
    }
  }

  if (state === "failed") {
    return (
      <section aria-label={NAMES[now.slot]}>
        <h2 className="chalk text-[1.625rem] leading-tight text-[var(--main)]">{NAMES[now.slot]}</h2>
        <p className="mt-2 max-w-[44ch] text-lg">The question did not load. Check your internet connection, then try again.</p>
        <button
          type="button"
          className="btn btn-secondary mt-5"
          onClick={() => {
            setState("loading");
            setTries((n) => n + 1);
          }}
        >
          Try again
        </button>
      </section>
    );
  }
  if (!question) {
    return (
      <div role="status" className="space-y-3">
        <span className="sr-only">Loading the question</span>
        <div className="skeleton h-6 w-40" />
        <div className="skeleton h-20" />
        <div className="grid grid-cols-2 gap-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-14" />
          ))}
        </div>
      </div>
    );
  }

  const right = saved?.result.answer.options?.flat() || [];
  const chosen = saved?.option || picked;
  return (
    <section data-tone={question.subject} aria-label={NAMES[now.slot]}>
      <h2 className="chalk text-[1.625rem] leading-tight text-tone">{NAMES[now.slot]}: {subjectLabel(question.subject)}</h2>
      <div className="mt-2 scroll-x text-xl leading-9">
        <MathText latex={question.stem} />
      </div>
      <div role="radiogroup" aria-label="Choose one option" className="mt-4 grid gap-2 sm:grid-cols-2">
        {question.options.map((o) => {
          const look = saved ? (right.includes(o.key) ? "good" : chosen === o.key ? "bad" : undefined) : chosen === o.key ? "on" : undefined;
          return (
            <button
              key={o.key}
              type="button"
              role="radio"
              aria-checked={chosen === o.key}
              disabled={Boolean(chosen)}
              className="option items-center"
              data-state={look}
              onClick={() => answer(o.key)}
            >
              <span className="bubble" data-state={look}>
                {o.key}
              </span>
              <span className="min-w-0 scroll-x">
                <MathText latex={o.text || ""} />
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-sm text-muted">{question.source}</p>
      {unsent ? (
        <p role="alert" className="mt-2 font-semibold text-danger">
          Your answer was not checked. Check your internet connection and choose it again.
        </p>
      ) : null}
      {saved ? (
        <div className="mt-3" aria-live="polite">
          <p className={`text-lg font-bold ${saved.result.outcome === "correct" ? "text-ok" : "text-danger"}`}>
            {saved.result.outcome === "correct" ? "Correct." : `Not this time. The answer is ${right.join(" or ")}.`} A new
            question comes {NEXT[now.slot]}.
          </p>
          <div className="mt-2 flex flex-wrap gap-x-5">
            <button type="button" className="link min-h-11" aria-expanded={showSolution} onClick={() => setShowSolution((v) => !v)}>
              {showSolution ? "Hide solution" : "Show solution"}
            </button>
            <Link href={`/chapters?subject=${question.subject}`} className="link content-center">
              More {subjectLabel(question.subject)}
            </Link>
          </div>
          {showSolution ? (
            <div className="mt-2 scroll-x leading-7">
              <MathText latex={saved.result.solution} />
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
