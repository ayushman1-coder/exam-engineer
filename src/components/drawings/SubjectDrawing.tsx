"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useDayPart } from "@/lib/day-part";
import { setMoving, useMoving } from "./motion";

export function MotionButton() {
  const moving = useMoving();
  const Icon = moving ? Pause : Play;
  return (
    <button type="button" className="btn btn-ghost" onClick={() => setMoving(!moving)}>
      <Icon aria-hidden size={18} />
      {moving ? "Pause drawings" : "Play drawings"}
    </button>
  );
}

const load = () => import("./ScenePlayer");
type PlayerType = Awaited<ReturnType<typeof load>>["ScenePlayer"];

/** The drawing for this subject and time of day. `children` is a still drawing, shown until the scenes arrive. */
export function SubjectDrawing({ subject, className, children }: { subject: string; className: string; children: ReactNode }) {
  const part = useDayPart();
  const [Player, setPlayer] = useState<PlayerType | null>(null);

  useEffect(() => {
    let current = true;
    load()
      .then((m) => current && setPlayer(() => m.ScenePlayer))
      .catch(() => {
        /* offline: the still drawing stays */
      });
    return () => {
      current = false;
    };
  }, []);

  if (Player && part) return <Player subject={subject} part={part} className={className} />;
  return (
    <>
      {children}
      <p className="mt-2 min-h-12" />
    </>
  );
}
