import type { Drawable, Options } from "roughjs/bin/core";
import { C, gen } from "./chalk";

/**
 * One chalk drawing for each chapter, on a slate of 340 by 216.
 * The same function draws the large sketch in the header of a chapter and the
 * small slate in the chapter lists, where the chalk is thicker and has no labels.
 */
export type Label = [x: number, y: number, text: string, size: number];
export type Pt = [number, number];
const { chalk: k, faint: f, yellow: y, blue: b, pink: p, orange: r, green: g, teal: t, violet: v } = C;

export class Pen {
  shapes: Drawable[] = [];
  labels: Label[] = [];
  private seed = 7;
  constructor(private small: boolean) {}
  private o(stroke: string, more: Options = {}): Options {
    const width = (more.strokeWidth ?? 2.4) * (this.small ? 2.6 : 1);
    return { stroke, seed: (this.seed += 3), roughness: this.small ? 0.7 : 1.1, bowing: 1, ...more, strokeWidth: width };
  }
  private shade(fill: string | undefined, gap = 9): Options {
    if (!fill) return {};
    return { fill, fillStyle: "hachure", hachureGap: this.small ? gap * 2.2 : gap, fillWeight: this.small ? 3.4 : 1.4 };
  }
  line(x1: number, y1: number, x2: number, y2: number, c = k, w = 2.4) { this.shapes.push(gen.line(x1, y1, x2, y2, this.o(c, { strokeWidth: w }))); }
  dash(x1: number, y1: number, x2: number, y2: number, c = f) { this.shapes.push(gen.line(x1, y1, x2, y2, this.o(c, { strokeWidth: 2, strokeLineDash: this.small ? [14, 12] : [6, 6] }))); }
  poly(points: Pt[], c = k, fill?: string, gap?: number) { this.shapes.push(gen.polygon(points, this.o(c, this.shade(fill, gap)))); }
  path(points: Pt[], c = k, w = 2.4) { this.shapes.push(gen.linearPath(points, this.o(c, { strokeWidth: w }))); }
  curve(points: Pt[], c = k, w = 2.6) { this.shapes.push(gen.curve(points, this.o(c, { strokeWidth: w, roughness: 0.8 }))); }
  plot(fn: (x: number) => number, from: number, to: number, c = k, step = 9) {
    const points: Pt[] = [];
    for (let x = from; x <= to; x += step) points.push([x, fn(x)]);
    this.curve(points, c);
  }
  svg(d: string, c = k, fill?: string, gap?: number) { this.shapes.push(gen.path(d, this.o(c, this.shade(fill, gap)))); }
  ring(x: number, yy: number, d: number, c = k, fill?: string, gap?: number) { this.shapes.push(gen.circle(x, yy, d, this.o(c, this.shade(fill, gap)))); }
  oval(x: number, yy: number, w: number, h: number, c = k, fill?: string, gap?: number) { this.shapes.push(gen.ellipse(x, yy, w, h, this.o(c, this.shade(fill, gap)))); }
  dot(x: number, yy: number, d = 11, c = y) { this.shapes.push(gen.circle(x, yy, this.small ? d * 1.5 : d, this.o(c, { fill: c, fillStyle: "solid", strokeWidth: 1.4 }))); }
  box(x: number, yy: number, w: number, h: number, c = k, fill?: string, gap?: number) { this.shapes.push(gen.rectangle(x, yy, w, h, this.o(c, this.shade(fill, gap)))); }
  arrow(x1: number, y1: number, x2: number, y2: number, c = y) {
    const a = Math.atan2(y2 - y1, x2 - x1);
    const s = this.small ? 24 : 12;
    this.line(x1, y1, x2, y2, c);
    this.path([[x2 - s * Math.cos(a + 0.45), y2 - s * Math.sin(a + 0.45)], [x2, y2], [x2 - s * Math.cos(a - 0.45), y2 - s * Math.sin(a - 0.45)]], c);
  }
  axes(x0 = 44, y0 = 186, x1 = 320, y1 = 18) { this.arrow(x0 - 16, y0, x1, y0, f); this.arrow(x0, y0 + 14, x0, y1, f); }
  hex(x: number, yy: number, s: number, c = k, fill?: string) {
    this.poly(Array.from({ length: 6 }, (_, i) => [x + s * Math.sin((i * Math.PI) / 3), yy - s * Math.cos((i * Math.PI) / 3)] as Pt), c, fill);
  }
  arc(x: number, yy: number, w: number, h: number, from: number, to: number, c = k) { this.shapes.push(gen.arc(x, yy, w, h, from, to, false, this.o(c))); }
  zig(x: number, yy: number, w: number, c = k) { this.path([[x, yy], ...Array.from({ length: 6 }, (_, i) => [x + (w * (i + 0.5)) / 6, yy + (i % 2 ? 11 : -11)] as Pt), [x + w, yy]], c); }
  zigDown(x: number, yy: number, h: number, c = k) { this.path([[x, yy], ...Array.from({ length: 6 }, (_, i) => [x + (i % 2 ? 11 : -11), yy + (h * (i + 0.5)) / 6] as Pt), [x, yy + h]], c); }
  text(x: number, yy: number, s: string, size = 21) { if (!this.small) this.labels.push([x, yy, s, size]); }
  beaker(x: number, yy: number, w: number, h: number, level: number, liquid = t) {
    this.path([[x, yy], [x, yy + h], [x + w, yy + h], [x + w, yy]], k);
    this.box(x + 3, yy + h * (1 - level), w - 6, h * level - 3, liquid, liquid, 10);
  }
}

const TAU = Math.PI * 2;
const around = (n: number, fn: (a: number, i: number) => void, from = 0) => Array.from({ length: n }, (_, i) => fn(from + (i * TAU) / n, i));

