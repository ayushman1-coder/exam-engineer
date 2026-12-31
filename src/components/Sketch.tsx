import type { Drawable } from "roughjs/bin/core";
import { chapterDrawing } from "@/lib/chapter-drawing";
import { drawChapter } from "./drawings/chapters";
import { C, arrow, curve, gen, o, shade } from "./drawings/chalk";

/**
 * Chalk drawings of the things students draw all year.
 * Server components only: the browser receives plain SVG paths.
 */
type Label = [x: number, y: number, text: string, size?: number];
type Drawing = { shapes: Drawable[]; labels?: Label[] };

const DRAWINGS: Record<string, () => Drawing> = {
  /** Convex lens: object beyond 2F, real inverted image. */
  lens: () => ({
    shapes: [
      gen.line(6, 110, 334, 110, o(C.faint, 1, { strokeWidth: 1.5 })),
      gen.path("M170 28 Q196 110 170 192 Q144 110 170 28 Z", o(C.blue, 2, shade("var(--physics)", 13))),
      ...arrow(40, 110, 40, 54, C.yellow, 3),
      gen.linearPath([[40, 54], [170, 54], [300, 168]], o(C.orange, 5)),
      gen.linearPath([[40, 54], [170, 110], [300, 166]], o(C.orange, 6)),
      ...arrow(283, 110, 283, 156, C.pink, 7),
    ],
    labels: [[104, 130, "F"], [48, 130, "2F"], [230, 102, "F"], [290, 102, "2F"]],
  }),
  /** Phenol, and a flask at the boil. */
  flask: () => {
    const hex = (cx: number, cy: number, r: number) =>
      Array.from({ length: 6 }, (_, i) => [cx + r * Math.sin((i * Math.PI) / 3), cy - r * Math.cos((i * Math.PI) / 3)] as [number, number]);
    const h = hex(84, 128, 46);
    const inner = hex(84, 128, 35);
    return {
      shapes: [
        gen.polygon(h, o(C.pink, 11)),
        ...[0, 2, 4].map((i) => gen.line(...inner[i]!, ...inner[i + 1]!, o(C.pink, 12 + i))),
        gen.line(84, 82, 84, 54, o(C.pink, 19)),
        gen.path("M224 34 L224 92 L178 180 Q174 196 192 196 L290 196 Q308 196 304 180 L258 92 L258 34", o(C.chalk, 20)),
        gen.path("M199 142 L283 142 L302 180 Q306 194 290 194 L192 194 Q176 194 180 180 Z", o(C.teal, 21, shade("var(--neet)", 8))),
        gen.line(216, 34, 266, 34, o(C.chalk, 22)),
        gen.circle(236, 120, 11, o(C.teal, 23)),
        gen.circle(250, 96, 8, o(C.teal, 24)),
        gen.circle(238, 72, 13, o(C.teal, 25)),
      ],
      labels: [[74, 46, "OH", 22]],
    };
  },
  /** Area under a parabola, with a tangent. */
  curve: () => {
    const f = (x: number) => 40 + ((x - 170) * (x - 170)) / 120;
    const area: [number, number][] = [[108, 180], ...curve(f, 108, 230, 8), [228, 180]];
    return {
      shapes: [
        ...arrow(22, 180, 326, 180, C.faint, 31),
        ...arrow(60, 206, 60, 14, C.faint, 33),
        gen.polygon(area, o("transparent", 35, { ...shade("var(--mathematics)", 9), stroke: "none" })),
        gen.curve(curve(f, 52, 292, 12), o(C.orange, 36, { strokeWidth: 2.8 })),
        gen.line(180, 24, 312, 134, o(C.yellow, 37)),
        gen.circle(236, 71, 9, o(C.yellow, 38, { fill: "var(--main)", fillStyle: "solid" })),
        gen.line(108, 72, 108, 180, o(C.chalk, 39, { strokeLineDash: [6, 6] })),
        gen.line(228, 68, 228, 180, o(C.chalk, 40, { strokeLineDash: [6, 6] })),
      ],
      labels: [[103, 202, "a"], [223, 202, "b"], [316, 202, "x"], [38, 26, "y"], [146, 144, "∫ y dx", 22]],
    };
  },
  /** DNA. */
  helix: () => {
    const y1 = (x: number) => 110 + 58 * Math.sin((x - 20) / 32);
    const y2 = (x: number) => 110 - 58 * Math.sin((x - 20) / 32);
    const colours = [C.yellow, C.pink, C.blue, C.orange];
    const rungs = [];
    for (let x = 34, i = 0; x <= 316; x += 17, i++) {
      if (Math.abs(y1(x) - y2(x)) > 26) rungs.push(gen.line(x, y1(x), x, y2(x), o(colours[i % 4]!, 50 + i, { strokeWidth: 2 })));
    }
    return {
      shapes: [
        ...rungs,
        gen.curve(curve(y1, 14, 330, 9), o(C.green, 47, { strokeWidth: 3.4, roughness: 0.8 })),
        gen.curve(curve(y2, 14, 330, 9), o(C.teal, 48, { strokeWidth: 3.4, roughness: 0.8 })),
      ],
    };
  },
  /** Two blocks, an inclined plane and a pulley. */
  incline: () => ({
    shapes: [
      gen.polygon([[20, 192], [236, 192], [236, 74]], o(C.chalk, 61, shade("var(--border)", 12))),
      gen.polygon([[96, 150], [140, 126], [122, 93], [78, 117]], o(C.orange, 62, shade("var(--advanced)", 8))),
      gen.circle(252, 60, 36, o(C.blue, 63)),
      gen.circle(252, 60, 7, o(C.blue, 64)),
      gen.line(131, 109, 243, 44, o(C.yellow, 65)),
      gen.line(270, 62, 270, 128, o(C.yellow, 66)),
      gen.rectangle(250, 128, 42, 42, o(C.pink, 67, shade("var(--chemistry)", 8))),
      ...arrow(312, 118, 312, 172, C.chalk, 68),
    ],
    labels: [[66, 184, "θ"], [102, 86, "m₁", 18], [262, 192, "m₂", 18], [320, 150, "a"]],
  }),
  /** Three exams that overlap. */
  mix: () => ({
    shapes: [
      gen.circle(126, 84, 128, o(C.yellow, 71, shade("var(--main)", 11))),
      gen.circle(214, 84, 128, o(C.orange, 72, { ...shade("var(--advanced)", 11), hachureAngle: 41 })),
      gen.circle(170, 150, 128, o(C.teal, 73, { ...shade("var(--neet)", 11), hachureAngle: 0 })),
    ],
    labels: [[12, 30, "JEE Main", 20], [254, 30, "Advanced", 20], [246, 206, "NEET", 20]],
  }),
  /** Stopwatch: 130 questions in three hours. */
  stopwatch: () => ({
    shapes: [
      gen.circle(170, 122, 164, o(C.chalk, 101, { strokeWidth: 2.8 })),
      gen.path("M170 122 L170 56 A66 66 0 0 1 227 155 Z", o(C.violet, 102, shade("var(--bitsat)", 8))),
      ...Array.from({ length: 12 }, (_, i) => {
        const [s, c] = [Math.sin((i * Math.PI) / 6), Math.cos((i * Math.PI) / 6)];
        return gen.line(170 + 68 * s, 122 - 68 * c, 170 + 75 * s, 122 - 75 * c, o(C.faint, 103 + i));
      }),
      gen.rectangle(158, 14, 24, 14, o(C.yellow, 116)),
      gen.line(170, 28, 170, 40, o(C.chalk, 117)),
      gen.line(228, 64, 241, 51, o(C.chalk, 118)),
      ...arrow(170, 122, 170, 62, C.yellow, 119),
      gen.circle(170, 122, 10, o(C.yellow, 121, { fill: "var(--main)", fillStyle: "solid" })),
    ],
  }),
  /** Compass for reading a map. */
  compass: () => ({
    shapes: [
      gen.circle(170, 108, 190, o(C.chalk, 131, { strokeWidth: 2.8 })),
      gen.circle(170, 108, 164, o(C.faint, 132, { strokeWidth: 1.5 })),
      ...Array.from({ length: 16 }, (_, i) => {
        const [s, c] = [Math.sin((i * Math.PI) / 8), Math.cos((i * Math.PI) / 8)];
        const inner = i % 4 ? 74 : 68;
        return gen.line(170 + inner * s, 108 - inner * c, 170 + 81 * s, 108 - 81 * c, o(C.faint, 133 + i));
      }),
      gen.polygon([[204, 58], [181, 115], [159, 101]], o(C.pink, 150, shade("var(--chemistry)", 6))),
      gen.polygon([[136, 158], [181, 115], [159, 101]], o(C.olive, 151, shade("var(--nda)", 9))),
      gen.circle(170, 108, 9, o(C.yellow, 152, { fill: "var(--main)", fillStyle: "solid" })),
    ],
    labels: [[163, 60, "N", 18]],
  }),
  /** Speed against time, going up. */
  graph: () => ({
    shapes: [
      ...arrow(34, 190, 326, 190, C.faint, 81),
      ...arrow(40, 200, 40, 16, C.faint, 83),
      ...[0, 1, 2, 3, 4].map((i) =>
        gen.rectangle(64 + i * 50, 160 - i * 24, 30, 30 + i * 24, o([C.blue, C.pink, C.orange, C.green, C.yellow][i]!, 85 + i, shade([C.blue, C.pink, C.orange, C.green, C.yellow][i]!, 7))),
      ),
      gen.curve([[58, 136], [118, 118], [170, 84], [224, 66], [290, 26]], o(C.chalk, 95, { strokeWidth: 2.6 })),
    ],
  }),
};

