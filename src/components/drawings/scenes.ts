import type { Drawable } from "roughjs/bin/core";
import type { DayPart } from "@/lib/day-part";
import { C, arrow, curve, gen, o, shade } from "./chalk";

/**
 * Short looping drawings for the home page: one for each subject and time of day.
 * `fixed` is drawn once. `moving` is drawn again for every frame, with t from 0 to 1,
 * and must return the same number of shapes and labels each time.
 */
export type Mark = Drawable | { shape: Drawable; opacity: number };
export type Label = { x: number; y: number; text: string; size?: number; opacity?: number };
export type Frame = { shapes: Mark[]; labels?: Label[] };
export type Scene = {
  caption: string;
  seconds: number;
  /** The moment shown when motion is off. */
  still: number;
  fixed: () => Frame;
  moving: (t: number) => Frame;
};

type P = [number, number];
const TAU = Math.PI * 2;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
/** 0 before `from`, 1 after `to`, soft in between. */
const ease = (t: number, from: number, to: number) => {
  const x = clamp((t - from) / (to - from));
  return x * x * (3 - 2 * x);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** There and back again, without a jump at the loop. */
const swing = (t: number) => (1 - Math.cos(t * TAU)) / 2;
const show = (shape: Drawable, opacity: number): Mark => ({ shape, opacity });
const smooth = (stroke: string, seed: number, w = 2.4) => o(stroke, seed, { strokeWidth: w, roughness: 0.4, bowing: 0.4 });
const solid = (stroke: string, seed: number) => o(stroke, seed, { fill: stroke, fillStyle: "solid", roughness: 0.5 });
const dashed = (stroke: string, seed: number) => o(stroke, seed, { strokeLineDash: [6, 6], strokeWidth: 1.8, disableMultiStroke: true });
/** A curve with a fixed number of points, so that every frame has the same shape. */
const trace = (f: (k: number) => P, from: number, to: number, n = 40): P[] =>
  Array.from({ length: n + 1 }, (_, i) => f(mix(from, to, i / n)));

/* ---------- Physics ---------- */

const lens: Scene = {
  caption: "Move the object closer and the image grows",
  seconds: 7,
  still: 0.12,
  fixed: () => ({
    shapes: [
      gen.line(4, 110, 336, 110, o(C.faint, 1, { strokeWidth: 1.5 })),
      gen.path("M170 22 Q194 110 170 198 Q146 110 170 22 Z", o(C.blue, 2, shade("var(--physics)", 13))),
      ...[70, 120, 220, 270].map((x, i) => gen.line(x, 105, x, 115, o(C.faint, 8 + i, { strokeWidth: 1.5 }))),
    ],
    labels: [{ x: 60, y: 134, text: "2F" }, { x: 114, y: 134, text: "F" }, { x: 214, y: 98, text: "F" }, { x: 260, y: 98, text: "2F" }],
  }),
  moving: (t) => {
    const f = 50;
    const h = 40;
    const u = mix(150, 86, swing(t));
    const v = (u * f) / (u - f); // 1/v + 1/u = 1/f, with distances as lengths
    const size = (h * v) / u;
    const [ox, ix] = [170 - u, 170 + v];
    return {
      shapes: [
        ...arrow(ox, 110, ox, 110 - h, C.yellow, 3),
        gen.linearPath([[ox, 110 - h], [170, 110 - h], [ix, 110 + size]], smooth(C.orange, 5)),
        gen.linearPath([[ox, 110 - h], [170, 110], [ix, 110 + size]], smooth(C.orange, 6)),
        ...arrow(ix, 110, ix, 110 + size, C.pink, 7),
      ],
    };
  },
};

const ballAt = (k: number): P => [30 + 280 * k, 184 - 600 * k * (1 - k)];
const projectile: Scene = {
  caption: "Sideways speed stays the same, upward speed changes",
  seconds: 5,
  still: 0.25,
  fixed: () => ({
    shapes: [
      gen.line(6, 192, 334, 192, o(C.faint, 101)),
      gen.curve(trace(ballAt, 0, 1, 24), dashed(C.faint, 102)),
    ],
  }),
  moving: (t) => {
    const k = clamp(t / 0.86);
    const [x, y] = ballAt(k);
    const vy = -46 * (1 - 2 * k);
    // An arrow of no length has no direction.
    const tip = Math.abs(vy) < 3 ? (vy < 0 ? -3 : 3) : vy;
    const fade = 1 - ease(t, 0.86, 0.94);
    return {
      shapes: [
        ...arrow(x, y, x + 42, y, C.blue, 104).map((s) => show(s, fade)),
        ...arrow(x, y, x, y + tip, C.pink, 106).map((s) => show(s, Math.min(fade, clamp(Math.abs(vy) / 10)))),
        gen.circle(x, y, 17, solid(C.yellow, 103)),
      ],
      labels: [
        { x: x + 46, y: y + 6, text: "vₓ", size: 18, opacity: fade },
        { x: x - 24, y: y + tip + 4, text: "vᵧ", size: 18, opacity: Math.min(fade, clamp(Math.abs(vy) / 10)) },
      ],
    };
  },
};

const pendulum: Scene = {
  caption: "Height turns into speed, and back again",
  seconds: 3.2,
  still: 0.1,
  fixed: () => ({
    shapes: [
      gen.line(56, 20, 176, 20, o(C.chalk, 111, { strokeWidth: 3 })),
      ...[0, 1, 2, 3, 4].map((i) => gen.line(66 + i * 24, 20, 76 + i * 24, 10, o(C.faint, 112 + i, { strokeWidth: 1.6 }))),
      gen.line(116, 20, 116, 182, dashed(C.faint, 118)),
      gen.line(222, 180, 330, 180, o(C.faint, 119)),
    ],
    labels: [{ x: 232, y: 204, text: "PE" }, { x: 290, y: 204, text: "KE" }],
  }),
  moving: (t) => {
    const a = 0.56 * Math.cos(t * TAU);
    const [x, y] = [116 + 146 * Math.sin(a), 20 + 146 * Math.cos(a)];
    // For a small swing, potential energy goes with the square of the angle.
    const pe = Math.cos(t * TAU) ** 2;
    const bar = (left: number, part: number, colour: string, seed: number) =>
      gen.rectangle(left, 178 - 130 * part - 2, 32, 130 * part + 2, solid(colour, seed));
    return {
      shapes: [
        gen.line(116, 20, x, y, smooth(C.chalk, 120)),
        gen.circle(x, y, 32, solid(C.yellow, 121)),
        bar(228, pe, C.blue, 122),
        bar(286, 1 - pe, C.pink, 123),
      ],
    };
  },
};

const ORBIT = { a: 118, e: 0.52, cx: 170, cy: 108 };
const ORBIT_B = ORBIT.a * Math.sqrt(1 - ORBIT.e ** 2);
const SUN: P = [ORBIT.cx + ORBIT.a * ORBIT.e, ORBIT.cy];
/** Kepler's equation, M = E − e sin E, solved by Newton's method. */
function planetAt(t: number): P {
  const m = t * TAU;
  let e = m + ORBIT.e * Math.sin(m);
  for (let i = 0; i < 8; i++) e -= (e - ORBIT.e * Math.sin(e) - m) / (1 - ORBIT.e * Math.cos(e));
  return [ORBIT.cx + ORBIT.a * Math.cos(e), ORBIT.cy - ORBIT_B * Math.sin(e)];
}
const orbit: Scene = {
  caption: "Equal areas in equal times",
  seconds: 8,
  still: 0.16,
  fixed: () => ({
    shapes: [
      gen.ellipse(ORBIT.cx, ORBIT.cy, ORBIT.a * 2, ORBIT_B * 2, o(C.faint, 131, { strokeWidth: 1.6 })),
      gen.circle(...SUN, 34, solid(C.yellow, 132)),
      ...Array.from({ length: 8 }, (_, i) => {
        const d = (i * TAU) / 8;
        return gen.line(SUN[0] + 23 * Math.cos(d), SUN[1] + 23 * Math.sin(d), SUN[0] + 31 * Math.cos(d), SUN[1] + 31 * Math.sin(d), o(C.yellow, 133 + i));
      }),
    ],
  }),
  moving: (t) => ({
    shapes: [
      show(gen.polygon([SUN, ...trace(planetAt, t - 0.1, t, 14)], o(C.blue, 142, { fill: C.blue, fillStyle: "solid", roughness: 0.3, disableMultiStroke: true })), 0.35),
      gen.circle(...planetAt(t), 22, solid(C.blue, 143)),
    ],
  }),
};

/* ---------- Chemistry ---------- */

const boiling: Scene = {
  caption: "Vapour bubbles form inside a boiling liquid",
  seconds: 4,
  still: 0.4,
  fixed: () => ({
    shapes: [
      gen.path("M148 26 L148 86 L96 172 Q92 186 110 186 L230 186 Q248 186 244 172 L192 86 L192 26", o(C.chalk, 151)),
      gen.path("M126 124 L214 124 L241 172 Q245 184 230 184 L110 184 Q95 184 99 172 Z", o(C.teal, 152, shade("var(--neet)", 8))),
      gen.line(140, 26, 200, 26, o(C.chalk, 153)),
    ],
  }),
  moving: (t) => ({
    shapes: [
      ...[0, 1, 2, 3, 4, 5, 6].map((i) => {
        const k = (t + i / 7) % 1;
        const x = 124 + ((i * 53) % 92);
        // Bubbles grow on the way up, because the pressure falls, and break at the surface.
        const y = mix(176, 128, k);
        const inside = 170 + (x - 170) * mix(1, 0.72, k);
        return show(gen.circle(inside + 3 * Math.sin(k * 14 + i), y, mix(5, 15, k), smooth(C.teal, 160 + i, 2)), ease(k, 0, 0.12) * (1 - ease(k, 0.93, 1)));
      }),
      ...[0, 1, 2].map((i) => {
        const k = (t + i / 3) % 1;
        const x = 158 + i * 12;
        return show(gen.curve(trace((q) => [x + 5 * Math.sin(q * 6 + i * 2), 78 - k * 62 - q * 20], 0, 1, 6), smooth(C.faint, 170 + i, 2)), 0.8 * Math.sin(k * Math.PI));
      }),
      ...[0, 1, 2, 3, 4].map((i) => {
        const x = 130 + i * 20;
        const tall = 14 + 5 * Math.sin(t * TAU * 3 + i * 2.1);
        return gen.path(`M${x - 7} 212 Q${x - 6} ${206 - tall / 2} ${x} ${207 - tall} Q${x + 6} ${206 - tall / 2} ${x + 7} 212 Z`, solid(i % 2 ? C.yellow : C.orange, 180 + i));
      }),
    ],
  }),
};

const titration: Scene = {
  caption: "One last drop of base, and the acid turns pink",
  seconds: 7,
  still: 0.75,
  fixed: () => ({
    shapes: [
      gen.path("M158 4 L158 74 L166 84 L166 98 M182 4 L182 74 L174 84 L174 98", o(C.chalk, 191)),
      gen.line(154, 82, 186, 82, o(C.yellow, 192, { strokeWidth: 4 })),
      ...[0, 1, 2, 3, 4].map((i) => gen.line(158, 16 + i * 12, 166, 16 + i * 12, o(C.faint, 193 + i, { strokeWidth: 1.4 }))),
      gen.path("M154 116 L154 136 L108 194 Q102 206 118 206 L222 206 Q238 206 232 194 L186 136 L186 116", o(C.chalk, 199)),
    ],
    labels: [{ x: 196, y: 40, text: "NaOH", size: 19 }, { x: 246, y: 190, text: "HCl", size: 19 }],
  }),
  moving: (t) => {
    const level = 178 - 10 * ease(t, 0, 0.6);
    const half = 34 + (level - 152) * 0.79;
    const pool = (colour: string, seed: number) =>
      gen.path(`M${170 - half} ${level} L${170 + half} ${level} L228 194 Q233 204 222 204 L118 204 Q107 204 112 194 Z`, o(colour, seed, { fill: colour, fillStyle: "solid", roughness: 0.5 }));
    const end = 1 - ease(t, 0.95, 1);
    const used = 8 + 40 * ease(t, 0, 0.6) * end;
    return {
      shapes: [
        show(gen.rectangle(160, used, 20, 74 - used, o(C.blue, 201, { fill: C.blue, fillStyle: "solid", roughness: 0.3 })), 0.35),
        show(pool(C.blue, 202), 0.22 * end),
        // The indicator changes colour all at once, at the end point.
        show(pool(C.pink, 203), 0.62 * ease(t, 0.6, 0.68) * end),
        ...[0, 1].map((i) => {
          const k = (t * 10 + i / 2) % 1;
          return show(gen.circle(170, mix(102, level, k * k), 7, solid(C.blue, 204 + i)), t < 0.6 ? 1 : 0);
        }),
      ],
      labels: [{ x: 14, y: 108, text: "pink!", size: 24, opacity: ease(t, 0.64, 0.72) * end }],
    };
  },
};

const SHELLS = [30, 58, 92];
const atom: Scene = {
  caption: "Light in, the electron jumps up. Light out, it falls back",
  seconds: 7,
  still: 0.5,
  fixed: () => ({
    shapes: [
      gen.circle(170, 108, 24, solid(C.pink, 211)),
      ...SHELLS.map((r, i) => gen.circle(170, 108, r * 2, o(C.faint, 212 + i, { strokeWidth: 1.5, disableMultiStroke: true }))),
    ],
    labels: [{ x: 165, y: 115, text: "+", size: 20 }],
  }),
  moving: (t) => {
    const up = ease(t, 0.3, 0.36) - ease(t, 0.72, 0.78);
    const r = mix(SHELLS[0]!, SHELLS[2]!, up);
    const turn = t * TAU * 3;
    const [x, y] = [170 + r * Math.cos(turn), 108 - r * Math.sin(turn)];
    const at = (k: number): P => [170 + SHELLS[0]! * Math.cos(k * TAU * 3), 108 - SHELLS[0]! * Math.sin(k * TAU * 3)];
    const wave = (from: P, to: P, k: number, seed: number, on: number) => {
      const a = Math.atan2(to[1] - from[1], to[0] - from[0]);
      const [cx, cy] = [mix(from[0], to[0], k), mix(from[1], to[1], k)];
      return show(
        gen.curve(trace((q) => {
          const s = 7 * Math.sin(q * 20) * Math.cos((q - 0.5) * Math.PI);
          return [cx + (q - 0.5) * 48 * Math.cos(a) - s * Math.sin(a), cy + (q - 0.5) * 48 * Math.sin(a) + s * Math.cos(a)];
        }, 0, 1, 26), smooth(C.yellow, seed)),
        on,
      );
    };
    const goal = at(0.31);
    const start = at(0.77);
    const [a, b] = [clamp((t - 0.08) / 0.23), clamp((t - 0.76) / 0.2)];
    return {
      shapes: [
        wave([10, 40], goal, a, 216, ease(t, 0.08, 0.12) * (1 - ease(t, 0.29, 0.32))),
        wave(start, [330, 180], b, 217, ease(t, 0.76, 0.79) * (1 - ease(t, 0.92, 0.96))),
        gen.circle(x, y, 17, solid(C.blue, 218)),
      ],
      labels: [
        { x: 262, y: 34, text: "n = 3", size: 18, opacity: up },
        { x: 262, y: 34, text: "n = 1", size: 18, opacity: 1 - up },
      ],
    };
  },
};

const sn2: Scene = {
  caption: "SN2: attack from behind turns the molecule inside out",
  seconds: 6,
  still: 0.5,
  fixed: () => ({ shapes: [] }),
  moving: (t) => {
    const near = ease(t, 0.12, 0.5);
    const away = ease(t, 0.5, 0.85);
    // The three C–H bonds bend from one side to the other, like an umbrella in the wind.
    const lean = mix(-24, 24, ease(t, 0.34, 0.66));
    const [oh, br] = [mix(34, 116, near), mix(230, 306, away)];
    const c: P = [170, 108];
    const on = ease(t, 0, 0.05) * (1 - ease(t, 0.95, 1));
    const hydrogens: P[] = [[170 + lean, 48], [154 + lean, 156], [186 + lean, 164]];
    const making = ease(t, 0.42, 0.6);
    return {
      shapes: [
        ...hydrogens.map((h, i) => show(gen.line(c[0], c[1], h[0], h[1], smooth(C.chalk, 221 + i)), on)),
        show(gen.line(oh + 24, 108, 156, 108, smooth(C.blue, 225, 3)), on * making),
        show(gen.line(oh + 24, 108, 156, 108, dashed(C.blue, 226)), on * ease(t, 0.25, 0.4) * (1 - making)),
        show(gen.line(184, 108, br - 16, 108, smooth(C.orange, 227, 3)), on * (1 - making)),
        show(gen.line(184, 108, br - 16, 108, dashed(C.orange, 228)), on * making * (1 - ease(t, 0.62, 0.74))),
      ],
      labels: [
        { x: 163, y: 116, text: "C", size: 24, opacity: on },
        ...hydrogens.map(([x, y], i) => ({ x: x - 7 + lean * 0.1, y: i ? y + 18 : y - 5, text: "H", opacity: on })),
        { x: oh - 14, y: 116, text: "HO", size: 24, opacity: on },
        { x: oh - 22, y: 100, text: "−", size: 22, opacity: on * (1 - making) },
        { x: br - 12, y: 116, text: "Br", size: 24, opacity: on },
        { x: br + 16, y: 100, text: "−", size: 22, opacity: on * making },
      ],
    };
  },
};

/* ---------- Mathematics ---------- */

/** The top of the curve is at x = 170. */
const bowl = (x: number) => 40 + (x - 170) ** 2 / 118;
const tangent: Scene = {
  caption: "The slope is zero at the top of the curve",
  seconds: 7,
  still: 0.14,
  fixed: () => ({
    shapes: [
      ...arrow(16, 192, 328, 192, C.faint, 231),
      ...arrow(30, 206, 30, 10, C.faint, 233),
      gen.curve(curve(bowl, 46, 294, 12), o(C.orange, 235, { strokeWidth: 2.8 })),
    ],
    labels: [{ x: 318, y: 212, text: "x" }, { x: 10, y: 22, text: "y" }],
  }),
  moving: (t) => {
    const x = 170 - 84 * Math.cos(t * TAU);
    const y = bowl(x);
    const m = (x - 170) / 59; // on the screen, where y goes down
    const s = 56 / Math.sqrt(1 + m * m);
    const flat = Math.abs(m) < 0.09;
    const word = flat ? "dy/dx = 0" : m < 0 ? "dy/dx > 0" : "dy/dx < 0";
    return {
      shapes: [
        gen.line(x, y, x, 192, dashed(C.faint, 236)),
        gen.line(x - s, y - m * s, x + s, y + m * s, smooth(C.yellow, 237, 3)),
        gen.circle(x, y, 13, solid(C.yellow, 238)),
      ],
      labels: [{ x: 128, y: 213, text: word, size: 22 }],
    };
  },
};

const hill = (x: number) => 186 - 118 * Math.sin(((x - 50) / 250) * Math.PI) ** 0.8 - (x - 50) * 0.12;
const STEPS = [4, 8, 16, 32];
const riemann: Scene = {
  caption: "Thinner strips come closer to the true area",
  seconds: 8,
  still: 0.4,
  fixed: () => ({
    shapes: [
      ...arrow(16, 188, 328, 188, C.faint, 241),
      ...arrow(40, 204, 40, 12, C.faint, 243),
      gen.curve(trace((x) => [x, hill(x)], 50, 300, 24), o(C.orange, 245, { strokeWidth: 2.8 })),
    ],
  }),
  moving: (t) => {
    const at = Math.min(3, Math.floor(t * 4));
    const n = STEPS[at]!;
    const grow = ease(t * 4 - at, 0, 0.25);
    const w = 250 / n;
    // Always 32 strips: neighbours with the same height look like one wide strip.
    return {
      shapes: Array.from({ length: 32 }, (_, i) => {
        const strip = Math.floor(i / (32 / n));
        const top = hill(50 + (strip + 0.5) * w);
        const first = i % (32 / n) === 0;
        const h = (188 - top) * grow + 0.5;
        const left = 50 + strip * w;
        return show(
          gen.rectangle(left, 188 - h, first ? w : 0.5, h, o(C.orange, 250 + i, { fill: C.orange, fillStyle: "solid", roughness: 0.3, strokeWidth: 1.4, disableMultiStroke: true })),
          first ? 0.45 : 0,
        );
      }),
      labels: [{ x: 214, y: 34, text: `${n} strips`, size: 22 }],
    };
  },
};

const sine: Scene = {
  caption: "A point on the circle draws the sine wave",
  seconds: 6,
  still: 0.15,
  fixed: () => ({
    shapes: [
      gen.circle(74, 108, 108, o(C.blue, 291)),
      gen.line(8, 108, 332, 108, o(C.faint, 292, { strokeWidth: 1.5 })),
      gen.line(74, 42, 74, 174, o(C.faint, 293, { strokeWidth: 1.5 })),
    ],
    labels: [{ x: 262, y: 34, text: "sin θ", size: 22 }],
  }),
  moving: (t) => {
    const a = t * TAU;
    const [x, y] = [74 + 54 * Math.cos(a), 108 - 54 * Math.sin(a)];
    return {
      shapes: [
        gen.curve(trace((q) => [160 + q * 160, 108 - 54 * Math.sin(a - q * TAU)], 0, 1, 40), smooth(C.orange, 294, 3)),
        gen.line(x, y, 160, y, dashed(C.yellow, 295)),
        gen.line(74, 108, x, y, smooth(C.chalk, 296)),
        gen.line(x, 108, x, y, smooth(C.pink, 297, 3)),
        gen.circle(x, y, 13, solid(C.yellow, 298)),
        gen.circle(160, y, 9, solid(C.orange, 299)),
      ],
    };
  },
};

const ellipse: Scene = {
  caption: "Two threads, one total length: an ellipse",
  seconds: 7,
  still: 0.62,
  fixed: () => ({
    shapes: [
      gen.line(14, 96, 326, 96, o(C.faint, 301, { strokeWidth: 1.4 })),
      gen.circle(90, 96, 11, solid(C.pink, 302)),
      gen.circle(250, 96, 11, solid(C.pink, 303)),
    ],
    labels: [{ x: 76, y: 122, text: "F₁" }, { x: 242, y: 122, text: "F₂" }, { x: 98, y: 214, text: "PF₁ + PF₂ = 2a", size: 20 }],
  }),
  moving: (t) => {
    // Foci at ±80 and a = 126, so b = √(a² − c²).
    const b = Math.sqrt(126 ** 2 - 80 ** 2);
    const at = (k: number): P => [170 + 126 * Math.cos(k * TAU), 96 - b * Math.sin(k * TAU)];
    const drawn = Math.max(0.01, clamp(t / 0.88));
    const p = at(drawn);
    const on = 1 - ease(t, 0.94, 1);
    return {
      shapes: [
        show(gen.curve(trace(at, 0, drawn, 40), smooth(C.orange, 304, 3)), on),
        gen.line(90, 96, ...p, smooth(C.yellow, 305)),
        gen.line(250, 96, ...p, smooth(C.blue, 306)),
        gen.circle(...p, 13, solid(C.chalk, 307)),
      ],
    };
  },
};

/* ---------- Biology ---------- */

const helix: Scene = {
  caption: "The double helix of DNA, turning",
  seconds: 6,
  still: 0,
  fixed: () => ({ shapes: [] }),
  moving: (t) => {
    const colours = [C.yellow, C.pink, C.blue, C.orange];
    const angle = (x: number) => (x - 20) / 32 + t * TAU;
    const strand = (side: 1 | -1) => trace((x): P => [x, 108 + side * 58 * Math.sin(angle(x))], 14, 328, 36);
    return {
      shapes: [
        ...Array.from({ length: 17 }, (_, i) => {
          const x = 34 + i * 17;
          const s = 58 * Math.sin(angle(x));
          // A base pair seen from its end is short, and further from the light.
          return show(gen.line(x, 108 + s, x, 108 - s, smooth(colours[i % 4]!, 311 + i, 2.2)), 0.35 + 0.65 * Math.abs(Math.sin(angle(x))));
        }),
        gen.curve(strand(1), smooth(C.green, 330, 3.4)),
        gen.curve(strand(-1), smooth(C.teal, 331, 3.4)),
      ],
    };
  },
};

const mitosis: Scene = {
  caption: "One cell divides into two equal cells",
  seconds: 9,
  still: 0.5,
  fixed: () => ({ shapes: [] }),
  moving: (t) => {
    const line = ease(t, 0.12, 0.3); // chromosomes move to the middle
    const part = ease(t, 0.42, 0.66); // sister chromatids are pulled apart
    const pinch = ease(t, 0.6, 0.84); // the cell closes in the middle
    const on = ease(t, 0, 0.05) * (1 - ease(t, 0.94, 1));
    const half = mix(84, 118, ease(t, 0.42, 0.8));
    const waist = mix(80, 3, pinch);
    const bulge = mix(80, 66, pinch);
    const cell = `M${170 - half} 108 C${170 - half} ${108 - bulge * 1.25} ${170 - half * 0.32} ${108 - mix(bulge * 1.02, bulge * 1.25, pinch)} 170 ${108 - waist} C${170 + half * 0.32} ${108 - mix(bulge * 1.02, bulge * 1.25, pinch)} ${170 + half} ${108 - bulge * 1.25} ${170 + half} 108 C${170 + half} ${108 + bulge * 1.25} ${170 + half * 0.32} ${108 + mix(bulge * 1.02, bulge * 1.25, pinch)} 170 ${108 + waist} C${170 - half * 0.32} ${108 + mix(bulge * 1.02, bulge * 1.25, pinch)} ${170 - half} ${108 + bulge * 1.25} ${170 - half} 108 Z`;
    const homes: P[] = [[138, 84], [196, 76], [150, 138], [204, 128]];
    const rows = [66, 94, 122, 150];
    const spindle = ease(t, 0.18, 0.3) * (1 - ease(t, 0.66, 0.76));
    return {
      shapes: [
        show(gen.path(cell, smooth(C.green, 341, 3)), on),
        ...rows.flatMap((y, i) => [-1, 1].map((d, k) => show(gen.line(170 + d * 76, 108, 170 + d * (6 + 56 * part), mix(y, 108 + (y - 108) * 0.62, part), smooth(C.faint, 350 + i * 2 + k, 1.4)), on * spindle * 0.8))),
        ...homes.flatMap(([hx, hy], i) => {
          const y = mix(mix(hy, rows[i]!, line), 108 + (rows[i]! - 108) * 0.62, part);
          const x = mix(hx, 170, line);
          return [-1, 1].map((d, k) => {
            const cx = x + d * (4 + 58 * part);
            // While they are pulled, the arms trail behind the centromere.
            const arm = mix(5, -11, part) * d;
            return show(gen.path(`M${cx + arm} ${y - 12} Q${cx - d * 3} ${y} ${cx + arm} ${y + 12}`, smooth([C.pink, C.blue, C.orange, C.yellow][i]!, 360 + i * 2 + k, 4.4)), on);
          });
        }),
      ],
    };
  },
};

/** One heartbeat on paper: P wave, QRS complex, T wave. */
const beat = (k: number) => {
  const bump = (at: number, width: number, h: number) => h * Math.exp(-(((k - at) / width) ** 2));
  return bump(0.2, 0.035, 9) - bump(0.335, 0.012, 9) + bump(0.36, 0.013, 56) - bump(0.388, 0.013, 16) + bump(0.6, 0.055, 15);
};
const heart: Scene = {
  caption: "Each heartbeat leaves its P, QRS and T on the ECG",
  seconds: 4,
  still: 0.9,
  fixed: () => ({
    shapes: [gen.rectangle(8, 112, 324, 96, o(C.faint, 371, { strokeWidth: 1.5 }))],
  }),
  moving: (t) => {
    // Four seconds, four beats: the chambers contract just after the QRS peak.
    const k = (t * 4) % 1;
    const squeeze = 1 - 0.13 * ease(k, 0.36, 0.48) * (1 - ease(k, 0.6, 0.85));
    const [cx, cy] = [170, 56];
    const q = (x: number, y: number) => `${cx + x * squeeze} ${cy + y * squeeze}`;
    const head = Math.max(0.01, t);
    const paper = (u: number): P => [16 + u * 308, 176 - beat((u * 4) % 1)];
    return {
      shapes: [
        gen.path(`M${q(0, 46)} C${q(-66, 4)} ${q(-46, -48)} ${q(0, -20)} C${q(46, -48)} ${q(66, 4)} ${q(0, 46)} Z`, o(C.pink, 372, { fill: C.pink, fillStyle: "solid", roughness: 0.6 })),
        gen.linearPath(Array.from({ length: 201 }, (_, i) => paper(Math.min(i / 200, head))), o(C.green, 373, { strokeWidth: 2.6, roughness: 0.15, bowing: 0, disableMultiStroke: true })),
        gen.circle(...paper(head), 9, solid(C.yellow, 374)),
      ],
    };
  },
};

const enzyme: Scene = {
  caption: "The enzyme splits its substrate and is ready again",
  seconds: 7,
  still: 0.12,
  fixed: () => ({ shapes: [], labels: [{ x: 142, y: 178, text: "enzyme", size: 20 }] }),
  moving: (t) => {
    const dock = ease(t, 0.08, 0.36);
    const split = ease(t, 0.54, 0.86);
    const on = ease(t, 0, 0.06) * (1 - ease(t, 0.84, 0.95));
    // Induced fit: the pocket closes a little around the substrate.
    const grip = 5 * ease(t, 0.32, 0.42) * (1 - ease(t, 0.5, 0.6));
    const y = mix(20, 91, dock);
    const [lx, rx, up] = [split * -84, split * 84, split * -58];
    const left: P[] = [[170, y], [138, y], [138, y + 32], [154, y + 32], [170, y + 46]];
    const right: P[] = [[170, y], [202, y], [202, y + 32], [186, y + 32], [170, y + 46]];
    const move = (points: P[], dx: number) => points.map(([x, v]): P => [x + dx, v + up]);
    return {
      shapes: [
        gen.path(`M${134 + grip} 92 L${134 + grip} 126 L152 126 L170 141 L188 126 L${206 - grip} 126 L${206 - grip} 92 Q262 84 268 138 Q270 204 170 206 Q70 204 72 138 Q78 84 ${134 + grip} 92 Z`, o(C.green, 381, { strokeWidth: 3, roughness: 0.6 })),
        show(gen.polygon(move(left, lx), solid(C.orange, 382)), on),
        show(gen.polygon(move(right, rx), solid(C.blue, 383)), on),
      ],
      labels: [{ x: 214, y: 30, text: "substrate", size: 19, opacity: on * (1 - ease(t, 0.3, 0.4)) }, { x: 134, y: 40, text: "products", size: 19, opacity: ease(t, 0.62, 0.72) * on }],
    };
  },
};

export const SCENES: Record<string, Record<DayPart, Scene>> = {
  physics: { morning: lens, afternoon: projectile, evening: pendulum, night: orbit },
  chemistry: { morning: boiling, afternoon: titration, evening: atom, night: sn2 },
  mathematics: { morning: tangent, afternoon: riemann, evening: sine, night: ellipse },
  biology: { morning: helix, afternoon: mitosis, evening: heart, night: enzyme },
};