const PHYSICS: Record<string, (d: Pen) => void> = {
  "units-and-dimensions": (d) => {
    d.box(24, 120, 292, 52, y, y, 14);
    for (let i = 0; i <= 14; i++) d.line(36 + i * 19.5, 120, 36 + i * 19.5, i % 5 ? 134 : 146, k);
    d.box(94, 58, 98, 50, p, p, 9); d.dash(94, 108, 94, 122); d.dash(192, 108, 192, 122);
    d.text(30, 168, "0", 17); d.text(124, 168, "5", 17); d.text(220, 168, "10", 17);
  },
  "experimental-physics": (d) => {
    d.arc(170, 170, 250, 230, Math.PI, TAU, k); d.line(45, 170, 295, 170);
    for (let i = 0; i <= 10; i++) { const a = Math.PI + (i * Math.PI) / 10; d.line(170 + 108 * Math.cos(a), 170 + 98 * Math.sin(a), 170 + 122 * Math.cos(a), 170 + 112 * Math.sin(a), f); }
    d.arrow(170, 170, 222, 88, r); d.dot(170, 170, 16); d.text(160, 136, "G", 28);
  },
  "mathematics-in-physics": (d) => {
    d.arrow(52, 178, 246, 150, b); d.arrow(246, 150, 292, 42, p); d.arrow(52, 178, 286, 46, y);
    d.text(150, 188, "A"); d.text(284, 112, "B"); d.text(118, 96, "A + B");
  },
  "motion-in-one-dimension": (d) => {
    d.axes(); d.path([[44, 186], [120, 66], [214, 66], [292, 186]], r); d.dash(120, 66, 120, 186); d.dash(214, 66, 214, 186);
    d.text(20, 30, "v"); d.text(312, 206, "t");
  },
  "motion-in-two-dimensions": (d) => {
    d.line(16, 186, 324, 186, f); d.plot((x) => 46 + ((x - 170) ** 2) / 130, 36, 306, r);
    d.arrow(36, 184, 82, 104, y); d.dot(170, 46, 16, p); d.arrow(178, 46, 238, 46, y); d.arrow(170, 56, 170, 108, b); d.text(70, 180, "θ"); d.text(180, 104, "g");
  },
  "laws-of-motion": (d) => {
    d.line(16, 118, 240, 118); d.line(226, 118, 226, 204, f); d.box(72, 66, 74, 50, r, r); d.ring(254, 106, 38, b); d.line(146, 90, 252, 87, y); d.line(273, 108, 273, 146, y);
    d.box(250, 146, 46, 44, p, p); d.arrow(72, 96, 26, 96, k); d.text(98, 56, "m₁"); d.text(302, 176, "m₂"); d.text(24, 86, "f");
  },
  "circular-motion": (d) => {
    d.ring(160, 112, 172, f); d.dot(160, 112, 9, k); d.line(160, 112, 226, 57, k); d.dot(226, 57, 24, r); d.arrow(226, 57, 280, 122, y); d.arrow(214, 67, 184, 92, b); d.text(286, 128, "v"); d.text(166, 82, "a");
  },
  "work-power-energy": (d) => {
    d.curve([[16, 48], [60, 60], [104, 150], [140, 182], [176, 160], [212, 96], [246, 96], [284, 168], [324, 186]], k); d.dot(38, 38, 24, p); d.dash(16, 50, 324, 50); d.arrow(62, 50, 92, 104, y);
    d.line(300, 188, 300, 206, f); d.text(110, 42, "K + U = constant", 19);
  },
  "center-of-mass-momentum-and-collision": (d) => {
    d.line(16, 156, 324, 156, f); d.ring(98, 122, 66, b, b); d.ring(232, 132, 46, p, p); d.arrow(98, 72, 168, 72, y); d.arrow(232, 92, 188, 92, y);
    d.dash(150, 156, 150, 194); d.dot(150, 156, 12); d.text(90, 60, "u₁"); d.text(228, 80, "u₂"); d.text(162, 196, "centre of mass", 17);
  },
  "rotational-motion": (d) => {
    d.poly([[24, 192], [312, 192], [312, 84]], k, f, 14); d.ring(172, 88, 96, r); d.ring(172, 88, 14, y); around(6, (a) => d.line(172 + 8 * Math.cos(a), 88 + 8 * Math.sin(a), 172 + 46 * Math.cos(a), 88 + 46 * Math.sin(a), y), 0.3);
    d.arc(172, 88, 136, 136, 3.6, 5.1, b); d.arrow(114, 52, 110, 60, b); d.text(92, 46, "ω", 24);
  },
  gravitation: (d) => {
    d.oval(170, 110, 296, 150, f); d.ring(104, 110, 50, y, y, 6); d.ring(300, 80, 28, b, b, 6); d.dash(128, 107, 286, 82); d.arrow(284, 83, 238, 91, p); d.arrow(300, 80, 314, 134, g); d.text(192, 122, "F");
  },
  "mechanical-properties-of-solids": (d) => {
    d.axes(); d.line(44, 186, 134, 74, r); d.curve([[134, 74], [160, 58], [204, 50], [246, 58], [276, 84]], r); d.dot(134, 74, 12); d.ring(276, 84, 14, p); d.text(8, 34, "stress", 17); d.text(272, 208, "strain", 17);
  },
  "mechanical-properties-of-fluids": (d) => {
    d.path([[34, 40], [34, 192], [306, 192], [306, 40]], k); d.curve([[36, 104], [80, 98], [126, 106], [170, 100], [216, 106], [262, 98], [304, 104]], b); d.box(130, 72, 80, 66, r, r); d.arrow(170, 136, 170, 184, k); d.arrow(170, 72, 170, 26, y);
    d.dash(60, 130, 112, 130, b); d.dash(228, 150, 284, 150, b); d.dash(58, 166, 122, 166, b); d.text(180, 40, "B"); d.text(180, 180, "mg", 18);
  },
  "thermal-properties-of-matter": (d) => {
    d.svg("M150 30 Q150 14 166 14 Q182 14 182 30 L182 142 A32 32 0 1 1 150 142 Z", k); d.ring(166, 168, 42, r, r, 5); d.line(166, 146, 166, 72, r, 6);
    for (let i = 0; i < 6; i++) d.line(182, 36 + i * 18, i % 2 ? 194 : 202, 36 + i * 18, f);
    d.curve([[238, 180], [250, 156], [236, 132], [250, 108]], y); d.curve([[272, 180], [284, 156], [270, 132], [284, 108]], y); d.curve([[72, 180], [84, 156], [70, 132], [84, 108]], b); d.text(212, 44, "°C");
  },
  "kinetic-theory-of-gases": (d) => {
    d.box(52, 24, 236, 168, k);
    ([[92, 62, 34, 16, b], [166, 54, -26, 28, p], [246, 78, -34, -20, y], [98, 142, 30, -28, g], [178, 126, 36, 12, r], [240, 158, -30, -22, t]] as const).forEach(([x, yy, dx, dy, c]) => { d.dot(x, yy, 15, c); d.arrow(x, yy, x + dx, yy + dy, c); });
  },
  thermodynamics: (d) => {
    d.axes(); d.curve([[88, 54], [122, 78], [172, 98], [222, 108]], r); d.curve([[222, 108], [240, 134], [272, 156]], b); d.curve([[272, 156], [214, 152], [152, 140], [124, 126]], t); d.curve([[124, 126], [104, 98], [88, 54]], p); d.dot(88, 54); d.dot(222, 108); d.dot(272, 156); d.dot(124, 126); d.text(20, 32, "P"); d.text(306, 208, "V");
  },
  oscillations: (d) => {
    d.line(96, 22, 244, 22, k, 3); for (let i = 0; i < 7; i++) d.line(104 + i * 21, 22, 114 + i * 21, 10, f); d.dash(170, 22, 170, 176); d.line(170, 22, 244, 152, k); d.dot(248, 160, 32, r); d.ring(92, 160, 30, f); d.dash(170, 22, 98, 148); d.curve([[104, 180], [170, 198], [236, 182]], y); d.text(178, 84, "θ");
  },
  "waves-and-sound": (d) => {
    d.line(30, 60, 30, 156, k, 4); d.line(310, 60, 310, 156, k, 4); d.plot((x) => 108 - 50 * Math.sin(((x - 30) * Math.PI * 3) / 280), 30, 310, b, 10); d.plot((x) => 108 + 50 * Math.sin(((x - 30) * Math.PI * 3) / 280), 30, 310, p, 10); d.dot(123, 108, 10); d.dot(217, 108, 10); d.text(110, 196, "3 loops", 19);
  },
  electrostatics: (d) => {
    d.ring(92, 108, 44, r, r, 7); d.ring(248, 108, 44, b, b, 7); d.line(114, 108, 226, 108, k); d.curve([[106, 88], [136, 50], [170, 38], [204, 50], [234, 88]], k); d.curve([[106, 128], [136, 166], [170, 178], [204, 166], [234, 128]], k); d.arrow(164, 38, 180, 38, y); d.arrow(164, 178, 180, 178, y); d.arrow(164, 108, 184, 108, y);
    d.arrow(70, 108, 24, 108, k); d.arrow(318, 108, 272, 108, k); d.text(85, 116, "+", 26); d.text(243, 115, "−", 26);
  },
  capacitance: (d) => {
    d.line(16, 108, 132, 108); d.line(208, 108, 324, 108); d.line(132, 34, 132, 182, r, 5); d.line(208, 34, 208, 182, b, 5); [58, 92, 126, 160].forEach((h) => d.arrow(140, h, 198, h, y)); d.text(104, 44, "+Q", 19); d.text(220, 44, "−Q", 19); d.text(162, 208, "d", 19);
  },
  "current-electricity": (d) => {
    d.path([[142, 172], [44, 172], [44, 50], [116, 50]], k); d.path([[206, 50], [296, 50], [296, 172], [170, 172]], k); d.zig(116, 50, 90, r); d.line(142, 146, 142, 198, y, 3); d.line(168, 158, 168, 186, y, 5); d.arrow(44, 138, 44, 92, b); d.ring(296, 112, 42, t); d.text(289, 119, "A", 20); d.text(154, 30, "R"); d.text(18, 116, "I");
  },
  "magnetic-effects-of-current": (d) => {
    d.line(170, 8, 170, 204, r, 4.5); d.arrow(170, 60, 170, 24, r); d.oval(170, 116, 110, 34, b); d.oval(170, 116, 200, 66, b); d.oval(170, 116, 292, 100, b); d.arrow(146, 149, 172, 150, y); d.arrow(148, 133, 172, 133, y); d.text(182, 32, "I"); d.text(300, 74, "B");
  },
  "magnetic-properties-of-matter": (d) => {
    d.box(104, 88, 66, 40, r, r, 7); d.box(170, 88, 66, 40, b, b, 7); d.curve([[104, 96], [60, 60], [110, 24], [230, 24], [280, 60], [236, 96]], k); d.curve([[104, 120], [60, 156], [110, 192], [230, 192], [280, 156], [236, 120]], k); d.arrow(104, 108, 40, 108, y); d.arrow(300, 108, 238, 108, y); d.text(130, 78, "N"); d.text(196, 78, "S");
  },
  "electromagnetic-induction": (d) => {
    d.box(20, 86, 48, 40, r, r, 7); d.box(68, 86, 48, 40, b, b, 7); d.arrow(40, 62, 104, 62, y); [170, 196, 222, 248].forEach((x) => d.oval(x, 106, 34, 104, k)); d.path([[162, 156], [162, 196], [190, 196]], k); d.path([[228, 196], [256, 196], [256, 156]], k); d.ring(209, 194, 36, t); d.text(202, 201, "G", 18); d.text(36, 148, "S"); d.text(84, 148, "N");
  },
  "alternating-current": (d) => {
    d.ring(70, 108, 78, y); d.plot((x) => 108 - 17 * Math.sin(((x - 44) * TAU) / 52), 44, 97, y, 6); d.line(128, 108, 326, 108, f); d.plot((x) => 108 - 58 * Math.sin(((x - 130) * TAU) / 126), 130, 322, b, 8); d.plot((x) => 108 - 34 * Math.sin(((x - 160) * TAU) / 126), 130, 322, p, 8); d.text(150, 34, "V"); d.text(196, 66, "I");
  },
  "electromagnetic-waves": (d) => {
    d.arrow(20, 116, 324, 116, f); d.plot((x) => 116 - 74 * Math.sin(((x - 34) * TAU) / 180), 34, 304, r, 9); d.plot((x) => 116 + 24 * Math.sin(((x - 34) * TAU) / 180), 34, 304, b, 9);
    [58, 79, 100].forEach((x) => { d.line(x, 116, x, 116 - 74 * Math.sin(((x - 34) * TAU) / 180), r, 1.6); }); d.text(94, 32, "E"); d.text(66, 164, "B");
  },
  "wave-optics": (d) => {
    d.line(130, 16, 130, 74, k, 5); d.line(130, 94, 130, 124, k, 5); d.line(130, 144, 130, 202, k, 5); [40, 62, 84, 106].forEach((x) => d.line(x, 40, x, 178, b)); [44, 84, 124].forEach((s) => { d.arc(130, 84, s, s, -1.1, 1.1, y); d.arc(130, 134, s, s, -1.1, 1.1, p); });
    d.line(290, 16, 290, 202, k); [36, 72, 109, 146, 182].forEach((h, i) => d.line(300, h, i === 2 ? 326 : 316, h, r, 6));
  },
  "dual-nature-of-matter": (d) => {
    d.poly([[190, 150], [306, 150], [320, 176], [204, 176]], k, t); d.path([[40, 40], [58, 34], [64, 58], [82, 52], [88, 76], [106, 70], [112, 94], [130, 88], [136, 112], [154, 106]], y); d.arrow(154, 106, 214, 148, y); d.arrow(236, 146, 274, 62, b); d.dot(278, 52, 20, b); d.text(30, 26, "hν", 24); d.text(294, 60, "e⁻", 22);
  },
  "atomic-physics": (d) => {
    d.dot(158, 108, 22, r); d.ring(158, 108, 74, f); d.ring(158, 108, 130, f); d.ring(158, 108, 192, f); d.dot(92, 108, 15, b); d.arrow(236, 62, 196, 86, y); d.path([[214, 96], [230, 104], [236, 90], [254, 100], [260, 86], [278, 96], [312, 78]], p); d.text(296, 66, "hν", 20);
  },
  "nuclear-physics": (d) => {
    ([[120, 92, r], [146, 82, b], [104, 116, b], [134, 114, r], [160, 108, r], [118, 138, r], [146, 138, b], [168, 130, b]] as const).forEach(([x, yy, c]) => d.ring(x, yy, 30, c, c, 6)); d.arrow(184, 106, 252, 66, y); d.ring(274, 52, 20, r, r, 5); d.ring(290, 62, 20, b, b, 5); d.ring(276, 72, 20, b, b, 5); d.ring(292, 44, 20, r, r, 5); d.text(268, 104, "α", 26);
  },
  semiconductors: (d) => {
    d.line(24, 108, 122, 108); d.poly([[122, 56], [122, 160], [210, 108]], r, r); d.line(210, 56, 210, 160, y, 4); d.line(210, 108, 316, 108); d.arrow(246, 74, 296, 34, b); d.arrow(270, 90, 320, 50, b); d.text(54, 96, "p"); d.text(256, 136, "n");
  },
  "communication-system": (d) => {
    d.path([[132, 196], [170, 64], [208, 196]], k); d.line(144, 154, 196, 154); d.line(156, 112, 184, 112); d.line(144, 154, 184, 112, f); d.line(196, 154, 156, 112, f); d.dot(170, 56, 16); [44, 84, 124].forEach((s) => { d.arc(170, 56, s + 30, s + 30, -0.7, 0.7, b); d.arc(170, 56, s + 30, s + 30, Math.PI - 0.7, Math.PI + 0.7, b); });
  },
};
PHYSICS["ray-optics"] = (d) => {
  d.line(10, 112, 330, 112, f, 1.8); d.svg("M170 26 Q198 112 170 196 Q142 112 170 26 Z", b, b, 12); d.arrow(48, 112, 48, 56, y); d.path([[48, 56], [170, 56], [306, 176]], r); d.path([[48, 56], [170, 112], [306, 174]], r); d.arrow(300, 112, 300, 169, p); d.text(106, 134, "F"); d.text(228, 104, "F");
};

