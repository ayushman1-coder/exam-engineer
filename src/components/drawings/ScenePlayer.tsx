"use client";

import { useEffect, useRef, useState } from "react";
import type { DayPart } from "@/lib/day-part";
import { gen } from "./chalk";
import { useMoving } from "./motion";
import { SCENES, type Frame, type Scene } from "./scenes";

const flat = (frame: Frame) =>
  frame.shapes.flatMap((mark) => {
    const [shape, opacity] = "opacity" in mark ? [mark.shape, mark.opacity] : [mark, 1];
    return gen.toPaths(shape).map((p, n) => ({
      ...p,
      dash: shape.options.strokeLineDash?.join(" "),
      opacity: n === 0 && shape.options.fill && shape.options.fillStyle === "hachure" ? opacity * 0.5 : opacity,
    }));
  });

function Marks({ frame }: { frame: Frame }) {
  return (
    <>
      {flat(frame).map((p, i) => (
        <path key={i} d={p.d} stroke={p.stroke} strokeWidth={p.strokeWidth} fill={p.fill || "none"} strokeDasharray={p.dash} opacity={p.opacity} />
      ))}
      {(frame.labels || []).map((l, i) => (
        <text key={`t${i}`} x={l.x} y={l.y} fontSize={l.size ?? 20} opacity={l.opacity ?? 1}>
          {l.text}
        </text>
      ))}
    </>
  );
}

/** Plays one scene by changing the paths directly, without a React render for every frame. */
function Player({ scene, className }: { scene: Scene; className: string }) {
  const moving = useMoving();
  const svg = useRef<SVGSVGElement>(null);
  const layer = useRef<SVGGElement>(null);
  const time = useRef(scene.still);
  const [first] = useState(() => ({ fixed: scene.fixed(), moving: scene.moving(scene.still) }));

  useEffect(() => {
    if (!moving || !svg.current || !layer.current) return;
    const paths = [...layer.current.querySelectorAll("path")];
    const texts = [...layer.current.querySelectorAll("text")];
    // Touching an attribute costs a repaint, so only real changes are written.
    const set = (el: Element | undefined, name: string, value: string) => {
      if (el && el.getAttribute(name) !== value) el.setAttribute(name, value);
    };
    let frame = 0;
    let last = 0;
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      // 24 pictures a second, like a film, are enough for chalk and easier on a phone's battery.
      if (now - last < 40) return;
      const step = last ? Math.min(now - last, 100) : 0;
      last = now;
      time.current = (time.current + step / (scene.seconds * 1000)) % 1;
      const next = scene.moving(time.current);
      flat(next).forEach((p, i) => {
        set(paths[i], "opacity", String(p.opacity));
        if (p.opacity > 0) set(paths[i], "d", p.d);
      });
      next.labels?.forEach((l, i) => {
        const el = texts[i];
        set(el, "x", String(l.x));
        set(el, "y", String(l.y));
        set(el, "opacity", String(l.opacity ?? 1));
        if (el && el.textContent !== l.text) el.textContent = l.text;
      });
    };
    // Only while the drawing is on the screen.
    const seen = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      last = 0;
      if (entry?.isIntersecting) frame = requestAnimationFrame(draw);
    });
    seen.observe(svg.current);
    return () => {
      seen.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [moving, scene]);

  return (
    <svg ref={svg} viewBox="0 0 340 216" aria-hidden className={`sketch ${className}`} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <Marks frame={first.fixed} />
      <g ref={layer}>
        <Marks frame={first.moving} />
      </g>
    </svg>
  );
}

export function ScenePlayer({ subject, part, className }: { subject: string; part: DayPart; className: string }) {
  const scene = SCENES[subject]![part];
  return (
    <>
      <Player key={part} scene={scene} className={className} />
      <p className="mt-2 min-h-12 text-center font-hand leading-6">{scene.caption}</p>
    </>
  );
}