export type SketchName = "lens" | "flask" | "curve" | "helix" | "incline" | "mix" | "graph" | "stopwatch" | "compass";
export const SUBJECT_SKETCH: Record<string, SketchName> = {
  physics: "lens",
  chemistry: "flask",
  mathematics: "curve",
  biology: "helix",
};

function Slate({ shapes, labels = [], className }: Drawing & { className?: string }) {
  return (
    <svg viewBox="0 0 340 216" aria-hidden className={`sketch ${className || ""}`} fill="none" strokeLinecap="round" strokeLinejoin="round">
      {shapes.flatMap((shape, i) =>
        gen.toPaths(shape).map((p, n) => (
          <path
            key={`${i}-${n}`}
            d={p.d}
            stroke={p.stroke}
            strokeWidth={p.strokeWidth}
            style={{ "--n": i } as React.CSSProperties}
            pathLength={shape.options.strokeLineDash ? undefined : 1}
            fill={p.fill || "none"}
            strokeDasharray={shape.options.strokeLineDash?.join(" ")}
            // Shading is lighter than the outline, like the side of a chalk.
            opacity={n === 0 && shape.options.fill && shape.options.fillStyle === "hachure" ? 0.5 : undefined}
          />
        )),
      )}
      {labels.map(([x, y, text, size = 20]) => (
        <text key={text + x} x={x} y={y} fontSize={size}>
          {text}
        </text>
      ))}
    </svg>
  );
}

export function Sketch({ name, className }: { name: SketchName; className?: string }) {
  return <Slate {...DRAWINGS[name]!()} className={className} />;
}

/** The drawing of one chapter. It is drawn stroke by stroke when the page opens. */
export function ChapterSketch({ id, subject }: { id: string; subject: string }) {
  const key = chapterDrawing(id);
  if (!key) return <Sketch name={SUBJECT_SKETCH[subject] || "stopwatch"} />;
  return <Slate {...drawChapter(key)} className="sketch-draws" />;
}