const CHEMISTRY: Record<string, (d: Pen) => void> = {
  "some-basic-concepts-of-chemistry": (d) => {
    d.line(170, 30, 170, 184); d.line(118, 188, 222, 188, k, 4); d.line(58, 66, 282, 50, y, 3.4); d.path([[58, 66], [28, 122], [88, 122], [58, 66]], f); d.path([[282, 50], [252, 106], [312, 106], [282, 50]], f); d.arc(58, 122, 66, 40, 0, Math.PI, b); d.arc(282, 106, 66, 40, 0, Math.PI, p); d.ring(48, 108, 22, r, r, 5); d.ring(72, 108, 22, r, r, 5); d.box(268, 82, 28, 22, t, t, 5); d.text(196, 160, "1 mole", 19);
  },
  "structure-of-atom": (d) => {
    d.arrow(170, 206, 170, 10, f); d.arrow(40, 108, 306, 108, f); d.svg("M170 108 Q118 78 126 44 Q136 16 170 18 Q204 16 214 44 Q222 78 170 108 Z", b, b); d.svg("M170 108 Q118 138 126 172 Q136 200 170 198 Q204 200 214 172 Q222 138 170 108 Z", p, p); d.dot(170, 108, 12); d.text(226, 50, "2p", 24);
  },
  "classification-of-elements-and-periodicity-in-properties": (d) => {
    const w = 16.4;
    const cell = (c: number, row: number, colour: string) => d.box(24 + c * w, 34 + row * 25, w - 2.5, 21, colour, colour, 6);
    [0, 1, 2, 3, 4, 5].forEach((row) => cell(0, row, r)); [1, 2, 3, 4, 5].forEach((row) => cell(1, row, r)); [3, 4, 5].forEach((row) => { for (let c = 2; c < 12; c += 2) cell(c, row, b); }); [1, 2, 3, 4, 5].forEach((row) => { for (let c = 12; c < 17; c += 2) cell(c, row, g); }); [0, 1, 2, 3, 4, 5].forEach((row) => cell(17, row, y));
  },
  "chemical-bonding-and-molecular-structure": (d) => {
    d.ring(170, 78, 76, r, r); d.ring(92, 158, 52, k, f); d.ring(248, 158, 52, k, f); d.line(143, 106, 112, 138, y, 5); d.line(197, 106, 228, 138, y, 5); d.arc(170, 82, 130, 130, 0.9, 2.24, b); d.text(161, 86, "O", 24); d.text(84, 166, "H", 22); d.text(240, 166, "H", 22); d.text(142, 176, "104.5°", 19);
  },
  "states-of-matter": (d) => {
    [22, 126, 230].forEach((x) => d.box(x, 50, 88, 116, k)); for (let i = 0; i < 9; i++) d.dot(42 + (i % 3) * 24, 104 + Math.floor(i / 3) * 24, 15, b); ([[146, 150], [170, 148], [194, 152], [156, 126], [184, 124], [200, 132]] as Pt[]).forEach(([x, yy]) => d.dot(x, yy, 15, t)); ([[250, 76], [300, 92], [268, 126], [304, 148], [246, 154]] as Pt[]).forEach(([x, yy]) => d.dot(x, yy, 15, r)); d.text(44, 190, "solid", 18); d.text(146, 190, "liquid", 18); d.text(258, 190, "gas", 18);
  },
  thermodynamics: (d) => {
    d.axes(); d.line(64, 72, 138, 72, r, 4); d.line(210, 146, 292, 146, b, 4); d.curve([[138, 72], [156, 48], [174, 44], [192, 84], [210, 146]], k); d.dash(138, 72, 296, 72); d.arrow(272, 74, 272, 142, y); d.text(280, 114, "ΔH", 20); d.text(12, 32, "H");
  },
  "chemical-equilibrium": (d) => {
    d.axes(); d.curve([[46, 40], [84, 82], [130, 104], [190, 112], [300, 112]], r); d.curve([[46, 184], [84, 158], [130, 144], [190, 138], [300, 138]], b); d.dash(196, 40, 196, 186); d.text(220, 100, "reactant", 17); d.text(220, 162, "product", 17); d.text(312, 206, "t");
  },
  "ionic-equilibrium": (d) => {
    [r, r, y, y, g, g, t, b, b, v, v].forEach((c, i) => d.box(20 + i * 27.4, 40, 25, 44, c, c, 5)); d.beaker(118, 104, 104, 92, 0.55, p); d.line(196, 74, 176, 176, k, 4); d.text(22, 30, "0", 17); d.text(164, 30, "7", 17); d.text(300, 30, "14", 17);
  },
  "redox-reactions": (d) => {
    d.beaker(96, 66, 148, 126, 0.7, b); d.box(152, 22, 36, 132, f, f, 9); for (let i = 0; i < 6; i++) { d.dot(147 + (i % 2) * 46, 104 + i * 9, 13, r); } d.arrow(192, 84, 226, 112, y); d.text(214, 84, "e⁻", 24); d.text(160, 16, "Zn", 18); d.text(256, 150, "Cu²⁺", 20);
  },
  "solid-state": (d) => {
    const q: Pt[] = [[92, 74], [198, 74], [198, 180], [92, 180]]; const s: Pt = [56, -40]; d.poly(q, k); d.poly(q.map(([x, yy]) => [x + s[0], yy + s[1]] as Pt), f); q.forEach(([x, yy]) => d.line(x, yy, x + s[0], yy + s[1], f)); q.forEach(([x, yy]) => { d.dot(x, yy, 22, b); d.dot(x + s[0], yy + s[1], 18, b); }); d.dot(173, 107, 28, r);
  },
  solutions: (d) => {
    d.beaker(90, 50, 160, 144, 0.68, b); d.line(236, 14, 184, 168, k, 4); ([[116, 130], [142, 162], [168, 118], [206, 148], [224, 118], [122, 176]] as Pt[]).forEach(([x, yy], i) => d.dot(x, yy, 14, i % 2 ? y : p)); d.curve([[132, 100], [156, 92], [186, 96], [208, 104]], k);
  },
  electrochemistry: (d) => {
    d.beaker(36, 100, 100, 94, 0.62, t); d.beaker(204, 100, 100, 94, 0.62, b); d.box(66, 60, 20, 104, f, f, 6); d.box(254, 60, 20, 104, r, r, 6); d.path([[76, 60], [76, 26], [146, 26]], k); d.path([[194, 26], [264, 26], [264, 60]], k); d.ring(170, 26, 40, y); d.path([[112, 150], [112, 78], [228, 78], [228, 150]], p, 6); d.text(163, 33, "V", 19); d.text(24, 54, "Zn", 18); d.text(286, 54, "Cu", 18);
  },
  "chemical-kinetics": (d) => {
    d.axes(); d.curve([[56, 128], [96, 126], [128, 84], [160, 40], [192, 84], [224, 154], [300, 160]], r); d.dash(56, 128, 220, 128); d.dash(120, 40, 212, 40); d.arrow(112, 126, 112, 44, y); d.text(74, 84, "Eₐ", 24);
  },
  "surface-chemistry": (d) => {
    for (let i = 0; i < 9; i++) d.ring(38 + i * 33, 168, 32, k, f); ([[54, 132], [120, 132], [153, 132], [219, 132], [285, 132]] as Pt[]).forEach(([x, yy]) => d.dot(x, yy, 22, r)); d.dot(92, 54, 22, r); d.arrow(92, 70, 92, 124, y); d.dot(196, 40, 22, r); d.arrow(192, 56, 184, 120, y); d.dot(262, 70, 22, r); d.arrow(258, 86, 252, 124, y);
  },
  "general-principles-and-processes-of-isolation-of-metals": (d) => {
    d.svg("M136 18 L204 18 L226 96 L212 132 L212 182 L128 182 L128 132 L114 96 Z", k); d.box(131, 144, 78, 34, r, r, 5); d.arrow(258, 138, 214, 138, b); d.arrow(82, 138, 126, 138, b); d.line(128, 170, 90, 184, y, 5); ([[156, 48], [184, 58], [150, 84], [186, 98], [166, 114]] as Pt[]).forEach(([x, yy], i) => d.ring(x, yy, 18, i % 2 ? f : p, i % 2 ? f : p, 5)); d.curve([[152, 12], [146, 2], [160, -4]], f); d.text(262, 130, "hot air", 18); d.text(36, 200, "iron", 18);
  },
  hydrogen: (d) => { d.ring(122, 108, 110, b, b, 12); d.ring(218, 108, 110, p, p, 12); d.dot(122, 108, 16); d.dot(218, 108, 16); d.dot(170, 94, 12, k); d.dot(170, 122, 12, k); d.text(82, 36, "H"); d.text(246, 36, "H"); },
  "s-block-elements": (d) => {
    d.box(150, 128, 40, 58, k); d.line(118, 190, 222, 190, k, 4); d.line(190, 168, 248, 168, f, 4); d.svg("M170 124 Q122 90 170 18 Q218 90 170 124 Z", y, y, 6); d.svg("M170 122 Q148 98 170 66 Q192 98 170 122 Z", b, b, 5); d.line(300, 40, 186, 58, k, 3); d.ring(178, 58, 14, r); d.text(240, 90, "Na⁺", 22);
  },
  "p-block-elements-group-13-14": (d) => { const s = 32; ([[112, 68], [168, 68], [224, 68], [140, 116], [196, 116], [252, 116], [112, 164], [168, 164], [224, 164]] as Pt[]).forEach(([x, yy], i) => d.hex(x, yy, s, i % 2 ? k : t)); d.dot(140, 84, 13, y); d.dot(196, 84, 13, y); d.dot(168, 132, 13, y); d.dot(224, 132, 13, y); },
  "p-block-elements-group-15-16-17-18": (d) => {
    const n = 8; const at = (i: number): Pt => [170 + 112 * Math.cos((i * TAU) / n), 108 + 54 * Math.sin((i * TAU) / n) + (i % 2 ? 22 : -22)]; for (let i = 0; i < n; i++) d.line(...at(i), ...at((i + 1) % n), k); for (let i = 0; i < n; i++) d.dot(...at(i), 26, y); d.text(156, 118, "S₈", 28);
  },
  "d-and-f-block-elements": (d) => { [b, g, p, v, r].forEach((c, i) => { const x = 40 + i * 56; d.svg(`M${x} 34 L${x} 164 Q${x + 18} 192 ${x + 36} 164 L${x + 36} 34`, k); d.svg(`M${x + 3} 92 L${x + 3} 162 Q${x + 18} 186 ${x + 33} 162 L${x + 33} 92 Z`, c, c, 6); }); d.line(24, 62, 326, 62, f, 4); },
  "coordination-compounds": (d) => {
    const e: Pt[] = [[92, 122], [150, 88], [248, 94], [190, 130]]; const top: Pt = [170, 20]; const low: Pt = [170, 198]; d.poly(e, f); e.forEach((q) => { d.line(...top, ...q, f, 1.6); d.line(...low, ...q, f, 1.6); }); [...e, top, low].forEach((q) => { d.line(170, 108, ...q, y); d.dot(...q, 20, b); }); d.dot(170, 108, 34, r); d.text(186, 30, "NH₃", 18);
  },
  "general-organic-chemistry": (d) => { d.path([[36, 132], [84, 104], [132, 132]], k); d.path([[84, 104], [84, 54]], k); d.text(120, 156, "+", 26); d.ring(140, 132, 30, r); d.svg("M262 86 Q214 14 158 104", y); d.arrow(170, 88, 156, 112, y); d.dot(270, 92, 11, b); d.dot(286, 92, 11, b); d.ring(278, 124, 46, b, b); d.text(264, 176, "Nu⁻", 22); },
  hydrocarbons: (d) => { d.hex(104, 110, 56, k); d.ring(104, 110, 64, y); d.path([[208, 134], [250, 106], [292, 134]], g); d.path([[214, 144], [252, 118]], g); d.line(292, 134, 322, 116, g); d.text(228, 72, "CₙH₂ₙ", 22); },
  "haloalkanes-and-haloarenes": (d) => { d.line(170, 116, 170, 50, k); d.line(170, 116, 104, 164, k); d.poly([[170, 116], [150, 178], [168, 184]], k, k, 4); d.line(170, 116, 246, 142, y, 3.4); d.dot(170, 116, 26, k); d.ring(170, 38, 28, f); d.ring(94, 170, 28, f); d.ring(158, 194, 26, f); d.ring(268, 150, 54, g, g, 7); d.text(258, 158, "Br", 20); },
  "alcohols-phenols-and-ethers": (d) => { d.hex(98, 128, 50, p); d.line(98, 78, 98, 44, p); d.line(66, 116, 66, 140, p); d.line(104, 92, 128, 106, p); d.line(104, 164, 128, 150, p); d.text(88, 36, "OH", 24); d.svg("M232 30 L232 88 L188 178 Q184 194 202 194 L294 194 Q312 194 308 178 L264 88 L264 30", k); d.svg("M208 140 L288 140 L306 178 Q308 192 294 192 L202 192 Q188 192 190 178 Z", t, t, 8); d.ring(244, 116, 12, t); d.ring(254, 92, 9, t); },
  "aldehydes-and-ketones": (d) => { d.line(162, 112, 162, 52, r, 3); d.line(178, 112, 178, 52, r, 3); d.line(170, 116, 104, 158, k); d.line(170, 116, 236, 158, k); d.ring(170, 34, 42, r, r, 6); d.dot(170, 116, 24, k); d.ring(92, 166, 32, b); d.ring(248, 166, 32, b); d.text(200, 42, "O", 24); d.text(84, 173, "R", 19); d.text(240, 173, "H", 19); },
  "carboxylic-acid-derivatives": (d) => { d.line(134, 104, 172, 44, r, 3); d.line(150, 112, 186, 54, r, 3); d.line(142, 112, 212, 142, k); d.line(142, 112, 74, 142, k); d.dot(142, 110, 24, k); d.ring(190, 36, 40, r, r, 6); d.ring(232, 150, 40, r, r, 6); d.line(250, 158, 284, 176, y); d.ring(298, 182, 28, y); d.ring(58, 148, 32, b); d.text(216, 40, "O", 22); d.text(50, 155, "R", 19); d.text(291, 188, "H", 18); },
  amines: (d) => { d.ring(170, 92, 60, b, b, 7); d.line(148, 114, 98, 160, k); d.line(192, 114, 242, 160, k); d.line(170, 122, 170, 172, k); d.ring(88, 168, 30, k); d.ring(252, 168, 30, k); d.ring(170, 186, 30, p); d.svg("M150 64 Q170 4 190 64", y); d.dot(162, 34, 11); d.dot(178, 34, 11); d.text(162, 100, "N", 24); },
  biomolecules: (d) => { const ring = (x: number) => { d.poly([[x, 112], [x + 28, 76], [x + 78, 76], [x + 104, 112], [x + 76, 146], [x + 26, 146]], r, r, 14); d.dot(x + 78, 76, 14, y); }; ring(34); ring(202); d.path([[138, 112], [154, 96], [186, 96], [202, 112]], k); d.dot(170, 92, 18, p); d.line(62, 76, 62, 46, k); d.line(230, 76, 230, 46, k); d.line(60, 146, 60, 176, k); d.line(228, 146, 228, 176, k); d.text(162, 78, "O", 20); },
  polymers: (d) => { const at = (i: number): Pt => [34 + i * 30, 108 + 42 * Math.sin(i * 0.95)]; for (let i = 0; i < 9; i++) d.line(...at(i), ...at(i + 1), k); for (let i = 0; i < 10; i++) d.dot(...at(i), 25, i % 2 ? b : p); d.path([[30, 40], [18, 40], [18, 178], [30, 178]], y); d.path([[310, 40], [322, 40], [322, 178], [310, 178]], y); d.text(326, 196, "n", 20); },
  "environmental-chemistry": (d) => { d.box(52, 112, 104, 78, k, f, 12); d.poly([[70, 112], [78, 58], [98, 58], [106, 112]], k); d.curve([[88, 50], [84, 32], [106, 26], [116, 10]], f); d.curve([[116, 44], [132, 26], [156, 34]], f); d.line(30, 190, 320, 190, k); d.line(250, 190, 250, 128, r, 4); d.svg("M250 134 Q196 126 212 84 Q222 48 254 52 Q292 50 296 92 Q302 132 250 134 Z", g, g, 9); },
  "chemistry-in-everyday-life": (d) => { d.oval(96, 78, 100, 46, k); d.line(96, 56, 96, 100, r); d.box(170, 44, 118, 44, p, p, 8); d.dash(229, 44, 229, 88, k); d.box(70, 126, 160, 62, t, t, 10); d.ring(252, 132, 26, b); d.ring(276, 112, 18, b); d.ring(282, 146, 16, b); d.text(118, 166, "soap", 22); },
  "practical-chemistry": (d) => { d.box(156, 6, 28, 108, k); d.box(159, 46, 22, 64, b, b, 6); d.line(170, 114, 170, 132, k, 4); d.line(154, 122, 186, 122, y, 4); d.dot(170, 144, 9, b); d.svg("M154 152 L154 168 L118 204 L222 204 L186 168 L186 152", k); d.svg("M138 186 L202 186 L218 202 L122 202 Z", p, p, 5); for (let i = 0; i < 5; i++) d.line(184, 20 + i * 18, 194, 20 + i * 18, f); d.line(260, 0, 260, 204, f, 4); d.line(184, 60, 260, 60, f, 4); },
};
CHEMISTRY["thermodynamics-c"] = CHEMISTRY.thermodynamics!;
CHEMISTRY["nuclear-chemistry"] = PHYSICS["nuclear-physics"]!;

