import rough from "roughjs";
import type { Drawable, Options } from "roughjs/bin/core";

/** Chalk lines from rough.js. A fixed seed keeps a line the same every time it is drawn. */
export const gen = rough.generator();
export const C = {
  chalk: "var(--fg)",
  faint: "var(--muted)",
  yellow: "var(--main)",
  blue: "var(--physics)",
  pink: "var(--chemistry)",
  orange: "var(--mathematics)",
  green: "var(--biology)",
  teal: "var(--neet)",
  violet: "var(--bitsat)",
  olive: "var(--nda)",
};

export const o = (stroke: string, seed: number, more: Options = {}): Options => ({
  stroke,
  seed,
  strokeWidth: 2.2,
  roughness: 1.1,
  bowing: 1,
  ...more,
});
export const shade = (fill: string, gap = 9): Options => ({ fill, fillStyle: "hachure", hachureGap: gap, fillWeight: 1.4 });

export function arrow(x1: number, y1: number, x2: number, y2: number, stroke: string, seed: number): Drawable[] {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const head = (d: number) => [x2 - 11 * Math.cos(a + d), y2 - 11 * Math.sin(a + d)] as const;
  const [h1, h2] = [head(0.45), head(-0.45)];
  return [
    gen.line(x1, y1, x2, y2, o(stroke, seed)),
    gen.linearPath([[...h1], [x2, y2], [...h2]], o(stroke, seed + 1, { roughness: 0.6 })),
  ];
}

export const curve = (f: (x: number) => number, from: number, to: number, step = 8) => {
  const points: [number, number][] = [];
  for (let x = from; x <= to; x += step) points.push([x, f(x)]);
  return points;
};
