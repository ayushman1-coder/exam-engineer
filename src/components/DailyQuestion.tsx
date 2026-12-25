"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { AdvancedPublicQuestion, AdvancedResult } from "@/lib/advanced-types";
import { apiSend } from "@/lib/client-api";
import { dayKey, logAnswers } from "@/lib/day-log";
import { subjectLabel } from "@/lib/labels";
import { MathText } from "./MathText";

const KEY = "exam-engineer-daily";
type Saved = { day: string; option: string; result: AdvancedResult };

function dayNumber() {
  const d = new Date();
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);
}

/** One real question a day, answered on the home page. */
export function DailyQuestion({ ids }: { ids: string[] }) {
  const [question, setQuestion] = useState<AdvancedPublicQuestion | null>(null);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [showSolution, setShowSolution] = useState(false);

  useEffect(() => {
    const id = ids[dayNumber() % ids.length]!;
    try {
      const last = JSON.parse(localStorage.getItem(KEY) || "null") as Saved | null;
      if (last?.day === dayKey()) setSaved(last);
    } catch {
      /* storage is blocked: the question can still be answered */
    }
    apiSend<{ questions: AdvancedPublicQuestion[] }>("/api/custom/questions", "POST", { ids: [id] })
      .then((d) => {
        setQuestion(d.questions[0] || null);
        setState(d.questions[0] ? "ready" : "failed");
      })
      .catch(() => setState("failed"));
  }, [ids]);

  async function answer(option: string) {
    if (!question || saved || picked) return;
    setPicked(option);
    try {
      const { result } = await apiSend<{ result: AdvancedResult }>("/api/custom/check", "POST", {
        questionId: question.id,
        response: { options: [option] },
      });
      const next = { day: dayKey(), option, result };
      setSaved(next);
      logAnswers(1);
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      setPicked(null);
    }
  }

  if (state === "failed") return null;
  if (!question) {
    return (
      <div role="status" className="space-y-3">
        <span className="sr-only">Loading today’s question</span>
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
    <section data-tone={question.subject} aria-label="Today’s question">
      <h2 className="font-hand text-2xl font-normal text-tone">Today’s question: {subjectLabel(question.subject)}</h2>
      <div className="mt-2 overflow-x-auto text-xl leading-9">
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
              <span className="min-w-0 overflow-x-auto">
                <MathText latex={o.text || ""} />
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-muted">{question.source}</p>
      {saved ? (
        <div className="mt-3" aria-live="polite">
          <p className={`text-lg font-bold ${saved.result.outcome === "correct" ? "text-ok" : "text-danger"}`}>
            {saved.result.outcome === "correct" ? "Correct. A new one comes tomorrow." : `Not this time. The answer is ${right.join(" or ")}.`}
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
            <div className="mt-2 overflow-x-auto leading-7">
              <MathText latex={saved.result.solution} />
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