const MATHS: Record<string, (d: Pen) => void> = {
  "basic-of-mathematics": (d) => { d.axes(72, 128); d.plot((x) => 128 - 46 * Math.log((x - 66) / 34), 74, 310, r, 8); d.dot(100, 128, 11); d.text(192, 40, "y = log x", 21); d.text(92, 154, "1", 18); },
  "sets-and-relations": (d) => { d.box(24, 20, 292, 176, f); d.ring(132, 108, 128, b, b, 11); d.ring(208, 108, 128, r, r, 11); d.text(76, 54, "A", 24); d.text(254, 54, "B", 24); d.text(148, 116, "A ∩ B", 18); },
  functions: (d) => { d.oval(90, 108, 100, 176, b); d.oval(250, 108, 100, 176, p); [56, 92, 128, 164].forEach((h) => d.dot(90, h, 11, y)); [70, 112, 152].forEach((h) => d.dot(250, h, 11, y)); d.arrow(100, 56, 240, 69, k); d.arrow(100, 92, 240, 110, k); d.arrow(100, 128, 240, 113, k); d.arrow(100, 164, 240, 153, k); d.text(164, 44, "f", 26); },
  "complex-number": (d) => { d.axes(66, 178); d.arrow(66, 178, 236, 64, y); d.dash(236, 64, 236, 178); d.dash(66, 64, 236, 64); d.dot(236, 64, 13, p); d.arc(66, 178, 100, 100, -0.6, 0, b); d.text(244, 56, "a + ib", 20); d.text(122, 168, "θ"); d.text(30, 34, "Im", 17); d.text(300, 204, "Re", 17); },
  "sequences-and-series": (d) => { [150, 100, 66, 44, 30, 20].forEach((h, i) => d.box(34 + i * 47, 188 - h, 36, h, [r, p, b, g, y, t][i], [r, p, b, g, y, t][i], 7)); d.line(20, 190, 322, 190, k); d.text(146, 52, "a + ar + ar² + …", 20); },
  "permutation-combination": (d) => { d.dot(40, 108, 16); [52, 164].forEach((h, i) => { d.line(48, 108, 142, h, k); d.dot(150, h, 16, [b, p][i]); [-30, 0, 30].forEach((e, j) => { d.line(158, h, 262, h + e, f); d.dot(272, h + e, 15, [r, g, t][j]); }); }); d.text(284, 114, "2 × 3", 20); },
  "binomial-theorem": (d) => { [[1], [1, 1], [1, 2, 1], [1, 3, 3, 1], [1, 4, 6, 4, 1]].forEach((row, i) => row.forEach((n, j) => { const x = 170 + (j - i / 2) * 50; const h = 30 + i * 39; d.ring(x, h, 33, [y, r, p, b, g][i], undefined); d.text(x - 5, h + 7, String(n), 19); })); },
  matrices: (d) => { d.path([[104, 28], [84, 28], [84, 188], [104, 188]], k, 3.4); d.path([[236, 28], [256, 28], [256, 188], [236, 188]], k, 3.4); for (let i = 0; i < 9; i++) d.box(102 + (i % 3) * 48, 44 + Math.floor(i / 3) * 46, 36, 36, i % 4 ? b : y, i % 4 ? b : y, 8); },
  determinants: (d) => { d.line(84, 24, 84, 192, k, 3.4); d.line(256, 24, 256, 192, k, 3.4); d.arrow(122, 70, 220, 150, y); d.arrow(220, 70, 122, 150, p); d.text(106, 60, "a", 28); d.text(222, 60, "b", 28); d.text(104, 180, "c", 28); d.text(224, 180, "d", 28); d.text(270, 116, "ad−bc", 18); },
  "trigonometric-ratios-identities": (d) => { d.arrow(40, 112, 306, 112, f); d.arrow(170, 208, 170, 8, f); d.ring(170, 112, 164, b); d.line(170, 112, 228, 54, y); d.line(228, 54, 228, 112, r, 3); d.line(170, 112, 228, 112, g, 3); d.dot(228, 54, 13); d.text(236, 90, "sin θ", 18); d.text(172, 134, "cos θ", 18); },
  "trigonometric-equations": (d) => { d.arrow(14, 112, 328, 112, f); d.plot((x) => 112 - 60 * Math.sin(((x - 24) * TAU) / 140), 24, 312, r, 7); d.line(18, 82, 322, 82, b); [36, 82, 176, 222, 316].forEach((x) => d.dot(x, 82, 12)); d.text(22, 206, "sin x = ½", 20); },
  "inverse-trigonometric-functions": (d) => { d.arrow(14, 108, 328, 108, f); d.arrow(170, 208, 170, 8, f); d.dash(20, 40, 320, 40); d.dash(20, 176, 320, 176); d.plot((x) => 108 - 43 * Math.atan((x - 170) / 26), 24, 316, r, 9); d.text(180, 32, "π/2", 19); d.text(232, 88, "tan⁻¹ x", 20); },
  "properties-of-triangles": (d) => { d.poly([[40, 186], [304, 186], [204, 26]], k); d.ring(195, 128, 114, y); d.dot(195, 128, 9); d.dash(195, 128, 195, 186, y); d.text(26, 182, "B"); d.text(310, 190, "C"); d.text(212, 26, "A"); d.text(202, 164, "r"); },
  "heights-and-distances": (d) => { d.line(16, 188, 324, 188, k); d.box(250, 54, 34, 132, r, r); d.poly([[244, 54], [290, 54], [267, 24]], r); d.dash(48, 186, 262, 34, y); d.arc(48, 186, 100, 100, -0.62, 0, b); d.dot(48, 186, 13); d.text(104, 176, "30°", 19); d.text(296, 122, "h"); },
  "straight-lines": (d) => { d.axes(80, 160); d.line(26, 206, 302, 34, r, 3); d.line(40, 40, 296, 190, b, 3); d.dot(162, 112, 14); d.path([[156, 122], [166, 129], [174, 119]], f); d.text(230, 60, "y = mx + c", 19); },
  circle: (d) => { d.ring(136, 112, 160, b); d.dot(136, 112, 9); d.line(136, 112, 205, 72, y); d.line(162, 0, 270, 186, r, 3); d.dot(205, 72, 13); d.path([[195, 78], [201, 88], [211, 82]], f); d.text(154, 88, "r"); d.text(252, 120, "tangent", 18); },
  parabola: (d) => { d.arrow(24, 108, 322, 108, f); d.curve([[250, 14], [186, 40], [138, 66], [108, 88], [98, 108], [108, 128], [138, 150], [186, 176], [250, 202]], r); d.line(56, 16, 56, 200, b); d.dot(140, 108, 13); d.dash(56, 46, 176, 46, y); d.line(176, 46, 140, 108, y); d.dot(176, 46, 11, p); d.text(134, 134, "S"); d.text(204, 34, "y² = 4ax", 19); },
  ellipse: (d) => { d.oval(170, 108, 280, 156, r); d.dash(30, 108, 310, 108); d.dot(76, 108, 13); d.dot(264, 108, 13); d.line(76, 108, 214, 34, b); d.line(264, 108, 214, 34, b); d.dot(214, 34, 12, p); d.text(64, 134, "S₁", 18); d.text(256, 134, "S₂", 18); },
  hyperbola: (d) => { d.dash(40, 14, 300, 202); d.dash(40, 202, 300, 14); d.curve([[304, 26], [252, 62], [222, 90], [214, 108], [222, 126], [252, 154], [304, 190]], r); d.curve([[36, 26], [88, 62], [118, 90], [126, 108], [118, 126], [88, 154], [36, 190]], r); d.dot(244, 108, 12); d.dot(96, 108, 12); },
  "three-dimensional-geometry": (d) => { d.arrow(120, 134, 320, 134, f); d.arrow(120, 134, 120, 8, f); d.arrow(120, 134, 42, 200, f); d.poly([[76, 170], [212, 170], [264, 126], [264, 46], [212, 88], [76, 88]], b); d.line(76, 88, 128, 46, b); d.line(128, 46, 264, 46, b); d.line(212, 88, 212, 170, b); d.arrow(120, 134, 212, 88, y); d.text(308, 156, "x", 19); d.text(98, 22, "z", 19); d.text(28, 194, "y", 19); },
  "vector-algebra": (d) => { d.arrow(56, 178, 212, 178, b); d.arrow(56, 178, 118, 62, p); d.dash(118, 62, 276, 62); d.dash(212, 178, 276, 62); d.arrow(56, 178, 270, 66, y); d.arrow(56, 178, 56, 30, g); d.text(150, 204, "a"); d.text(66, 112, "b"); d.text(72, 42, "a × b", 19); },
  limits: (d) => { d.axes(); d.plot((x) => 170 - ((x - 50) ** 1.35) / 13, 52, 176, r); d.plot((x) => 170 - ((x - 50) ** 1.35) / 13, 200, 300, r); d.ring(188, 111, 16, y); d.dash(188, 122, 188, 186); d.dash(44, 111, 178, 111); d.arrow(120, 200, 176, 200, b); d.arrow(258, 200, 202, 200, p); d.text(14, 118, "L"); },
  "continuity-and-differentiability": (d) => { d.axes(); d.curve([[52, 160], [90, 118], [130, 92], [172, 84]], r); d.curve([[172, 128], [210, 132], [250, 104], [300, 50]], r); d.dot(172, 84, 13); d.ring(172, 128, 14, y); d.dash(172, 134, 172, 186); d.text(166, 206, "a", 19); },
  differentiation: (d) => { d.axes(); d.plot((x) => 178 - ((x - 44) ** 2) / 400, 46, 296, r); d.line(98, 186, 292, 58, y, 3); d.dot(196, 121, 13, p); d.dash(196, 121, 262, 121); d.dash(262, 121, 262, 78); d.text(216, 142, "dx", 18); d.text(270, 106, "dy", 18); },
  "application-of-derivatives": (d) => { d.axes(); d.curve([[52, 170], [84, 88], [122, 52], [164, 88], [200, 140], [236, 154], [270, 120], [304, 54]], r); d.line(84, 52, 160, 52, y); d.line(198, 154, 274, 154, y); d.dot(122, 52, 13, p); d.dot(236, 154, 13, b); d.text(96, 38, "maximum", 18); d.text(202, 180, "minimum", 18); },
  "indefinite-integration": (d) => { d.axes(); [0, 32, 64, 96].forEach((s, i) => d.plot((x) => 150 - s - 26 * Math.sin((x - 50) / 38), 52, 300, [r, p, b, g][i], 9)); d.text(212, 26, "F(x) + c", 21); },
  "definite-integration": (d) => { d.axes(); const fn = (x: number) => 48 + ((x - 176) ** 2) / 150; for (let x = 78; x < 270; x += 32) d.box(x, fn(x + 16), 30, 186 - fn(x + 16), b, b, 9); d.plot(fn, 62, 300, r); d.text(74, 208, "a", 19); d.text(262, 208, "b", 19); },
  "area-under-curves": (d) => { d.axes(); d.poly([[76, 158], [102, 118], [130, 86], [164, 64], [196, 57], [230, 59], [262, 66], [240, 96], [218, 122], [186, 146], [150, 160], [112, 162]], y, y, 9); d.curve([[52, 186], [76, 158], [130, 84], [196, 56], [262, 66], [306, 88]], r); d.curve([[52, 152], [76, 158], [150, 160], [218, 122], [262, 66], [290, 26]], b); d.dot(76, 158, 12, p); d.dot(262, 66, 12, p); },
  "differential-equations": (d) => { for (let i = 0; i < 9; i++) for (let j = 0; j < 5; j++) { const x = 42 + i * 32; const h = 34 + j * 38; const a = Math.atan((x - 170) / 90); d.line(x - 9 * Math.cos(a), h + 9 * Math.sin(a), x + 9 * Math.cos(a), h - 9 * Math.sin(a), f, 1.8); } d.plot((x) => 158 - ((x - 170) ** 2) / 180, 40, 300, r); d.dot(170, 158, 12); },
  probability: (d) => { d.poly([[40, 90], [120, 66], [152, 130], [72, 156]], k, b, 12); d.dot(76, 98, 13); d.dot(96, 111, 13); d.dot(116, 124, 13); d.box(196, 74, 92, 92, k, p, 14); ([[218, 96], [266, 96], [218, 144], [266, 144]] as Pt[]).forEach(([x, yy]) => d.dot(x, yy, 14)); d.arc(150, 60, 110, 50, 3.4, 6, f); d.text(116, 196, "P = ⅙ × ⅙", 20); },
  statistics: (d) => { d.line(20, 188, 322, 188, k); [24, 58, 104, 142, 104, 58, 24].forEach((h, i) => d.box(36 + i * 38, 187 - h, 36, h, b, b, 10)); d.curve([[24, 180], [72, 146], [112, 84], [150, 40], [188, 40], [226, 84], [266, 146], [314, 180]], r); d.dash(169, 20, 169, 188, y); d.text(178, 26, "mean", 19); },
  "mathematical-induction": (d) => { d.line(16, 190, 324, 190, k); [0, 1, 2, 3, 4, 5].forEach((i) => { const a = Math.max(0, 0.95 - i * 0.24); const x = 56 + i * 48; const s = Math.sin(a); const c = Math.cos(a); d.poly([[x, 188], [x + 104 * s, 188 - 104 * c], [x + 104 * s + 16 * c, 188 - 104 * c + 16 * s], [x + 16 * c, 188 + 0 * s]], [r, p, b, g, y, t][i]!, [r, p, b, g, y, t][i], 8); }); d.text(56, 48, "n  →  n + 1", 22); },
  "mathematical-reasoning": (d) => { d.line(40, 78, 116, 78); d.line(40, 134, 116, 134); d.svg("M116 52 L170 52 Q228 58 230 106 Q228 154 170 160 L116 160 Z", y, y, 12); d.line(230, 106, 304, 106); d.text(16, 84, "p"); d.text(16, 140, "q"); d.text(262, 92, "p ∧ q", 20); },
  "number-systems": (d) => { d.arrow(18, 116, 326, 116, k); for (let i = 0; i < 9; i++) d.line(42 + i * 32, 104, 42 + i * 32, 128, i === 4 ? y : f); d.dot(170, 116, 13); d.arc(202, 116, 64, 64, Math.PI, TAU, p); d.arc(266, 116, 64, 64, Math.PI, TAU, p); d.text(164, 152, "0"); d.text(292, 152, "4"); d.text(100, 152, "−2"); },
  "linear-programming": (d) => { d.axes(); d.poly([[46, 184], [46, 62], [218, 124], [250, 184]], y, y, 10); d.line(46, 60, 302, 156, r); d.line(168, 30, 262, 206, b); d.dot(218, 124, 14, p); },
};
MATHS["quadratic-equation"] = (d) => { d.axes(60, 128, 324, 14); d.plot((x) => 178 - ((x - 186) ** 2) / 58, 92, 282, r, 9); d.dot(132, 128, 13); d.dot(240, 128, 13); d.text(108, 118, "α"); d.text(250, 118, "β"); };

const BIOLOGY: Record<string, (d: Pen) => void> = {
  "living-world": (d) => { d.svg("M120 192 L238 192", k); d.svg("M214 190 Q264 140 214 78", k); d.poly([[136, 40], [166, 24], [214, 108], [184, 124]], b, b, 9); d.box(134, 14, 26, 18, y); d.line(140, 146, 214, 146, k, 5); d.line(202, 116, 194, 138, r, 5); d.dot(168, 141, 10, g); d.ring(224, 108, 26, r); },
  "biological-classification": (d) => { d.svg("M92 74 L226 74 Q262 74 262 110 Q262 146 226 146 L92 146 Q56 146 56 110 Q56 74 92 74 Z", g, g, 14); d.curve([[262, 110], [282, 92], [298, 124], [322, 104]], y); [84, 116, 148, 180, 212, 240].forEach((x) => { d.line(x, 74, x - 5, 58, f); d.line(x, 146, x + 5, 162, f); }); d.curve([[104, 108], [128, 94], [150, 122], [176, 98], [204, 116], [182, 126], [150, 104], [124, 122], [104, 108]], p); },
  "plant-kingdom": (d) => { d.curve([[170, 206], [164, 150], [172, 90], [192, 16]], g); for (let i = 0; i < 7; i++) { const h = 176 - i * 23; const w = 92 - i * 12; const x = 168 + i * 2; d.curve([[x, h], [x - w * 0.6, h - 20], [x - w, h - 14]], g); d.curve([[x, h], [x + w * 0.6, h - 26], [x + w, h - 24]], g); } },
  flower: (d) => { around(6, (a) => { const [x, h] = [170 + 50 * Math.cos(a), 84 + 50 * Math.sin(a)]; d.ring(x, h, 54, p, p, 9); }, 0.3); d.ring(170, 84, 46, y, y, 5); d.line(170, 146, 170, 208, g, 4); d.svg("M170 190 Q216 160 246 176 Q214 206 170 190 Z", g, g, 7); },
  "anatomy-of-flowering-plants": (d) => { d.ring(170, 108, 188, g); d.ring(170, 108, 166, f); around(9, (a) => { d.oval(170 + 62 * Math.cos(a), 108 + 62 * Math.sin(a), 28, 28, r, r, 6); d.dot(170 + 46 * Math.cos(a), 108 + 46 * Math.sin(a), 9, b); }); d.ring(170, 108, 42, f, f, 9); },
  cell: (d) => { d.svg("M58 108 Q54 34 156 30 Q288 24 292 104 Q296 188 176 190 Q62 192 58 108 Z", g); d.ring(146, 104, 72, p, p, 9); d.dot(152, 104, 20, y); d.oval(236, 76, 56, 26, r); d.path([[214, 76], [222, 68], [230, 84], [240, 68], [250, 84], [258, 76]], r); d.oval(230, 150, 50, 24, r); d.ring(92, 156, 18, b, b, 5); d.ring(204, 116, 15, b, b, 5); d.curve([[180, 160], [150, 170], [120, 162]], t); },
  "cell-cycle-and-cell-division": (d) => { d.svg("M170 72 Q142 28 86 40 Q26 56 28 108 Q30 166 88 176 Q142 186 170 144 Q200 186 254 176 Q312 166 312 108 Q312 54 254 40 Q200 28 170 72 Z", g); [80, 100, 120].forEach((x) => d.line(x, 84, x - 6, 132, p, 4)); [222, 242, 262].forEach((x) => d.line(x, 84, x + 6, 132, b, 4)); d.dash(126, 108, 214, 108, y); },
  "transport-in-plants": (d) => { d.line(16, 146, 324, 146, r); d.line(170, 146, 170, 40, g, 5); d.svg("M170 74 Q120 60 100 26 Q154 22 170 74 Z", g, g, 7); d.svg("M170 90 Q222 76 246 40 Q190 36 170 90 Z", g, g, 7); [-58, -22, 22, 58].forEach((x) => d.curve([[170, 146], [170 + x * 0.5, 172], [170 + x, 204]], k)); d.arrow(188, 196, 176, 158, b); d.arrow(158, 134, 158, 84, b); d.dot(112, 184, 12, b); d.dot(236, 178, 12, b); d.dot(262, 196, 12, b); },
  "photosynthesis-in-higher-plants": (d) => { d.ring(56, 48, 52, y, y, 6); around(8, (a) => d.line(56 + 34 * Math.cos(a), 48 + 34 * Math.sin(a), 56 + 48 * Math.cos(a), 48 + 48 * Math.sin(a), y)); d.svg("M104 170 Q136 72 286 58 Q286 180 104 170 Z", g, g, 10); d.curve([[78, 190], [150, 140], [286, 58]], k); d.arrow(92, 82, 142, 116, y); d.arrow(226, 158, 268, 190, b); d.text(276, 200, "O₂", 21); d.text(300, 46, "CO₂", 19); },
  "respiration-in-plants": (d) => { d.oval(170, 108, 280, 146, r); d.curve([[52, 108], [72, 66], [92, 144], [116, 62], [140, 150], [166, 58], [192, 152], [218, 62], [242, 146], [264, 70], [288, 108]], y); d.text(136, 206, "ATP", 22); },
  "plant-growth-and-development": (d) => { d.line(16, 176, 324, 176, r); [[62, 26], [142, 62], [236, 122]].forEach(([x, h], i) => { d.line(x!, 176, x!, 176 - h!, g, 4); const s = 14 + i * 13; const tY = 176 - h! + 6; d.svg(`M${x} ${tY} Q${x! - s} ${tY - s} ${x! - s * 2} ${tY - s * 0.4} Q${x! - s} ${tY + s * 0.5} ${x} ${tY} Z`, g, g, 6); d.svg(`M${x} ${tY} Q${x! + s} ${tY - s} ${x! + s * 2} ${tY - s * 0.4} Q${x! + s} ${tY + s * 0.5} ${x} ${tY} Z`, g, g, 6); d.line(x!, 176, x! - 7, 198, k); d.line(x!, 176, x! + 7, 198, k); }); },
  "principles-of-inheritance-and-variation": (d) => { d.box(92, 46, 176, 150, k); d.line(180, 46, 180, 196); d.line(92, 121, 268, 121); ([[136, 84, r], [224, 84, r], [136, 158, r], [224, 158, b]] as const).forEach(([x, h, c]) => d.ring(x, h, 40, c, c, 7)); d.text(126, 38, "T", 24); d.text(218, 38, "t", 24); d.text(66, 92, "T", 24); d.text(68, 166, "t", 24); },
  helix: (d) => { const a = (x: number) => 108 + 60 * Math.sin((x - 20) / 32); const c = (x: number) => 108 - 60 * Math.sin((x - 20) / 32); for (let x = 34, i = 0; x <= 316; x += 18, i++) if (Math.abs(a(x) - c(x)) > 26) d.line(x, a(x), x, c(x), [y, p, b, r][i % 4]); d.plot(a, 14, 328, g); d.plot(c, 14, 328, t); },
  wheat: (d) => { [104, 170, 236].forEach((x, i) => { const top = i === 1 ? 18 : 42; d.line(x, 204, x, top + 20, g, 3); for (let j = 0; j < 5; j++) { d.oval(x - 11, top + 24 + j * 20, 13, 24, y, y, 5); d.oval(x + 11, top + 16 + j * 20, 13, 24, y, y, 5); } }); },
  "microbes-in-human-welfare": (d) => { d.ring(170, 108, 190, k); d.ring(170, 108, 172, f); ([[130, 74, 34, g], [204, 88, 46, y], [146, 138, 42, p], [212, 150, 28, b], [106, 116, 20, r]] as const).forEach(([x, h, s, c]) => d.ring(x, h, s, c, c, 6)); },
  "organisms-and-populations": (d) => { d.axes(); d.curve([[52, 180], [104, 172], [142, 140], [172, 92], [206, 62], [250, 54], [304, 52]], g); d.dash(44, 48, 314, 48, y); d.curve([[52, 182], [94, 170], [122, 128], [138, 74], [146, 22]], r); d.text(300, 40, "K"); },
  ecosystem: (d) => { d.poly([[34, 190], [306, 190], [276, 146], [64, 146]], g, g); d.poly([[70, 140], [270, 140], [242, 98], [98, 98]], y, y); d.poly([[104, 92], [236, 92], [210, 54], [130, 54]], r, r); d.poly([[136, 48], [204, 48], [170, 8]], p, p); },
  "biodiversity-and-conservation": (d) => { d.svg("M166 108 Q120 14 52 38 Q34 92 166 112 Z", r, r, 9); d.svg("M174 108 Q220 14 288 38 Q306 92 174 112 Z", r, r, 9); d.svg("M166 114 Q86 118 84 168 Q122 200 166 122 Z", y, y, 8); d.svg("M174 114 Q254 118 256 168 Q218 200 174 122 Z", y, y, 8); d.line(170, 74, 170, 168, k, 6); d.curve([[168, 74], [156, 46], [140, 36]], k); d.curve([[172, 74], [184, 46], [200, 36]], k); },
  "animal-kingdom": (d) => { d.svg("M52 108 Q120 34 226 92 L292 52 Q276 108 292 164 L226 124 Q120 182 52 108 Z", b, b, 11); d.dot(92, 98, 13); d.curve([[122, 72], [136, 108], [122, 144]], k); d.svg("M150 66 Q178 26 206 78", t); d.ring(38, 62, 12, f); d.ring(26, 40, 8, f); },
  "structural-organisation-in-animals": (d) => { for (let row = 0; row < 3; row++) for (let c = 0; c < 5 + (row % 2); c++) { const x = 58 + c * 56 - (row % 2) * 28; const h = 50 + row * 58; d.hex(x, h, 32, r); d.dot(x, h, 13, p); } },
  "digestion-and-absorption": (d) => { d.svg("M138 8 L142 62 Q92 92 104 146 Q118 200 190 186 Q250 172 246 104 Q240 54 196 62 Q172 68 170 48 L166 8", p, p, 11); d.curve([[186, 188], [226, 204], [266, 190], [300, 204]], r); d.dot(156, 146, 13); d.dot(196, 154, 12, g); d.dot(178, 124, 11, b); },
  "breathing-and-exchange-of-gases": (d) => { d.path([[162, 8], [162, 62]], k); d.path([[178, 8], [178, 62]], k); d.line(162, 62, 124, 92, k); d.line(178, 62, 216, 92, k); d.svg("M146 62 Q82 50 62 126 Q48 192 82 194 Q136 190 146 158 Z", p, p, 10); d.svg("M194 62 Q258 50 278 126 Q292 192 258 194 Q204 190 194 158 Z", p, p, 10); d.path([[124, 92], [104, 122], [88, 150]], b); d.path([[216, 92], [236, 122], [252, 150]], b); d.line(104, 122, 122, 148, b); d.line(236, 122, 218, 148, b); },
  "body-fluids-and-circulation": (d) => { d.svg("M170 192 Q58 116 82 60 Q102 20 142 38 Q162 48 170 68 Q178 48 198 38 Q238 20 258 60 Q282 116 170 192 Z", r, r, 10); d.path([[14, 112], [104, 112], [122, 88], [138, 146], [156, 66], [176, 128], [190, 112], [326, 112]], y, 3.4); },
  "excretory-products-and-their-elimination": (d) => { d.svg("M118 24 Q42 40 48 112 Q54 192 124 190 Q158 186 136 146 Q118 108 138 72 Q156 30 118 24 Z", r, r, 9); d.svg("M222 24 Q298 40 292 112 Q286 192 216 190 Q182 186 204 146 Q222 108 202 72 Q184 30 222 24 Z", r, r, 9); d.curve([[132, 108], [158, 124], [164, 204]], y); d.curve([[208, 108], [182, 124], [176, 204]], y); },
  "locomotion-and-movement": (d) => { d.svg("M78 142 Q46 142 48 170 Q58 196 84 182 Q100 206 118 184 Q124 168 112 158 L236 76 Q254 88 270 74 Q288 54 266 40 Q272 16 246 16 Q220 20 226 46 Q216 54 212 60 Z", k, f, 14); d.arc(170, 108, 150, 150, 3.5, 4.5, y); d.arrow(152, 34, 158, 33, y); },
  "neural-control-and-coordination": (d) => { d.ring(74, 100, 52, p, p, 7); d.dot(74, 100, 14); ([[36, 46], [82, 30], [22, 100], [36, 158], [84, 172]] as Pt[]).forEach(([x, h]) => d.line(74 + (x - 74) * 0.45, 100 + (h - 100) * 0.45, x, h, p)); d.line(100, 104, 272, 122, k, 2); [126, 164, 202, 240].forEach((x) => d.oval(x, 107 + (x - 126) * 0.1, 30, 20, y, y, 5)); ([[318, 84], [324, 124], [312, 166]] as Pt[]).forEach(([x, h]) => { d.line(272, 122, x, h, b); d.dot(x, h, 12, b); }); d.path([[150, 46], [168, 46], [174, 30], [184, 70], [192, 46], [214, 46]], g); },
  "chemical-coordination-and-integration": (d) => { d.oval(76, 108, 96, 84, r, r, 9); ([[142, 82], [170, 126], [196, 76], [214, 134], [236, 98]] as Pt[]).forEach(([x, h]) => d.poly([[x, h - 11], [x + 11, h + 8], [x - 11, h + 8]], y, y, 4)); d.svg("M306 34 L306 80 L282 92 L306 106 L282 120 L306 134 L306 186", b); d.arrow(120, 168, 252, 168, k); },
  "human-reproduction": (d) => { d.ring(224, 108, 134, p, p, 14); d.ring(224, 108, 152, f); d.dot(230, 108, 26, r); d.oval(120, 108, 34, 24, b, b, 4); d.curve([[102, 108], [82, 92], [64, 122], [42, 98], [18, 112]], b); d.oval(140, 40, 26, 18, b); d.curve([[127, 36], [108, 24], [92, 38], [74, 22]], b); },
  evolution: (d) => { const s: Pt[] = []; for (let a = 0; a < 5.4 * Math.PI; a += 0.35) { const q = 5 + a * 5.4; s.push([170 + q * Math.cos(a), 110 + q * Math.sin(a)]); } d.curve(s, r, 3); for (let a = 3.6 * Math.PI; a < 5.3 * Math.PI; a += 0.42) { const [i, q] = [5 + (a - TAU) * 5.4, 5 + a * 5.4]; d.line(170 + i * Math.cos(a), 110 + i * Math.sin(a), 170 + q * Math.cos(a), 110 + q * Math.sin(a), y); } },
  "human-health-and-disease": (d) => { d.ring(170, 108, 104, r, r, 9); around(10, (a) => { d.line(170 + 53 * Math.cos(a), 108 + 53 * Math.sin(a), 170 + 78 * Math.cos(a), 108 + 78 * Math.sin(a), k); d.dot(170 + 84 * Math.cos(a), 108 + 84 * Math.sin(a), 15, p); }); d.curve([[140, 108], [156, 90], [172, 122], [190, 96], [202, 114]], y); },
  biotechnology: (d) => { d.arc(150, 112, 162, 162, 0.45, 5.75, b); d.arc(150, 112, 138, 138, 0.45, 5.75, b); d.arc(192, 108, 162, 162, -0.5, 0.42, r); d.arc(192, 108, 138, 138, -0.5, 0.42, r); d.text(128, 118, "DNA", 22); d.path([[214, 24], [242, 58], [232, 72]], y); d.path([[262, 28], [236, 58], [246, 74]], y); d.ring(210, 16, 18, y); d.ring(268, 20, 18, y); },
};
const bio = (to: string, ...from: string[]) => from.forEach((name) => (BIOLOGY[name] = BIOLOGY[to]!));
bio("flower", "morphology-of-flowering-plants", "sexual-reproduction-in-flowering-plants");
bio("cell", "cell-the-unit-of-life", "cells-and-tissues");
bio("transport-in-plants", "mineral-nutrition", "plants");
bio("helix", "molecular-basis-of-inheritance", "heredity");
bio("wheat", "strategies-for-enhancement-in-food-production", "nutrition-and-health");
bio("human-reproduction", "reproductive-health");
bio("biotechnology", "biotechnology-principles-and-processes", "biotechnology-and-its-applications");
bio("body-fluids-and-circulation", "human-body");
bio("animal-kingdom", "animals");
BIOLOGY["environmental-issues"] = CHEMISTRY["environmental-chemistry"]!;
BIOLOGY.biomolecules = CHEMISTRY.biomolecules!;

const book = (d: Pen) => { d.svg("M170 56 Q112 26 44 44 L44 172 Q112 154 170 184 Q228 154 296 172 L296 44 Q228 26 170 56 Z", k); d.line(170, 56, 170, 184, k); [74, 98, 122].forEach((h) => { d.line(64, h - 2, 150, h + 10, y, 1.8); d.line(190, h + 10, 276, h - 2, y, 1.8); }); };
const globe = (d: Pen) => { d.ring(164, 98, 160, b); d.oval(164, 98, 72, 160, f); d.line(84, 98, 244, 98, f); d.curve([[96, 62], [164, 52], [232, 62]], f); d.curve([[96, 134], [164, 144], [232, 134]], f); d.arc(164, 98, 190, 190, -1.2, 1.3, y); d.line(178, 194, 200, 208, y, 4); d.svg("M120 60 Q150 44 160 70 Q150 94 130 92 Q110 84 120 60 Z", g, g, 6); };
const OTHER: Record<string, (d: Pen) => void> = {
  english: book,
  "english-synonyms": (d) => { d.oval(116, 86, 176, 100, y); d.path([[84, 132], [66, 164], [114, 136]], y); d.oval(236, 134, 156, 88, b); d.path([[262, 176], [288, 204], [236, 178]], b); d.text(72, 94, "happy", 26); d.text(206, 142, "glad", 26); },
  "english-antonyms": (d) => { d.arrow(170, 108, 40, 108, r); d.arrow(170, 108, 300, 108, b); d.dot(170, 108, 14); d.text(48, 84, "ancient", 24); d.text(222, 84, "modern", 24); },
  "english-idioms-and-phrases": (d) => { d.ring(170, 86, 116, y); d.path([[146, 140], [150, 166], [190, 166], [194, 140]], k); d.line(154, 180, 186, 180, k); d.path([[152, 100], [162, 74], [170, 96], [178, 74], [188, 100]], r); around(7, (a) => d.line(170 + 72 * Math.cos(a), 86 + 72 * Math.sin(a), 170 + 88 * Math.cos(a), 86 + 88 * Math.sin(a), y), Math.PI * 0.8); },
  logical_reasoning: (d) => { d.ring(74, 108, 72, b, b); d.box(136, 74, 68, 68, r, r); d.poly([[266, 70], [304, 142], [228, 142]], y, y); d.arrow(112, 40, 230, 40, k); d.text(158, 190, "?", 30); },
  history_and_polity: (d) => { d.poly([[52, 70], [288, 70], [170, 16]], y, y, 12); d.line(48, 82, 292, 82, k, 4); [76, 126, 178, 230].forEach((x) => { d.box(x, 90, 26, 84, k, f, 9); }); d.line(48, 182, 292, 182, k, 4); d.line(34, 198, 306, 198, k, 4); },
  geography: globe,
  current_affairs: (d) => { d.svg("M170 8 Q208 48 206 130 L134 130 Q132 48 170 8 Z", k, f, 14); d.ring(170, 68, 28, b, b, 5); d.poly([[134, 92], [104, 142], [134, 130]], r, r, 6); d.poly([[206, 92], [236, 142], [206, 130]], r, r, 6); d.svg("M150 134 Q152 180 170 208 Q188 180 190 134 Z", y, y, 6); d.dot(64, 40, 8); d.dot(286, 64, 8); d.dot(268, 22, 6); d.dot(46, 110, 6); },
};

const BY_SUBJECT: Record<string, Record<string, (d: Pen) => void>> = { physics: PHYSICS, chemistry: CHEMISTRY, mathematics: MATHS, biology: BIOLOGY };
PHYSICS["semiconductor-electronics"] = PHYSICS.semiconductors!;
PHYSICS["communication-systems"] = PHYSICS["communication-system"]!;
PHYSICS["magnetism-and-matter"] = PHYSICS["magnetic-properties-of-matter"]!;

function all(): Record<string, (d: Pen) => void> {
  const out: Record<string, (d: Pen) => void> = {};
  for (const [subject, list] of Object.entries(BY_SUBJECT)) for (const [name, fn] of Object.entries(list)) out[`${subject}-${name}`] = fn;
  for (const [name, fn] of Object.entries(OTHER)) out[name.replaceAll("_", "-")] = fn;
  return out;
}
export const CHAPTER_DRAWINGS = all();

export function drawChapter(key: string, small = false) {
  const pen = new Pen(small);
  CHAPTER_DRAWINGS[key]!(pen);
  return { shapes: pen.shapes, labels: pen.labels };
}
