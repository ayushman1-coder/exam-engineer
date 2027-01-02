import { Pen, type Pt } from "./chapters";
import { C } from "./chalk";

/**
 * The small figures of the formula sheets, on paper of 240 by 150.
 * `npm run sheets` writes them to public/figures.
 */
const { chalk: k, faint: f, yellow: y, blue: b, pink: p, orange: r, green: g, teal: t, violet: v } = C;
const TAU = Math.PI * 2;
type Figure = (d: Pen) => void;

const T = (d: Pen, x: number, yy: number, s: string, size = 15) => d.text(x, yy, s, size);
/** Axes with the origin at (x0, y0) and the names of both. */
const ax = (d: Pen, xl = "", yl = "", x0 = 34, y0 = 126) => {
  d.arrow(x0 - 8, y0, 226, y0, f);
  d.arrow(x0, y0 + 8, x0, 12, f);
  T(d, Math.min(216, 236 - xl.length * 8), y0 + 18, xl);
  T(d, Math.max(2, x0 - 10 - yl.length * 8), 24, yl);
};
const plot = (d: Pen, fn: (x: number) => number, from: number, to: number, c = r, step = 6) => {
  const points: Pt[] = [];
  for (let x = from; x < to; x += step) points.push([x, fn(x)]);
  points.push([to, fn(to)]);
  d.curve(points, c);
};
const tip = (d: Pen, x: number, yy: number, text: string, c = k) => { d.ring(x, yy, 27, c); T(d, x - 4 - (text.length - 1) * 4, yy + 5, text); };
const resistor = (d: Pen, x1: number, y1: number, x2: number, y2: number, c = r) => {
  const pts: Pt[] = [[x1, y1]];
  const [dx, dy] = [x2 - x1, y2 - y1];
  const len = Math.hypot(dx, dy);
  const [ux, uy] = [dx / len, dy / len];
  const at = (s: number, o: number): Pt => [x1 + ux * s - uy * o, y1 + uy * s + ux * o];
  pts.push(at(len * 0.28, 0));
  for (let i = 0; i < 6; i++) pts.push(at(len * (0.28 + (0.44 * (i + 0.5)) / 6), i % 2 ? 6 : -6));
  pts.push(at(len * 0.72, 0), [x2, y2]);
  d.path(pts, c);
};
const helix = (d: Pen) => {
  const w = (x: number) => 36 * Math.sin(((x - 20) * Math.PI) / 62);
  for (let x = 30, i = 0; x < 220; x += 9, i++) if (Math.abs(w(x)) > 9) d.line(x, 66 + w(x), x, 66 - w(x), [y, p, b, r][i % 4]!, 1.8);
  plot(d, (x) => 66 + w(x), 14, 226, g);
  plot(d, (x) => 66 - w(x), 14, 226, t);
  d.arrow(82, 124, 206, 124, k); d.arrow(206, 124, 82, 124, k); d.dash(82, 74, 82, 130); d.dash(206, 74, 206, 130);
};
const benzene = (d: Pen, x: number, yy: number, s: number, c = k) => { d.hex(x, yy, s, c); d.ring(x, yy, s * 1.05, c); };

export const FIGURES: Record<string, Figure> = {
  /* ---------------------------------------------------------------- Physics */
  vernier: (d) => {
    d.box(14, 34, 212, 38, k); d.box(62, 72, 148, 34, b, b, 12);
    for (let i = 0; i <= 20; i++) d.line(24 + i * 10, 72, 24 + i * 10, i % 5 ? 60 : 50, k, 1.8);
    for (let i = 0; i <= 10; i++) d.line(71 + i * 9, 72, 71 + i * 9, i % 5 ? 84 : 90, b, 1.8);
    d.ring(134, 73, 24, p); T(d, 20, 47, "0"); T(d, 70, 47, "1"); T(d, 120, 47, "2"); T(d, 66, 103, "0"); d.arrow(134, 130, 134, 90, p); T(d, 144, 136, "these match", 14);
  },
  vecadd: (d) => {
    d.arrow(26, 120, 150, 120, b); d.arrow(150, 120, 212, 34, p); d.arrow(26, 120, 206, 32, r); T(d, 84, 140, "A"); T(d, 190, 90, "B"); T(d, 76, 70, "A + B"); d.arc(150, 120, 44, 44, -0.95, 0, f); d.dash(150, 120, 214, 120); T(d, 174, 114, "θ");
  },
  vt: (d) => {
    ax(d, "t", "v"); d.poly([[34, 126], [34, 92], [176, 40], [176, 126]], "transparent", r, 10); d.line(34, 92, 190, 35, r, 3); d.dash(176, 40, 176, 126); d.dash(34, 92, 176, 92); T(d, 78, 116, "area = s"); T(d, 72, 56, "slope = a");
  },
  projectile: (d) => {
    d.line(12, 124, 230, 124, f); plot(d, (x) => 38 + ((x - 118) ** 2) / 104, 24, 212, r); d.arrow(24, 123, 54, 68, b); d.arrow(118, 38, 164, 38, b); d.dash(118, 42, 118, 124); T(d, 18, 78, "u"); T(d, 46, 119, "θ"); T(d, 128, 32, "u cos θ", 14); T(d, 124, 88, "H"); T(d, 108, 142, "R");
  },
  atwood: (d) => {
    d.line(60, 12, 180, 12, k); d.line(120, 12, 120, 36, k); d.ring(120, 44, 44, b); d.dot(120, 44, 7); d.line(98, 46, 98, 78, y); d.line(142, 46, 142, 92, y); d.box(84, 78, 28, 26, p, p); d.box(124, 92, 36, 36, r, r); T(d, 54, 96, "m₂"); T(d, 166, 118, "m₁"); d.arrow(184, 76, 184, 112, k); T(d, 192, 98, "a");
  },
  vertical: (d) => {
    d.ring(112, 76, 104, f); d.dot(112, 76, 6, k); d.line(112, 76, 112, 128, k); d.dot(112, 128, 13, r); d.dot(112, 24, 13, r); d.dot(164, 76, 13, r); d.arrow(112, 128, 150, 128, b); d.arrow(112, 24, 78, 24, b); d.arrow(164, 76, 164, 46, b); T(d, 156, 142, "√(5gr)"); T(d, 32, 20, "√(gr)"); T(d, 174, 66, "√(3gr)");
  },
  well: (d) => {
    d.curve([[14, 24], [34, 92], [62, 118], [92, 92], [118, 46], [142, 56], [166, 84], [190, 88], [228, 88]], k); d.dot(62, 108, 15, g); d.dot(119, 37, 15, p); d.dot(204, 79, 15, y); T(d, 34, 142, "stable"); T(d, 94, 20, "unstable"); T(d, 176, 110, "neutral"); T(d, 2, 16, "U");
  },
  cmshapes: (d) => {
    d.arc(44, 74, 68, 68, Math.PI, TAU, k); d.dot(44, 52, 8, r); T(d, 30, 96, "2R/π");
    d.svg("M88 74 A34 34 0 0 1 156 74 Z", b, b); d.dot(122, 60, 8, r); T(d, 104, 96, "4R/3π"); d.poly([[172, 74], [230, 74], [201, 18]], p, p); d.dot(201, 55, 8, r); T(d, 190, 96, "h/3"); T(d, 26, 124, "half ring"); T(d, 104, 124, "half disc"); T(d, 180, 124, "triangle");
  },
  inertia: (d) => {
    d.ring(34, 50, 48, k); d.ring(94, 50, 48, b, b, 6); d.ring(154, 50, 48, p); d.arc(154, 50, 48, 18, 0, Math.PI, p); d.ring(210, 50, 48, r, r, 5); d.arc(210, 50, 48, 18, 0, Math.PI, r);
    T(d, 18, 92, "ring"); T(d, 80, 92, "disc"); T(d, 136, 92, "shell"); T(d, 194, 92, "solid"); T(d, 16, 116, "MR²"); T(d, 74, 116, "½MR²"); T(d, 132, 116, "⅔MR²"); T(d, 190, 116, "⅖MR²");
  },
  gvsr: (d) => {
    ax(d, "r", "g"); d.line(34, 126, 96, 36, r, 3); plot(d, (x) => 126 - (90 * 62 * 62) / ((x - 34) ** 2), 96, 214, b); d.dash(96, 36, 96, 126); T(d, 90, 143, "R"); T(d, 42, 60, "∝ r"); T(d, 138, 78, "∝ 1/r²");
  },
  stress: (d) => {
    ax(d, "strain", "", 30); T(d, 36, 16, "stress", 13); d.line(30, 126, 74, 62, r, 3); d.curve([[74, 62], [92, 52], [110, 56], [140, 34], [172, 30], [202, 50]], r); d.dot(74, 62, 8); d.dot(92, 52, 8, b); d.dot(168, 30, 8, g); d.ring(202, 50, 10, p); T(d, 72, 82, "limit", 13); T(d, 82, 42, "yield", 13); T(d, 144, 22, "strongest", 13); T(d, 198, 70, "breaks", 13);
  },
  efflux: (d) => {
    d.path([[22, 16], [22, 128], [92, 128], [92, 16]], k); d.line(24, 30, 90, 30, b); for (let i = 0; i < 5; i++) d.dash(30, 46 + i * 17, 84, 46 + i * 17, b);
    d.curve([[92, 78], [132, 84], [168, 102], [194, 128]], b); d.line(14, 128, 232, 128, f); d.dash(104, 30, 104, 78); d.arrow(110, 62, 110, 34, f); d.arrow(110, 46, 110, 76, f); T(d, 120, 58, "h"); T(d, 138, 78, "v = √(2gh)", 14); T(d, 130, 144, "R = 2√(hh′)", 14);
  },
  heating: (d) => {
    ax(d, "heat", "T", 28); d.path([[28, 120], [54, 96], [96, 96], [134, 50], [202, 50], [222, 28]], r, 3); T(d, 56, 114, "melts"); T(d, 148, 70, "boils"); d.dash(28, 96, 54, 96); d.dash(28, 50, 134, 50); T(d, 2, 101, "0°", 13); T(d, 0, 55, "100°", 11);
  },
  maxwell: (d) => {
    const m = (a: number, h: number) => (x: number) => { const u = (x - 30) / a; return 126 - h * u * u * Math.exp(1 - u * u); };
    ax(d, "speed", "", 30); plot(d, m(50, 92), 30, 190, b); plot(d, m(88, 56), 30, 222, r); T(d, 92, 36, "cold"); T(d, 156, 74, "hot"); T(d, 4, 20, "N");
  },
  pv: (d) => {
    ax(d, "V", "P"); d.line(70, 42, 212, 42, g, 3); plot(d, (x) => 126 - (84 * 42) / (x - 28), 70, 212, r); plot(d, (x) => 126 - 84 * (42 / (x - 28)) ** 1.9, 70, 212, b); d.line(70, 42, 70, 122, p, 3); d.dot(70, 42, 9); T(d, 130, 36, "P same"); T(d, 148, 80, "T same"); T(d, 84, 122, "no heat", 13); T(d, 40, 142, "V same", 13);
  },
  shmenergy: (d) => {
    d.line(16, 126, 224, 126, f); d.line(36, 30, 204, 30, k, 3); plot(d, (x) => 126 - (96 * (x - 120) ** 2) / 84 ** 2, 36, 204, b); plot(d, (x) => 30 + (96 * (x - 120) ** 2) / 84 ** 2, 36, 204, r); T(d, 196, 64, "U"); T(d, 112, 48, "K"); T(d, 100, 22, "total"); T(d, 26, 143, "−A"); T(d, 114, 143, "0"); T(d, 200, 143, "A");
  },
  standing: (d) => {
    const wave = (yy: number, n: number, c: string) => { for (const s of [1, -1]) plot(d, (x) => yy + s * 14 * Math.sin(((x - 20) * Math.PI * n) / 132), 20, 152, c); };
    wave(28, 1, b); wave(70, 2, r); for (const x of [20, 152]) d.line(x, 10, x, 90, k, 3);
    for (const s of [1, -1]) plot(d, (x) => 118 + s * 14 * Math.sin(((x - 20) * Math.PI) / 264), 20, 152, p); d.line(20, 102, 20, 134, k, 3); d.line(20, 102, 152, 102, k); d.line(20, 134, 152, 134, k); T(d, 166, 33, "L = λ/2"); T(d, 166, 75, "L = λ"); T(d, 166, 123, "L = λ/4");
  },
  esphere: (d) => {
    ax(d, "r", "E"); d.line(34, 125, 98, 40, r, 3); plot(d, (x) => 126 - (86 * 64 * 64) / (x - 34) ** 2, 98, 214, b); d.dash(98, 40, 98, 126); d.line(36, 122, 97, 122, p, 3); T(d, 92, 143, "R"); T(d, 36, 64, "solid", 14); T(d, 40, 114, "shell 0", 13); T(d, 140, 84, "kQ/r²");
  },
  caps: (d) => {
    const cap = (x: number, yy: number, c: string) => { d.line(x - 4, yy - 13, x - 4, yy + 13, c, 3.4); d.line(x + 4, yy - 13, x + 4, yy + 13, c, 3.4); };
    d.line(10, 40, 46, 40); d.line(54, 40, 86, 40); d.line(94, 40, 126, 40); cap(50, 40, b); cap(90, 40, p); T(d, 138, 34, "series:", 14); T(d, 138, 52, "1/C adds", 14);
    d.path([[30, 104], [30, 84], [64, 84]], k); d.path([[72, 84], [108, 84], [108, 104]], k); d.path([[30, 104], [30, 126], [64, 126]], k); d.path([[72, 126], [108, 126], [108, 104]], k); d.line(10, 104, 30, 104); d.line(108, 104, 126, 104); cap(68, 84, b); cap(68, 126, p); T(d, 138, 100, "side by side:", 14); T(d, 138, 118, "C adds", 14);
  },
  bridge: (d) => {
    resistor(d, 50, 72, 120, 22); resistor(d, 120, 22, 190, 72, b); resistor(d, 50, 72, 120, 122, p); resistor(d, 120, 122, 190, 72, g); d.line(120, 22, 120, 56, f); d.line(120, 88, 120, 122, f); tip(d, 120, 72, "G", y); d.line(18, 72, 50, 72); d.line(190, 72, 224, 72); T(d, 62, 40, "P"); T(d, 164, 40, "Q"); T(d, 62, 116, "R"); T(d, 164, 116, "S");
  },
  righthand: (d) => {
    d.line(120, 138, 120, 76, r, 4); d.arrow(120, 62, 120, 12, r); d.oval(120, 78, 150, 44, b); d.oval(120, 78, 84, 24, b); d.arrow(112, 100, 126, 100, b); d.arrow(114, 90, 126, 90, b); T(d, 130, 26, "I"); T(d, 200, 90, "B"); T(d, 12, 24, "thumb: I", 14); T(d, 12, 42, "fingers: B", 14);
  },
  hyst: (d) => {
    d.arrow(14, 76, 228, 76, f); d.arrow(120, 142, 120, 8, f); d.curve([[40, 126], [84, 122], [136, 112], [158, 76], [172, 42], [202, 24]], r); d.curve([[202, 24], [156, 28], [104, 40], [82, 76], [68, 110], [40, 126]], r); d.dot(120, 36, 9, g); d.dot(82, 76, 9, p); T(d, 126, 52, "kept", 14); T(d, 30, 70, "force", 14); T(d, 216, 94, "H"); T(d, 128, 18, "B");
  },
  rod: (d) => {
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { const [x, yy] = [58 + i * 28, 48 + j * 26]; d.line(x - 4, yy - 4, x + 4, yy + 4, f, 1.8); d.line(x + 4, yy - 4, x - 4, yy + 4, f, 1.8); }
    d.path([[186, 28], [32, 28], [32, 120], [186, 120]], k); d.line(144, 20, 144, 128, r, 5); d.arrow(150, 74, 198, 74, b); T(d, 202, 78, "v"); T(d, 152, 46, "l"); T(d, 60, 142, "e = Blv"); resistor(d, 32, 40, 32, 108, p);
  },
  phasor: (d) => {
    d.arrow(60, 94, 176, 94, r); d.arrow(60, 94, 60, 18, b); d.arrow(60, 94, 60, 130, p); d.arrow(60, 94, 176, 54, k); d.dash(60, 54, 176, 54); d.dash(176, 54, 176, 94); T(d, 180, 92, "V"); T(d, 190, 97, "R", 11); T(d, 24, 26, "V", 15); T(d, 34, 31, "L", 11); T(d, 24, 134, "V", 15); T(d, 34, 139, "C", 11); T(d, 180, 52, "V"); T(d, 92, 90, "φ"); T(d, 204, 98, "I");
  },
  emwave: (d) => {
    d.arrow(12, 80, 230, 80, f); plot(d, (x) => 80 - 44 * Math.sin(((x - 20) * TAU) / 94), 20, 208, r); for (let x = 32; x < 208; x += 12) d.line(x, 80, x, 80 - 44 * Math.sin(((x - 20) * TAU) / 94), r, 1.2);
    for (let i = 0; i < 2; i++) { const x0 = 20 + i * 94; d.curve([[x0, 80], [x0 + 14, 92], [x0 + 32, 92], [x0 + 47, 80], [x0 + 68, 68], [x0 + 86, 70], [x0 + 94, 80]], b); } T(d, 50, 28, "E"); T(d, 62, 106, "B"); T(d, 222, 98, "c");
  },
  lens: (d) => {
    d.line(8, 76, 232, 76, f); d.svg("M120 20 Q138 76 120 132 Q102 76 120 20 Z", b, b); d.arrow(36, 76, 36, 40, y); d.path([[36, 40], [120, 40], [216, 118]], r); d.path([[36, 40], [120, 76], [216, 116]], p); d.arrow(208, 76, 208, 110, g); d.dot(165, 76, 7, k); d.dot(75, 76, 7, k); T(d, 158, 68, "F"); T(d, 68, 94, "F"); T(d, 20, 92, "u"); T(d, 214, 70, "v");
  },
  ydse: (d) => {
    d.line(50, 14, 50, 50, k, 4); d.line(50, 58, 50, 92, k, 4); d.line(50, 100, 50, 138, k, 4); d.line(200, 14, 200, 138, k, 3); d.line(50, 54, 200, 36, r); d.line(50, 96, 200, 36, b); d.dash(50, 75, 200, 75); T(d, 28, 80, "d"); T(d, 184, 58, "y"); d.arrow(50, 142, 196, 142, f); T(d, 118, 132, "D"); for (let i = 0; i < 6; i++) d.line(206, 30 + i * 18 + 2, 222, 30 + i * 18 + 2, i % 2 ? f : y, 4);
  },
  photo: (d) => {
    ax(d, "ν", "V₀", 40, 92); d.line(76, 92, 184, 22, r, 3); d.dash(40, 115, 76, 92, r); d.line(120, 92, 218, 28, b, 3); d.dash(64, 128, 120, 92, b); d.dot(76, 92, 9); d.dot(120, 92, 9); T(d, 68, 84, "ν₀"); T(d, 4, 120, "−φ/e", 14);
  },
  levels: (d) => {
    [[130, "1", "−13.6"], [76, "2", "−3.4"], [54, "3", "−1.5"], [42, "4", ""], [34, "", ""]].forEach(([yy, n, e]) => { d.line(36, yy as number, 176, yy as number, k, 2); T(d, 20, (yy as number) + 5, n as string, 13); T(d, 182, (yy as number) + 5, e as string, 13); });
    d.line(36, 18, 176, 18, f); T(d, 182, 22, "0 eV", 13); d.arrow(56, 76, 56, 128, v); d.arrow(70, 54, 70, 128, v); d.arrow(84, 42, 84, 128, v); d.arrow(112, 54, 112, 74, r); d.arrow(126, 42, 126, 74, r); d.arrow(152, 42, 152, 53, p); T(d, 92, 112, "Lyman", 13); T(d, 132, 92, "Balmer", 13);
  },
  becurve: (d) => {
    ax(d, "A", "", 30); T(d, 2, 16, "B/A", 13); d.curve([[34, 118], [42, 78], [52, 50], [72, 32], [92, 28], [130, 34], [176, 46], [214, 58]], r); d.dot(88, 28, 9, g); T(d, 76, 20, "Fe 56", 14); d.arrow(44, 98, 62, 62, b); d.arrow(208, 78, 168, 62, p); T(d, 62, 96, "join", 14); T(d, 166, 94, "split", 14);
  },
  diode: (d) => {
    d.arrow(14, 84, 228, 84, f); d.arrow(128, 142, 128, 10, f); d.curve([[128, 84], [156, 82], [170, 74], [178, 48], [184, 16]], r); d.path([[128, 86], [54, 88], [46, 96], [42, 138]], b, 3); T(d, 190, 40, "0.7 V", 14); T(d, 50, 126, "breaks", 14); T(d, 214, 100, "V"); T(d, 134, 20, "I");
  },
  gates: (d) => {
    const and = (x: number, yy: number, c: string, n: boolean) => { d.svg(`M${x} ${yy} L${x + 20} ${yy} A17 17 0 0 1 ${x + 20} ${yy + 34} L${x} ${yy + 34} Z`, c); d.line(x - 14, yy + 9, x, yy + 9); d.line(x - 14, yy + 25, x, yy + 25); if (n) d.ring(x + 42, yy + 17, 8, c); d.line(x + (n ? 47 : 38), yy + 17, x + 58, yy + 17); };
    const or = (x: number, yy: number, c: string, n: boolean) => { d.svg(`M${x} ${yy} Q${x + 12} ${yy + 17} ${x} ${yy + 34} Q${x + 28} ${yy + 34} ${x + 40} ${yy + 17} Q${x + 28} ${yy} ${x} ${yy} Z`, c); d.line(x - 14, yy + 9, x + 4, yy + 9); d.line(x - 14, yy + 25, x + 4, yy + 25); if (n) d.ring(x + 45, yy + 17, 8, c); d.line(x + (n ? 50 : 40), yy + 17, x + 60, yy + 17); };
    and(26, 14, b, false); and(144, 14, p, true); or(26, 84, g, false); or(144, 84, r, true); T(d, 28, 66, "AND: AB", 14); T(d, 140, 66, "NAND", 14); T(d, 28, 138, "OR: A+B", 14); T(d, 142, 138, "NOR", 14);
  },
  am: (d) => {
    const env = (x: number) => 30 + 15 * Math.sin(((x - 16) * TAU) / 104); const pts: Pt[] = []; for (let x = 16, i = 0; x <= 224; x += 4, i++) pts.push([x, 76 + (i % 2 ? 1 : -1) * env(x)]);
    d.path(pts, b, 1.8); plot(d, (x) => 76 - env(x), 16, 224, r); plot(d, (x) => 76 + env(x), 16, 224, r); d.dash(16, 76, 224, 76); T(d, 62, 142, "edge = message", 14);
  },
  /* -------------------------------------------------------------- Chemistry */
  mole: (d) => {
    d.ring(120, 74, 62, r, r, 12); T(d, 100, 79, "moles", 16); d.arrow(90, 62, 48, 36, k); d.arrow(150, 62, 192, 36, k); d.arrow(120, 106, 120, 128, k); T(d, 8, 28, "mass ÷ M"); T(d, 152, 28, "atoms ÷ N"); T(d, 222, 32, "A", 11); T(d, 132, 138, "litres ÷ 22.7"); 
  },
  aufbau: (d) => {
    const rows = ["1s", "2s 2p", "3s 3p 3d", "4s 4p 4d 4f", "5s 5p 5d"]; rows.forEach((row, i) => row.split(" ").forEach((s, j) => T(d, 50 + j * 42, 26 + i * 26, s, 16)));
    for (let n = 1; n <= 6; n++) { const top = Math.min(n - 1, 4); const x = 50; const from = Math.max(0, n - 5); const len = Math.min(3, Math.floor((n - 1) / 2)); d.arrow(x + 32 + Math.max(from, len) * 42, 26 + (top - Math.max(from, len)) * 26 - 12 + (n > 5 ? 26 : 0), x - 18 + from * 42, 26 + top * 26 + 9, [y, b, p, r, g, t][n - 1]); }
  },
  trends: (d) => {
    d.box(56, 40, 130, 82, k); d.arrow(180, 28, 62, 28, r); T(d, 64, 18, "size"); d.arrow(44, 46, 44, 118, r); T(d, 8, 88, "size"); d.arrow(72, 108, 166, 60, b); T(d, 74, 66, "IE, EA, χ", 15); d.dot(174, 54, 8, g); T(d, 194, 58, "F");
  },
  vsepr: (d) => {
    const mol = (x: number, yy: number, ends: Pt[], c: string) => { ends.forEach(([a, h]) => { d.line(x, yy, x + a, yy + h, k, 2); d.dot(x + a, yy + h, 8, c); }); d.dot(x, yy, 11, k); };
    mol(32, 42, [[-20, 0], [20, 0]], b); mol(110, 44, [[0, -24], [-21, 13], [21, 13]], p); mol(192, 42, [[0, -24], [-24, 8], [20, 14], [-4, 22]], r); mol(66, 104, [[0, -26], [0, 26], [-24, 0], [18, -10], [18, 12]], g); mol(166, 104, [[0, -26], [0, 26], [-24, 8], [24, -8], [-18, -12], [18, 12]], v);
    T(d, 22, 66, "180°", 13); T(d, 98, 76, "120°", 13); T(d, 176, 82, "109.5°", 13); T(d, 92, 126, "5"); T(d, 198, 126, "6");
  },
  isotherm: (d) => {
    ax(d, "V", "P"); [900, 2000, 3600].forEach((c, i) => plot(d, (x) => 126 - c / (x - 30), [42, 52, 68][i]!, 212, [b, y, r][i]!)); T(d, 86, 52, "T₃ > T₂ > T₁", 14);
  },
  hess: (d) => {
    d.arrow(52, 34, 184, 34, r); d.arrow(40, 48, 104, 112, b); d.arrow(132, 112, 198, 48, p); T(d, 30, 40, "A"); T(d, 196, 40, "B"); T(d, 112, 126, "C"); T(d, 108, 24, "ΔH"); T(d, 38, 92, "ΔH₁"); T(d, 174, 92, "ΔH₂"); T(d, 78, 146, "ΔH = ΔH₁ + ΔH₂", 14);
  },
  quotient: (d) => {
    d.line(20, 86, 220, 86, k, 3); d.dot(120, 86, 12, g); T(d, 114, 66, "Q = K"); d.arrow(40, 74, 98, 74, b); d.arrow(200, 74, 146, 74, r); T(d, 30, 60, "Q < K"); T(d, 168, 60, "Q > K"); T(d, 8, 112, "makes more", 14); T(d, 168, 112, "goes back", 14); T(d, 96, 112, "at rest", 14);
  },
  buffer: (d) => {
    ax(d, "", "pH", 34); T(d, 150, 144, "base added", 13); d.curve([[36, 108], [52, 92], [88, 84], [128, 74], [150, 62], [158, 34], [180, 24], [214, 20]], r); d.dash(34, 84, 92, 84); d.dot(92, 83, 9); T(d, 58, 72, "pH = pKₐ", 14); d.dash(154, 48, 154, 126);
  },
  redox: (d) => {
    d.ring(58, 72, 74, b, b, 12); d.ring(182, 72, 74, r, r, 12); d.curve([[72, 32], [98, 14], [142, 14], [166, 32]], k); d.arrow(160, 26, 168, 35, k); T(d, 112, 30, "e⁻", 17); T(d, 32, 70, "gives", 14); T(d, 38, 88, "e⁻", 15); T(d, 158, 70, "takes", 14); T(d, 166, 88, "e⁻", 15); T(d, 18, 130, "is oxidised", 14); T(d, 146, 130, "is reduced", 14);
  },
  cells: (d) => {
    const cube = (x: number, c: string) => { const [s, o] = [46, 14]; const yy = 44; d.box(x, yy, s, s, k); d.path([[x, yy], [x + o, yy - o], [x + s + o, yy - o], [x + s + o, yy + s - o], [x + s, yy + s]], k); d.line(x + s, yy, x + s + o, yy - o); [[0, 0], [s, 0], [0, s], [s, s], [o, -o], [s + o, -o], [s + o, s - o]].forEach(([a, h]) => d.dot(x + a!, yy + h!, 8, c)); return [x + s / 2, yy + s / 2] as const; };
    cube(8, b); const m = cube(88, b); d.dot(m[0] + 7, m[1] - 7, 13, r); const q = cube(168, b); d.dot(q[0], q[1], 9, r); d.dot(q[0] + 7, 37, 9, r); d.dot(221, q[1] - 7, 9, r); T(d, 18, 116, "sc: 1"); T(d, 94, 116, "bcc: 2"); T(d, 176, 116, "fcc: 4"); T(d, 16, 136, "52%"); T(d, 98, 136, "68%"); T(d, 180, 136, "74%");
  },
  raoult: (d) => {
    d.box(36, 20, 170, 104, f); d.line(36, 96, 206, 50, k, 3); d.curve([[36, 96], [80, 54], [140, 34], [206, 50]], r); d.curve([[36, 96], [90, 100], [150, 86], [206, 50]], b); T(d, 104, 32, "+", 20); T(d, 130, 110, "−", 20); T(d, 92, 72, "ideal", 14); T(d, 28, 142, "x = 0", 13); T(d, 188, 142, "x = 1", 13); T(d, 14, 30, "P");
  },
  cell: (d) => {
    d.beaker(20, 62, 72, 66, 0.62, b); d.beaker(148, 62, 72, 66, 0.62, r); d.line(50, 40, 50, 112, k, 7); d.line(190, 40, 190, 112, y, 7); d.path([[50, 40], [50, 18], [104, 18]], k); d.path([[136, 18], [190, 18], [190, 40]], k); tip(d, 120, 18, "V", g); d.path([[78, 104], [78, 50], [162, 50], [162, 104]], p, 4); d.arrow(62, 30, 92, 30, v); T(d, 96, 46, "salt bridge", 11); T(d, 26, 145, "anode −", 14); T(d, 150, 145, "cathode +", 14);
  },
  orders: (d) => {
    const mini = (x: number, label: string, up: boolean, c: string, n: string) => { d.path([[x, 24], [x, 92], [x + 60, 92]], f); if (up) d.line(x, 78, x + 54, 34, c, 3); else d.line(x, 34, x + 54, 80, c, 3); T(d, x, 18, label, 13); T(d, x + 54, 108, "t", 13); T(d, x + 8, 130, n, 14); };
    mini(14, "[A]", false, r, "zero"); mini(94, "ln[A]", false, b, "first"); mini(174, "1/[A]", true, p, "second");
  },
  freundlich: (d) => { ax(d, "P", "x/m", 42); d.curve([[42, 126], [60, 84], [92, 56], [140, 42], [214, 38]], r); d.curve([[42, 126], [70, 104], [110, 84], [160, 74], [214, 70]], b); T(d, 168, 32, "cold"); T(d, 172, 90, "hot"); },
  ellingham: (d) => {
    ax(d, "T", "", 34, 132); T(d, 2, 20, "ΔG", 13); d.line(34, 44, 212, 26, b, 3); d.line(34, 62, 212, 110, k, 3); d.line(34, 98, 212, 62, r, 3); T(d, 44, 36, "Cu → Cu₂O", 12); T(d, 42, 86, "C → CO", 12); T(d, 150, 62, "Zn", 13); d.dot(113, 83, 9, g); d.arrow(113, 126, 113, 92, g); T(d, 120, 126, "carbon works after this", 11);
  },
  peroxide: (d) => {
    d.poly([[120, 24], [212, 42], [212, 126], [120, 108]], f); d.poly([[120, 24], [34, 46], [34, 130], [120, 108]], f); d.line(120, 46, 120, 90, r, 4); d.line(120, 46, 66, 42, b, 3); d.line(120, 90, 178, 82, b, 3); d.dot(120, 46, 16, r); d.dot(120, 90, 16, r); d.dot(64, 42, 12, k); d.dot(180, 82, 12, k); T(d, 126, 62, "O"); T(d, 102, 112, "O", 15); T(d, 44, 40, "H"); T(d, 190, 88, "H"); T(d, 84, 20, "111.5°", 13);
  },
  flames: (d) => {
    const flame = (x: number, c: string, n: string) => { d.svg(`M${x} 96 Q${x - 22} 74 ${x - 4} 46 Q${x + 1} 34 ${x} 20 Q${x + 22} 48 ${x + 16} 74 Q${x + 12} 92 ${x} 96 Z`, c, c, 5); T(d, x - 8, 118, n); };
    flame(24, "#d23c50", "Li"); flame(64, "#d79a00", "Na"); flame(104, "#9a5fc4", "K"); flame(144, "#c4552d", "Ca"); flame(184, "#dc2f3c", "Sr"); flame(220, "#5f9e2f", "Ba"); T(d, 8, 140, "crimson yellow violet brick crimson green", 12);
  },
  diborane: (d) => {
    d.dot(84, 76, 18, r); d.dot(156, 76, 18, r); d.curve([[86, 68], [120, 34], [154, 68]], b); d.curve([[86, 84], [120, 118], [154, 84]], b); d.dot(120, 42, 13, k); d.dot(120, 110, 13, k); d.line(78, 70, 46, 44); d.line(78, 84, 46, 110); d.line(162, 70, 194, 44); d.line(162, 84, 194, 110); T(d, 32, 44, "H"); T(d, 32, 122, "H"); T(d, 200, 44, "H"); T(d, 200, 122, "H"); T(d, 114, 28, "H"); T(d, 114, 138, "H"); T(d, 58, 82, "B"); T(d, 172, 82, "B");
  },
  oxoacids: (d) => {
    const acid = (x: number, arms: [string, string, string], name: string) => { T(d, x - 4, 66, "P", 17); d.line(x - 2, 48, x - 2, 32, r); d.line(x + 4, 48, x + 4, 32, r); T(d, x - 5, 26, "O"); d.line(x - 8, 62, x - 20, 70); T(d, x - 38, 84, arms[0], 13); d.line(x + 10, 62, x + 20, 70); T(d, x + 14, 84, arms[1], 13); d.line(x, 74, x, 88); T(d, x - 6, 102, arms[2], 13); T(d, x - 20, 130, name, 15); };
    acid(42, ["H", "H", "OH"], "H₃PO₂"); acid(122, ["H", "OH", "OH"], "H₃PO₃"); acid(200, ["HO", "OH", "OH"], "H₃PO₄");
  },
  moment: (d) => {
    d.line(18, 122, 228, 122, f); [0, 1, 2, 3, 4, 5, 4, 3, 2, 1, 0].forEach((n, i) => { if (n) d.box(21 + i * 19, 122 - n * 19, 13, n * 19, [b, p, r, g, v][n - 1], [b, p, r, g, v][n - 1], 6); T(d, 21 + i * 19, 138, String(i), 13); }); T(d, 4, 18, "unpaired electrons", 13);
  },
  cft: (d) => {
    d.line(14, 78, 48, 78, k, 3); d.dash(48, 78, 72, 46); d.dash(48, 78, 72, 98); [0, 1].forEach((i) => d.line(74 + i * 20, 46, 88 + i * 20, 46, r, 3)); [0, 1, 2].forEach((i) => d.line(66 + i * 20, 98, 80 + i * 20, 98, b, 3)); d.arrow(122, 94, 122, 50, k); T(d, 126, 78, "Δₒ", 15); T(d, 76, 36, "e"); T(d, 84, 39, "g", 11); T(d, 76, 118, "t₂"); T(d, 90, 121, "g", 11); T(d, 52, 142, "octahedral", 13);
    [0, 1, 2].forEach((i) => d.line(166 + i * 20, 62, 180 + i * 20, 62, b, 3)); [0, 1].forEach((i) => d.line(176 + i * 20, 86, 190 + i * 20, 86, r, 3)); T(d, 186, 52, "t₂"); T(d, 190, 106, "e"); T(d, 166, 142, "tetrahedral", 13);
  },
  smog: (d) => {
    d.poly([[12, 120], [12, 66], [42, 66], [42, 120]], k, f, 7); d.box(20, 42, 12, 24, k); d.curve([[26, 38], [44, 24], [68, 30], [92, 18]], f); d.curve([[26, 32], [50, 12], [76, 20], [98, 8]], f); d.dash(50, 92, 108, 92, b); d.dash(56, 104, 104, 104, b); T(d, 52, 80, "SO₂"); d.dash(120, 10, 120, 126); d.ring(206, 32, 28, y, y, 5); for (let i = 0; i < 6; i++) { const a = (i * TAU) / 6; d.line(206 + 18 * Math.cos(a), 32 + 18 * Math.sin(a), 206 + 25 * Math.cos(a), 32 + 25 * Math.sin(a), y); }
    d.path([[134, 112], [134, 98], [148, 98], [158, 84], [184, 84], [194, 98], [206, 98], [206, 112], [134, 112]], r); d.ring(152, 114, 15, k); d.ring(190, 114, 15, k); T(d, 130, 70, "NO₂, O₃"); T(d, 20, 142, "London"); T(d, 136, 142, "Los Angeles");
  },
  stability: (d) => {
    const step = (x: number, h: number, n: string, c: string) => { d.box(x, 116 - h, 40, h, c, c, 8); T(d, x + 10, 134, n); }; step(20, 24, "CH₃", k); step(70, 44, "1°", b); step(120, 66, "2°", p); step(170, 90, "3°", r); d.arrow(24, 74, 154, 16, g); T(d, 30, 26, "cation, radical", 14);
  },
  newman: (d) => {
    const view = (x: number, turn: number) => { d.ring(x, 64, 52, k); for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + (i * TAU) / 3; d.line(x, 64, x + 42 * Math.cos(a), 64 + 42 * Math.sin(a), r, 3); const q = a + turn; d.line(x + 26 * Math.cos(q), 64 + 26 * Math.sin(q), x + 43 * Math.cos(q), 64 + 43 * Math.sin(q), b, 3); } };
    view(62, Math.PI / 3); view(178, 0.2); T(d, 30, 134, "staggered"); T(d, 148, 134, "eclipsed");
  },
  sn2: (d) => {
    const c = (x: number, side: number) => { d.dot(x, 66, 12, k); d.line(x, 66, x + side * 16, 36); d.line(x, 66, x + side * 20, 70); d.line(x, 66, x + side * 14, 96); }; T(d, 6, 71, "Nu⁻", 16); d.arrow(36, 66, 62, 66, b); c(82, -1); d.line(82, 66, 106, 66, r); T(d, 108, 71, "X", 16); d.arrow(126, 66, 154, 66, k); d.line(174, 66, 196, 66, b); T(d, 158, 71, "Nu", 14); c(198, 1); T(d, 46, 128, "like an umbrella in the wind", 14);
  },
  phenol: (d) => { benzene(d, 120, 84, 36, k); d.line(120, 48, 120, 28); T(d, 110, 22, "OH"); d.dot(89, 66, 10, r); d.dot(151, 66, 10, r); d.dot(120, 120, 10, r); T(d, 48, 62, "ortho"); T(d, 162, 62, "ortho"); T(d, 102, 142, "para"); },
  carbonyl: (d) => {
    T(d, 112, 84, "C", 20); d.line(128, 74, 158, 74, k); d.line(128, 80, 158, 80, k); T(d, 164, 84, "O", 20); T(d, 112, 62, "δ+", 14); T(d, 166, 62, "δ−", 14); d.line(112, 86, 90, 108); d.line(112, 68, 90, 46); T(d, 74, 44, "R"); T(d, 74, 122, "H"); T(d, 24, 30, "Nu⁻", 16); d.curve([[40, 36], [58, 62], [84, 76], [102, 78]], r); d.arrow(92, 77, 106, 78, r); d.curve([[144, 68], [154, 50], [172, 48]], b); d.arrow(166, 47, 176, 52, b);
  },
  acylorder: (d) => {
    d.path([[14, 30], [64, 30], [64, 56], [116, 56], [116, 82], [170, 82], [170, 108], [230, 108]], k, 3); T(d, 16, 22, "chloride", 14); T(d, 68, 48, "anhydride", 14); T(d, 128, 74, "ester", 14); T(d, 182, 100, "amide", 14); d.arrow(40, 76, 120, 124, g); T(d, 24, 120, "easy", 15);
  },
  aminebase: (d) => { const s = (x: number, h: number, n: string, c: string) => { d.box(x, 120 - h, 42, h, c, c, 8); T(d, x + 10, 138, n); }; s(20, 30, "NH₃", k); s(72, 56, "3°", b); s(124, 74, "1°", p); s(176, 98, "2°", r); T(d, 20, 22, "methyl amines in water", 13); },
  glucose: (d) => {
    d.poly([[72, 78], [104, 48], [150, 48], [182, 78], [150, 108], [104, 108]], k); d.line(104, 108, 150, 108, k, 5); T(d, 152, 44, "O", 16); d.line(182, 78, 182, 104, r, 3); T(d, 178, 120, "OH"); d.line(72, 78, 72, 54); T(d, 56, 50, "HO", 14); d.line(104, 48, 104, 26); T(d, 88, 20, "CH₂OH", 14); d.line(150, 108, 150, 128); T(d, 142, 144, "OH", 14); d.line(104, 108, 104, 88); T(d, 94, 84, "OH", 14); T(d, 190, 82, "1"); T(d, 156, 102, "2", 13); T(d, 106, 124, "3", 13); T(d, 56, 84, "4", 13); T(d, 108, 64, "5", 13);
  },
  chain: (d) => { T(d, 14, 40, "CH₂ = CH₂  +  CH₂ = CH₂", 16); d.arrow(120, 52, 120, 78, r); const pts: Pt[] = Array.from({ length: 11 }, (_, i) => [20 + i * 20, i % 2 ? 92 : 112]); d.path(pts, b, 3); pts.slice(1, -1).forEach(([x, yy]) => d.dot(x, yy, 9, k)); T(d, 54, 140, "one long chain"); },
  pill: (d) => {
    const pill = (x: number, yy: number, c: string) => { d.svg(`M${x} ${yy} h26 a11 11 0 0 1 0 22 h-26 a11 11 0 0 1 0 -22 Z`, k); d.svg(`M${x} ${yy} h13 v22 h-13 a11 11 0 0 1 0 -22 Z`, c, c, 5); };
    pill(28, 18, r); pill(28, 60, b); pill(28, 102, g); T(d, 78, 34, "pain: aspirin", 15); T(d, 78, 76, "acid: ranitidine", 15); T(d, 78, 118, "germs: penicillin", 15);
  },
  groups: (d) => {
    const s = ["HCl", "H₂S, acid", "NH₄OH", "H₂S, base", "(NH₄)₂CO₃"]; const m = ["Pb", "Cu, As", "Fe, Al", "Co, Ni, Mn, Zn", "Ba, Sr, Ca"]; s.forEach((n, i) => { const yy = 20 + i * 27; d.ring(18, yy, 20, [b, p, r, g, v][i]); T(d, 10 + (i > 1 ? -1 : 3), yy + 5, ["I", "II", "III", "IV", "V"][i]!, 12); T(d, 38, yy + 5, n, 14); d.arrow(114, yy, 136, yy, f); T(d, 142, yy + 5, m[i]!, 14); });
  },
  /* ------------------------------------------------------------ Mathematics */
  log: (d) => { d.arrow(14, 76, 228, 76, f); d.arrow(60, 140, 60, 10, f); plot(d, (x) => 76 - 30 * Math.log((x - 60) / 40), 66, 218, r); plot(d, (x) => 76 + 30 * Math.log((x - 60) / 40), 66, 218, b); d.dot(100, 76, 8); T(d, 104, 70, "1", 14); T(d, 168, 26, "a > 1", 14); T(d, 152, 138, "0 < a < 1", 14); },
  venn: (d) => { d.ring(92, 74, 104, b, b, 11); d.ring(150, 74, 104, r, r, 11); T(d, 56, 80, "A", 18); T(d, 176, 80, "B", 18); T(d, 102, 80, "A ∩ B", 14); },
  mapping: (d) => {
    d.oval(36, 62, 44, 96, k); d.oval(96, 62, 44, 96, k); d.oval(152, 62, 44, 96, k); d.oval(210, 62, 44, 96, k); [34, 62, 90].forEach((yy, i) => { d.dot(36, yy, 7, b); d.arrow(42, yy, 88, [48, 76, 34][i]!, b); }); [34, 48, 62, 76, 90].slice(0, 4).forEach((yy) => d.dot(94, yy, 7, r)); [32, 52, 74, 94].forEach((yy, i) => { d.dot(152, yy, 7, b); d.arrow(158, yy, 202, [40, 40, 82, 82][i]!, b); }); d.dot(209, 40, 7, r); d.dot(209, 82, 7, r); T(d, 32, 134, "one-one", 15); T(d, 164, 134, "onto", 15);
  },
  parabola: (d) => { d.arrow(14, 92, 228, 92, f); d.arrow(40, 142, 40, 10, f); plot(d, (x) => 122 - ((x - 128) ** 2) / 46, 58, 198, r); d.dot(91, 92, 9, g); d.dot(165, 92, 9, g); d.dot(128, 122, 9); d.dash(128, 92, 128, 122); T(d, 76, 84, "α"); T(d, 172, 84, "β"); T(d, 110, 140, "vertex", 14); T(d, 112, 84, "−b/2a", 13); },
  argand: (d) => { ax(d, "Re", "Im", 40); d.arrow(40, 126, 172, 42, r); d.dot(174, 40, 10, r); d.dash(174, 40, 174, 126); d.dash(40, 40, 174, 40); d.arc(40, 126, 80, 80, -0.57, 0, b); T(d, 86, 118, "θ"); T(d, 86, 78, "|z|"); T(d, 180, 36, "a + ib"); T(d, 104, 143, "a"); T(d, 180, 88, "b"); },
  gp: (d) => { d.box(60, 14, 120, 120, k); d.box(60, 14, 60, 120, b, b, 11); d.box(120, 14, 60, 60, r, r, 9); d.box(120, 74, 30, 60, p, p, 8); d.box(150, 74, 30, 30, g, g, 6); d.box(150, 104, 15, 30, v, v, 5); T(d, 84, 80, "½", 20); T(d, 144, 50, "¼", 18); T(d, 128, 110, "⅛", 15); },
  gaps: (d) => { for (let i = 0; i < 5; i++) { d.line(16 + i * 46, 96, 40 + i * 46, 96, r, 3); d.arrow(28 + i * 46, 124, 28 + i * 46, 102, r); if (i < 4) { d.ring(51 + i * 46, 58, 17, b, b, 5); d.line(51 + i * 46, 67, 51 + i * 46, 94, b, 3); d.line(43 + i * 46, 78, 59 + i * 46, 78, b); } } T(d, 84, 30, "5 gaps"); },
  pascal: (d) => { [[1], [1, 1], [1, 2, 1], [1, 3, 3, 1], [1, 4, 6, 4, 1]].forEach((row, i) => row.forEach((n, j) => T(d, 116 - i * 20 + j * 40, 26 + i * 28, String(n), 18))); d.ring(101, 104, 24, p); d.ring(141, 104, 24, p); d.ring(121, 132, 26, r); },
  rowcol: (d) => { const br = (x: number, w: number) => { d.path([[x + 7, 30], [x, 30], [x, 112], [x + 7, 112]], k); d.path([[x + w - 7, 30], [x + w, 30], [x + w, 112], [x + w - 7, 112]], k); }; br(14, 84); br(112, 84); d.box(22, 38, 68, 24, r, r, 7); d.box(120, 36, 26, 70, b, b, 7); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { d.dot(34 + i * 22, 50 + j * 23, 6, k); d.dot(133 + i * 22, 50 + j * 23, 6, k); } T(d, 204, 78, "= c₁₁", 15); T(d, 50, 136, "row × column", 15); },
  signs: (d) => { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const e = (i + j) % 2 === 0; d.box(62 + i * 40, 14 + j * 40, 38, 38, k, e ? r : undefined, 9); T(d, 74 + i * 40, 41 + j * 40, e ? "+" : "−", 24); } },
  astc: (d) => { d.arrow(40, 76, 204, 76, f); d.arrow(120, 142, 120, 8, f); d.ring(120, 76, 104, k); T(d, 142, 58, "All", 18); T(d, 80, 58, "Sin", 18); T(d, 80, 108, "Tan", 18); T(d, 130, 108, "Cos", 18); },
  sineq: (d) => { d.arrow(8, 80, 232, 80, f); plot(d, (x) => 80 - 42 * Math.sin(((x - 20) * TAU) / 92), 12, 222, r, 4); d.line(12, 59, 222, 59, b); [28, 58, 120, 150, 212].forEach((x) => { d.dot(x, 59, 8); d.dash(x, 62, x, 80); }); T(d, 24, 98, "α", 14); T(d, 46, 98, "π − α", 13); T(d, 104, 98, "2π + α", 13); T(d, 164, 52, "y = k", 14); },
  arctan: (d) => { d.arrow(10, 76, 230, 76, f); d.arrow(120, 142, 120, 8, f); d.dash(12, 26, 228, 26, b); d.dash(12, 126, 228, 126, b); plot(d, (x) => 76 - 32 * Math.atan((x - 120) / 18), 14, 226, r, 5); T(d, 126, 22, "π/2"); T(d, 84, 143, "−π/2"); },
  triangle: (d) => { d.poly([[30, 120], [206, 120], [142, 28]], k); T(d, 134, 22, "A"); T(d, 14, 126, "B"); T(d, 212, 126, "C"); T(d, 112, 138, "a", 17); T(d, 184, 76, "b", 17); T(d, 70, 74, "c", 17); d.ring(133, 86, 64, b); d.dot(133, 86, 6, b); d.line(133, 86, 133, 118, b); T(d, 138, 106, "r", 14); },
  tower: (d) => { d.line(10, 126, 230, 126, f); d.box(178, 28, 24, 98, k, f, 8); d.line(34, 126, 180, 28, r); d.dash(96, 28, 180, 28); d.arc(34, 126, 60, 60, -0.6, 0, b); d.arc(180, 28, 60, 60, Math.PI - 0.6, Math.PI, b); T(d, 68, 120, "θ"); T(d, 132, 44, "θ"); T(d, 208, 82, "h"); T(d, 104, 143, "d"); },
  euler: (d) => { d.poly([[28, 124], [214, 124], [92, 20]], k); d.dash(28, 124, 153, 72, f); d.dash(214, 124, 60, 72, f); d.dash(92, 20, 121, 124, f); d.line(92, 51, 121, 108, r, 3); d.dot(92, 47, 10, b); d.dot(111, 89, 10, y); d.dot(121, 110, 10, g); T(d, 68, 46, "H"); T(d, 118, 88, "G"); T(d, 128, 112, "O"); },
  tangent: (d) => { d.ring(104, 72, 92, k); d.dot(104, 72, 7, k); d.line(150, 8, 150, 138, r, 3); d.line(104, 72, 150, 72, b); d.path([[141, 72], [141, 63], [150, 63]], f); d.line(64, 95, 127, 112, p); T(d, 120, 66, "r"); T(d, 158, 24, "tangent", 14); T(d, 64, 134, "chord", 14); T(d, 156, 78, "90°", 14); },
  parabola2: (d) => { d.arrow(20, 76, 228, 76, f); d.line(44, 12, 44, 140, b, 3); d.curve([[200, 16], [140, 34], [92, 56], [80, 76], [92, 96], [140, 118], [200, 136]], r); d.dot(116, 76, 9, g); d.dot(158, 28, 9, r); d.line(158, 28, 44, 28, k); d.line(158, 28, 116, 76, k); T(d, 120, 94, "S"); T(d, 166, 30, "P"); T(d, 92, 22, "same", 13); T(d, 146, 60, "same", 13); T(d, 2, 138, "x = −a", 13); },
  ellipse2: (d) => { d.arrow(8, 76, 232, 76, f); d.oval(120, 76, 184, 108, r); d.dot(46, 76, 9, g); d.dot(194, 76, 9, g); d.dot(156, 26, 9, r); d.line(156, 26, 46, 76, b); d.line(156, 26, 194, 76, b); d.dash(120, 76, 120, 22); T(d, 40, 96, "S′"); T(d, 190, 96, "S"); T(d, 162, 20, "P"); T(d, 106, 52, "b"); T(d, 72, 92, "a"); },
  hyperbola2: (d) => { d.arrow(8, 76, 232, 76, f); d.arrow(120, 142, 120, 8, f); d.dash(28, 140, 214, 10); d.dash(28, 12, 214, 142); d.curve([[212, 18], [178, 46], [160, 76], [178, 106], [212, 134]], r); d.curve([[28, 18], [62, 46], [80, 76], [62, 106], [28, 134]], r); d.dot(178, 76, 8, g); d.dot(62, 76, 8, g); T(d, 182, 92, "S"); T(d, 42, 92, "S′"); T(d, 144, 92, "a", 14); T(d, 126, 20, "y = bx/a", 12); },
  limit: (d) => { ax(d, "x", "y"); plot(d, (x) => 112 - ((x - 34) ** 2) / 300, 40, 122, r); plot(d, (x) => 112 - ((x - 34) ** 2) / 300, 138, 200, r); d.ring(130, 81, 12, r); d.dot(130, 40, 9, p); d.dash(130, 90, 130, 126); d.dash(34, 81, 122, 81); d.arrow(84, 96, 112, 84, b); d.arrow(176, 62, 148, 74, b); T(d, 126, 143, "a"); T(d, 18, 86, "L"); T(d, 138, 38, "f(a)", 14); },
  corner: (d) => { d.line(12, 104, 36, 84, r, 3); d.line(42, 50, 66, 32, r, 3); d.ring(38, 83, 8, r); d.dot(40, 52, 8, r); d.path([[90, 34], [120, 92], [150, 34]], b, 3); d.curve([[172, 34], [188, 82], [202, 94], [216, 82], [230, 34]], g); T(d, 24, 130, "gap"); T(d, 98, 130, "corner"); T(d, 180, 130, "smooth"); },
  secant: (d) => { ax(d, "x", "y"); plot(d, (x) => 116 - ((x - 34) ** 2) / 330, 40, 212, r); d.line(56, 128, 214, 22, b); d.line(50, 120, 190, 76, g, 3); d.dot(90, 107, 9); d.dot(184, 48, 9, b); T(d, 86, 98, "P"); T(d, 190, 62, "Q"); T(d, 152, 110, "tangent", 14); T(d, 104, 48, "chord", 14); },
  maxmin: (d) => { ax(d, "x", ""); d.curve([[40, 110], [62, 62], [86, 36], [112, 50], [138, 92], [160, 108], [184, 92], [214, 30]], r); d.line(62, 36, 110, 36, b); d.line(138, 108, 184, 108, b); d.dot(86, 36, 9); d.dot(160, 108, 9); T(d, 58, 26, "f ″ < 0", 14); T(d, 140, 82, "f ″ > 0", 14); d.ring(124, 70, 9, p); T(d, 132, 62, "bends", 13); },
  tri: (d) => { const tr = (x: number, a: string, h: string, c: string, n: string) => { d.poly([[x, 92], [x + 74, 92], [x + 74, 30]], k); d.path([[x + 66, 92], [x + 66, 84], [x + 74, 84]], f); T(d, x + 80, 66, a, 14); T(d, x + 30 - h.length * 7, 54, h, 13); T(d, x + 24, 108, c, 13); T(d, x + 16, 87, "θ", 13); T(d, x - 4, 134, n, 14); }; tr(14, "x", "a", "√(a²−x²)", "x = a sin θ"); tr(132, "x", "√(a²+x²)", "a", "x = a tan θ"); },
  evenodd: (d) => { const half = (x: number, odd: boolean) => { d.line(x, 76, x + 104, 76, f); d.line(x + 52, 20, x + 52, 118, f); const fn = (s: number) => (odd ? (s / 50) * 42 : 46 - (s * s) / 62); const pts: Pt[] = []; for (let s = -50; s <= 50; s += 5) pts.push([x + 52 + s, 76 - fn(s)]); d.poly([[x + 2, 76], ...pts.slice(0, 11), [x + 52, 76]], "transparent", odd ? p : b, 7); d.poly([[x + 52, 76], ...pts.slice(10), [x + 102, 76]], "transparent", b, 7); d.curve(pts, r); }; half(6, false); half(128, true); T(d, 18, 140, "even: double", 14); T(d, 150, 140, "odd: zero", 14); T(d, 148, 106, "−", 17); T(d, 204, 66, "+", 17); },
  area: (d) => { ax(d, "x", "y"); const q = (x: number) => 112 - 80 * (1 - ((x - 120) / 76) ** 2); const pts: Pt[] = []; for (let x = 60; x <= 186; x += 7) pts.push([x, q(x)]); d.poly([...pts, [186, 62], [60, 82]], "transparent", b, 8); plot(d, q, 46, 196, r); d.line(40, 85, 212, 58, g, 3); T(d, 146, 30, "upper", 14); T(d, 196, 82, "lower", 14); d.dash(58, 84, 58, 126); d.dash(188, 62, 188, 126); T(d, 54, 143, "a"); T(d, 184, 143, "b"); },
  family: (d) => { d.arrow(12, 84, 228, 84, f); d.arrow(120, 144, 120, 6, f); [13, 23, 34, 46, 60].forEach((s, i) => d.ring(120, 84, s * 2 - 6, [r, p, b, g, v][i])); d.line(70, 134, 172, 32, k, 1.6); d.line(70, 34, 170, 134, k, 1.6); T(d, 158, 18, "x² + y² = c", 13); },
  cross: (d) => { d.poly([[40, 118], [146, 118], [204, 84], [98, 84]], f, b, 12); d.arrow(40, 118, 146, 118, b); d.arrow(40, 118, 98, 84, p); d.arrow(40, 118, 40, 18, r); T(d, 150, 130, "a", 17); T(d, 92, 74, "b", 17); T(d, 50, 28, "a × b", 17); d.arc(40, 118, 56, 40, -0.62, 0, k); },
  skew: (d) => { d.line(16, 42, 222, 26, b, 3); d.line(34, 96, 206, 134, p, 3); d.line(112, 35, 112, 113, r, 3); d.path([[112, 44], [121, 43], [121, 34]], f); d.path([[112, 104], [121, 106], [121, 115]], f); T(d, 120, 78, "d, shortest", 15); T(d, 198, 20, "L₁"); T(d, 210, 144, "L₂"); },
  tree: (d) => { d.line(20, 76, 88, 38, b); d.line(20, 76, 88, 114, p); d.line(110, 36, 180, 18, b); d.line(110, 36, 180, 54, p); d.line(110, 116, 180, 98, b); d.line(110, 116, 180, 134, p); T(d, 92, 42, "A"); T(d, 92, 122, "B"); T(d, 40, 48, "p", 14); T(d, 40, 114, "q", 14); T(d, 186, 22, "E"); T(d, 186, 58, "not E", 13); T(d, 186, 103, "E"); T(d, 186, 139, "not E", 13); d.ring(191, 17, 22, r); d.ring(191, 98, 22, r); },
  bell: (d) => { d.line(12, 122, 228, 122, f); plot(d, (x) => 120 - 100 * Math.exp(-(((x - 120) / 26) ** 2)), 30, 210, r, 5); plot(d, (x) => 120 - 46 * Math.exp(-(((x - 120) / 62) ** 2)), 14, 226, b, 8); d.dash(120, 20, 120, 122); T(d, 108, 140, "mean", 14); T(d, 146, 46, "small σ", 14); T(d, 182, 84, "large σ", 14); },
  domino: (d) => { d.line(10, 122, 230, 122, f); [0.95, 0.72, 0.5, 0.28, 0.06, 0, 0].forEach((a, i) => { const x = 42 + i * 26; const [c, s] = [Math.cos(a), Math.sin(a)]; const at = (u: number, h: number): Pt => [x + u * c + h * s, 122 + u * s * 0.3 - h * c]; d.poly([at(-5, 0), at(5, 0), at(5, 62), at(-5, 62)], i ? k : r, i ? f : r, 6); }); d.arrow(16, 46, 48, 58, r); T(d, 30, 142, "1", 14); T(d, 56, 142, "2", 14); T(d, 82, 142, "3", 14); T(d, 140, 142, "k, k+1, ...", 14); },
  truth: (d) => { const rows = [["p", "q", "and", "or", "if"], ["T", "T", "T", "T", "T"], ["T", "F", "F", "T", "F"], ["F", "T", "F", "T", "T"], ["F", "F", "F", "F", "T"]]; rows.forEach((row, i) => row.forEach((s, j) => T(d, 28 + j * 42, 28 + i * 27, s, 16))); d.line(16, 36, 226, 36, k); d.line(102, 12, 102, 142, k); d.ring(201, 77, 24, r); },
  hcf: (d) => { d.ring(92, 70, 100, b); d.ring(150, 70, 100, r); d.svg("M121 29 A50 50 0 0 1 121 111 A50 50 0 0 1 121 29 Z", "transparent", y, 7); T(d, 64, 76, "2", 20); T(d, 108, 62, "2 × 3", 14); T(d, 114, 88, "= 6", 14); T(d, 170, 76, "3", 20); T(d, 50, 16, "12"); T(d, 176, 16, "18"); T(d, 48, 142, "HCF 6, LCM 2·6·3 = 36", 13); },
  lpp: (d) => { ax(d, "x", "y"); d.poly([[34, 126], [34, 52], [96, 72], [138, 126]], "transparent", b, 9); d.line(34, 52, 200, 106, r); d.line(66, 32, 148, 139, p); [[34, 52], [96, 72], [138, 126], [34, 126]].forEach(([x, yy]) => d.dot(x!, yy!, 9, g)); d.arrow(160, 40, 106, 66, k); T(d, 160, 36, "best corner", 13); },
  /* ---------------------------------------------------------------- Biology */
  ladder: (d) => { d.line(30, 8, 30, 146, k, 3); d.line(64, 8, 64, 146, k, 3); ["Kingdom", "Phylum", "Class", "Order", "Family", "Genus", "Species"].forEach((n, i) => { d.line(30, 18 + i * 20, 64, 18 + i * 20, [r, p, b, g, v, t, y][i], 3); T(d, 76, 23 + i * 20, n, 14); }); d.arrow(190, 136, 190, 22, r); T(d, 198, 70, "fewer", 12); T(d, 198, 84, "alike", 12); },
  kingdoms: (d) => { d.ring(120, 126, 34, k, f, 7); d.ring(120, 84, 36, b, b, 7); d.line(120, 109, 120, 102); d.line(106, 72, 62, 46); d.line(120, 66, 120, 42); d.line(134, 72, 178, 46); d.ring(50, 32, 40, g, g, 7); d.ring(120, 26, 34, p, p, 7); d.ring(190, 32, 40, r, r, 7); T(d, 142, 132, "Monera", 14); T(d, 146, 90, "Protista", 14); T(d, 14, 68, "Plants", 14); T(d, 140, 18, "Fungi", 14); T(d, 176, 68, "Animals", 14); },
  alternation: (d) => { d.arc(120, 76, 150, 104, -2.7, -0.45, g); d.arc(120, 76, 150, 104, 0.45, 2.7, b); d.arrow(180, 48, 190, 58, g); d.arrow(60, 104, 50, 94, b); T(d, 84, 46, "2n plant", 16); T(d, 84, 116, "n plant", 16); T(d, 178, 82, "spores", 14); T(d, 8, 82, "gametes", 14); },
  coelom: (d) => { const ring = (x: number, n: string) => { d.ring(x, 58, 66, b); d.ring(x, 58, 22, y); T(d, x - 26, 120, n, 13); }; ring(42, "none"); d.ring(42, 58, 44, r, r, 4); ring(120, "false"); d.ring(120, 58, 56, r); ring(200, "true"); d.ring(200, 58, 56, r); d.ring(200, 58, 32, r); T(d, 26, 142, "blue skin, orange muscle, gold gut", 12); },
  flower: (d) => { d.line(120, 142, 120, 104, g, 3); d.svg("M108 96 Q104 70 116 62 L124 62 Q136 70 132 96 Z", g, g, 6); d.line(120, 62, 120, 34, g, 3); d.ring(120, 30, 12, g); d.svg("M106 98 Q48 92 42 30 Q86 44 108 92 Z", p, p, 9); d.svg("M134 98 Q192 92 198 30 Q154 44 132 92 Z", p, p, 9); d.line(108, 96, 88, 44, y); d.line(132, 96, 152, 44, y); d.oval(87, 40, 9, 14, y, y, 4); d.oval(153, 40, 9, 14, y, y, 4); d.curve([[106, 100], [84, 110], [66, 104]], g); d.curve([[134, 100], [156, 110], [174, 104]], g); T(d, 140, 82, "ovary", 13); T(d, 130, 26, "stigma", 13); T(d, 8, 24, "petal", 13); T(d, 160, 126, "sepal", 13); },
  stems: (d) => { d.ring(62, 66, 104, k); d.ring(178, 66, 104, k); for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8; d.oval(62 + 35 * Math.cos(a), 66 + 35 * Math.sin(a), 13, 13, r, r, 4); } [[178, 66], [156, 50], [198, 48], [160, 86], [196, 84], [178, 34], [178, 98], [142, 70], [214, 66], [166, 66 + 2], [188, 60], [144, 50], [208, 90], [146, 92], [206, 42]].forEach(([x, yy]) => d.oval(x!, yy!, 9, 10, r, r, 4)); T(d, 46, 71, "pith", 13); T(d, 42, 142, "dicot"); T(d, 148, 142, "monocot"); },
  tissues: (d) => { for (let i = 0; i < 4; i++) { d.box(12 + i * 16, 88, 16, 9, b); d.dot(20 + i * 16, 92, 4, b); d.box(92 + i * 15, 74, 15, 23, g); d.dot(99 + i * 15, 86, 6, g); d.box(168 + i * 15, 40, 15, 57, r); d.dot(175 + i * 15, 82, 6, r); } T(d, 14, 122, "flat", 14); T(d, 102, 122, "cube", 14); T(d, 182, 122, "tall", 14); T(d, 8, 140, "squamous", 12); T(d, 92, 140, "cuboidal", 12); T(d, 170, 140, "columnar", 12); },
  cell2: (d) => { d.oval(108, 76, 176, 124, k); d.ring(92, 72, 48, p, p, 8); d.dot(92, 72, 11, p); d.oval(154, 46, 34, 17, r); d.zig(141, 46, 26, r); d.oval(156, 110, 30, 16, r); d.curve([[50, 36], [66, 30], [80, 36], [94, 30], [108, 36]], b); d.curve([[46, 46], [60, 40], [74, 44]], b); [0, 1, 2].forEach((i) => d.curve([[60, 108 + i * 7], [78, 113 + i * 7], [98, 108 + i * 7]], g)); d.dot(140, 78, 9, v); T(d, 198, 40, "ATP", 13); d.dash(172, 44, 196, 38); T(d, 198, 78, "digests", 12); d.dash(146, 78, 194, 75); T(d, 192, 138, "packs", 13); d.dash(102, 118, 190, 134); T(d, 2, 16, "makes protein", 12); d.dash(54, 20, 62, 30); },
  helix: (d) => { helix(d); T(d, 102, 142, "34 Å, 10 pairs", 13); },
  cycle: (d) => { d.ring(104, 76, 124, k); d.svg("M104 76 L104 14 A62 62 0 0 1 124 17 Z", r, r, 4); d.line(104, 76, 104, 14); d.line(104, 76, 160, 104); d.line(104, 76, 54, 112); T(d, 134, 62, "G₁", 18); T(d, 96, 124, "S", 18); T(d, 58, 66, "G₂", 18); T(d, 132, 16, "M, 1 hour", 14); T(d, 176, 76, "grow", 13); T(d, 150, 136, "copy DNA", 13); },
  osmosis: (d) => { d.path([[30, 18], [30, 126], [210, 126], [210, 18]], k); d.dash(120, 18, 120, 126, g); d.line(32, 36, 118, 36, b); d.line(122, 36, 208, 36, b); [[50, 60], [88, 96]].forEach(([x, yy]) => d.dot(x!, yy!, 9, r)); [[138, 52], [162, 72], [186, 54], [144, 96], [170, 108], [194, 88], [182, 76], [154, 84]].forEach(([x, yy]) => d.dot(x!, yy!, 9, r)); d.arrow(96, 76, 142, 76, b); T(d, 40, 142, "higher Ψ", 14); T(d, 140, 142, "lower Ψ", 14); },
  leafdef: (d) => { d.line(120, 140, 120, 20, g, 4); const leaf = (x: number, yy: number, s: number, c: string, n: number) => d.svg(`M120 ${yy} Q${120 + s * 30} ${yy - 24 * n} ${x} ${yy - 10} Q${120 + s * 36} ${yy + 12 * n} 120 ${yy} Z`, c, c, 7); leaf(54, 118, -1, y, 1); leaf(186, 110, 1, y, 1); leaf(72, 78, -1, g, 0.8); leaf(168, 72, 1, g, 0.8); leaf(92, 38, -1, p, 0.6); leaf(150, 34, 1, p, 0.6); T(d, 160, 32, "S, Ca, Fe, B", 13); T(d, 4, 138, "N, P, K, Mg", 13); T(d, 180, 92, "old", 13); T(d, 66, 24, "new", 13); },
  zscheme: (d) => { d.line(36, 122, 76, 122, g, 4); d.arrow(56, 118, 56, 36, y); d.line(40, 34, 74, 34, k, 3); d.path([[74, 36], [96, 52], [118, 68], [142, 84]], b, 3); d.arrow(118, 68, 142, 84, b); d.line(138, 90, 178, 90, g, 4); d.arrow(158, 86, 158, 20, y); d.line(144, 18, 176, 18, k, 3); d.arrow(176, 22, 206, 40, r); T(d, 32, 140, "PS II 680", 13); T(d, 138, 108, "PS I 700", 13); T(d, 88, 46, "ATP", 15); T(d, 190, 58, "NADPH", 14); T(d, 6, 84, "light", 13); T(d, 84, 126, "H₂O → O₂", 12); },
  respire: (d) => { d.box(10, 20, 82, 42, b, b, 12); d.box(112, 20, 56, 42, r, r, 12); d.box(186, 20, 48, 42, g, g, 12); d.arrow(92, 41, 110, 41); d.arrow(168, 41, 184, 41); T(d, 18, 46, "glycolysis", 13); T(d, 122, 46, "Krebs", 13); T(d, 194, 46, "chain", 13); T(d, 12, 82, "cytoplasm", 12); T(d, 114, 82, "matrix", 12); T(d, 176, 82, "inner", 12); T(d, 176, 95, "membrane", 12); T(d, 26, 124, "2 ATP", 15); T(d, 114, 124, "2 ATP", 15); T(d, 186, 124, "34 ATP", 15); },
  sigmoid: (d) => { ax(d, "time", "size", 40); d.curve([[40, 118], [72, 114], [98, 98], [124, 64], [150, 40], [180, 32], [214, 30]], r); T(d, 52, 104, "lag", 14); T(d, 130, 84, "log", 14); T(d, 168, 24, "steady", 14); },
  gut: (d) => { d.ring(70, 18, 22, k); d.line(70, 30, 70, 52, r, 4); d.svg("M70 52 Q108 44 104 76 Q96 92 74 80 Q68 76 70 52 Z", r, r, 6); d.curve([[74, 82], [62, 92], [84, 98], [60, 106], [86, 112], [66, 118]], g); d.path([[48, 124], [48, 88], [96, 88]], b, 4); d.path([[96, 88], [100, 124], [80, 138]], b, 4); T(d, 122, 22, "mouth: starch", 13); T(d, 122, 66, "stomach: protein", 13); T(d, 122, 104, "small gut: all, taken in", 11); T(d, 122, 136, "large gut: water", 13); },
  spiro: (d) => { d.line(20, 126, 200, 126, f); d.curve([[20, 84], [28, 72], [38, 84], [48, 72], [58, 84], [76, 24], [96, 84], [106, 72], [116, 84], [134, 108], [150, 84], [160, 72], [170, 84]], r); d.dash(20, 24, 200, 24); d.dash(20, 72, 200, 72); d.dash(20, 84, 200, 84); d.dash(20, 108, 200, 108); T(d, 204, 50, "IRV", 13); T(d, 204, 82, "TV", 13); T(d, 204, 101, "ERV", 13); T(d, 204, 122, "RV", 13); d.arrow(188, 104, 188, 28, b); T(d, 162, 46, "VC", 13); },
  ecg: (d) => { d.path([[10, 92], [44, 92]], k); d.curve([[44, 92], [54, 78], [64, 92]], b); d.path([[64, 92], [82, 92], [88, 102], [98, 20], [110, 120], [118, 92], [140, 92]], r, 3); d.curve([[140, 92], [158, 70], [176, 92]], g); d.line(176, 92, 228, 92); T(d, 48, 70, "P"); T(d, 104, 22, "R"); T(d, 78, 118, "Q"); T(d, 116, 130, "S"); T(d, 152, 60, "T"); },
  nephron: (d) => { d.arc(44, 38, 44, 44, 1.2, 5.6, k); d.ring(44, 38, 22, p, p, 5); d.curve([[64, 32], [80, 22], [88, 42], [100, 24], [108, 44]], b); d.path([[108, 44], [110, 124], [132, 124], [134, 48]], k, 3); d.curve([[134, 48], [148, 26], [156, 48], [170, 30], [180, 44]], g); d.line(182, 20, 182, 140, r, 4); d.line(194, 20, 194, 140, r, 4); T(d, 12, 78, "filter", 14); T(d, 76, 16, "PCT", 14); T(d, 84, 142, "Henle's loop", 13); T(d, 144, 18, "DCT", 14); T(d, 200, 90, "duct", 14); },
  sarcomere: (d) => { const s = (yy: number, half: number) => { for (const e of [-1, 1]) { d.zigDown(120 + e * half, yy - 20, 40, k); [-11, 11].forEach((o) => d.line(120 + e * half, yy + o, 120 + e * (half - 44), yy + o, b, 3)); } d.line(82, yy, 158, yy, r, 7); }; s(36, 92); s(104, 68); d.arrow(120, 62, 120, 80, k); T(d, 112, 28, "A", 14); T(d, 54, 41, "I", 14); T(d, 182, 41, "I", 14); T(d, 2, 108, "shorter", 13); T(d, 4, 41, "Z", 14); T(d, 84, 142, "A is the same", 13); },
  actionpot: (d) => { ax(d, "ms", "mV", 44); d.path([[44, 108], [84, 108]], r, 3); d.curve([[84, 108], [94, 98], [104, 30], [112, 30], [126, 92], [138, 118], [164, 108], [214, 108]], r); d.dash(44, 30, 104, 30); d.dash(44, 92, 96, 92); T(d, 12, 34, "+30", 13); T(d, 12, 113, "−70", 13); T(d, 52, 66, "Na⁺ in", 14); T(d, 128, 66, "K⁺ out", 14); },
  glands: (d) => { d.ring(70, 24, 32, k); d.path([[62, 40], [60, 50], [36, 58], [30, 120]], k); d.path([[78, 40], [80, 50], [104, 58], [110, 120]], k); d.path([[46, 70], [50, 142]], k); d.path([[94, 70], [90, 142]], k); const at = (x: number, yy: number, n: string, c: string, ly: number) => { d.dot(x, yy, 9, c); d.dash(x + 6, yy, 132, ly - 4); T(d, 136, ly, n, 13); }; at(70, 16, "pineal", v, 14); at(72, 28, "pituitary", p, 32); at(70, 46, "thyroid", r, 50); at(70, 66, "thymus", b, 68); at(80, 88, "adrenal", y, 88); at(62, 98, "pancreas", g, 108); at(76, 126, "ovary, testis", t, 130); },
  embryosac: (d) => { d.oval(92, 76, 104, 140, k); [[72, 22], [92, 16], [112, 22]].forEach(([x, yy]) => d.dot(x!, yy!, 11, b)); d.dot(84, 74, 12, y); d.dot(100, 74, 12, y); d.dot(70, 124, 11, g); d.dot(114, 124, 11, g); d.dot(92, 118, 15, r); T(d, 152, 24, "3 antipodals", 13); T(d, 152, 80, "2 polar", 13); T(d, 152, 110, "egg", 13); T(d, 152, 134, "2 synergids", 13); d.dash(102, 116, 148, 106); d.dash(122, 124, 148, 130); },
  menses: (d) => { ax(d, "", "", 24); T(d, 40, 143, "day", 14); d.curve([[24, 112], [70, 102], [104, 50], [118, 92], [150, 76], [176, 84], [212, 112]], b); d.curve([[24, 116], [110, 114], [140, 84], [166, 54], [190, 74], [212, 114]], p); d.curve([[24, 108], [100, 104], [114, 28], [126, 104], [212, 110]], r); d.dash(114, 20, 114, 126); T(d, 106, 143, "14"); T(d, 122, 28, "LH", 14); T(d, 38, 62, "estrogen", 13); T(d, 168, 44, "progesterone", 11); T(d, 196, 143, "28", 14); },
  shield: (d) => { d.svg("M66 16 L112 30 Q112 96 66 130 Q20 96 20 30 Z", g, g, 11); d.path([[44, 70], [60, 88], [90, 50]], k, 4); ["barrier: no meeting", "pill: no egg", "IUD: no settling", "surgery: no path"].forEach((s, i) => { d.dot(128, 30 + i * 28, 7, [b, p, r, v][i]); T(d, 138, 35 + i * 28, s, 12); }); },
  punnett: (d) => { d.box(84, 40, 108, 96, k); d.line(138, 40, 138, 136); d.line(84, 88, 192, 88); d.box(138, 88, 54, 48, r, r, 9); T(d, 104, 32, "T", 17); T(d, 160, 32, "t", 17); T(d, 62, 70, "T", 17); T(d, 62, 118, "t", 17); T(d, 100, 70, "TT", 17); T(d, 156, 70, "Tt", 17); T(d, 102, 118, "Tt", 17); T(d, 158, 118, "tt", 17); T(d, 200, 118, "short", 13); T(d, 200, 70, "tall", 13); },
  limbs: (d) => { const limb = (x: number, n: string, h: number, wide: number, c: string) => { d.line(x, 14, x, 14 + h, r, 6); d.line(x - 4, 18 + h, x - 5, 18 + h * 1.9, b, 4); d.line(x + 5, 18 + h, x + 6, 18 + h * 1.9, b, 4); for (let i = -2; i <= 2; i++) d.line(x + i * 3, 24 + h * 1.9, x + i * wide, 24 + h * 1.9 + 26, c, 3); T(d, x - 16, 138, n, 14); }; limb(36, "man", 32, 6, g); limb(94, "cat", 30, 4, g); limb(152, "whale", 18, 10, g); limb(208, "bat", 24, 11, g); },
  antibody: (d) => { d.path([[112, 138], [112, 78], [66, 24]], b, 5); d.path([[128, 138], [128, 78], [174, 24]], b, 5); d.line(52, 36, 88, 80, r, 5); d.line(188, 36, 152, 80, r, 5); d.line(112, 90, 128, 90, y, 3); d.line(112, 100, 128, 100, y, 3); T(d, 138, 122, "heavy", 14); T(d, 28, 74, "light", 14); T(d, 84, 20, "holds the germ", 13); },
  breed: (d) => { const wheat = (x: number, h: number, c: string) => { d.line(x, 112, x, 112 - h, g, 3); for (let i = 0; i < 4; i++) { d.oval(x - 6, 112 - h + i * 9, 6, 10, c, c, 3); d.oval(x + 6, 112 - h + i * 9, 6, 10, c, c, 3); } }; wheat(38, 86, y); T(d, 62, 82, "×", 24); wheat(104, 48, r); d.arrow(128, 78, 158, 78); wheat(194, 56, y); d.line(12, 112, 228, 112, f); T(d, 22, 134, "tall", 14); T(d, 80, 134, "short", 14); T(d, 158, 134, "strong, short", 13); },
  flask: (d) => { d.svg("M62 16 L62 52 L24 116 Q20 128 34 128 L122 128 Q136 128 132 116 L94 52 L94 16", k); d.svg("M44 84 L112 84 L131 116 Q134 126 122 126 L34 126 Q22 126 25 116 Z", t, t, 9); d.line(54, 16, 102, 16); [[60, 100], [86, 108], [102, 98]].forEach(([x, yy]) => d.oval(x!, yy!, 15, 8, r, r, 3)); d.ring(72, 72, 7, t); d.ring(84, 58, 9, t); T(d, 148, 42, "curd", 15); T(d, 148, 68, "bread", 15); T(d, 148, 94, "penicillin", 15); T(d, 148, 120, "biogas", 15); },
  plasmid: (d) => { d.ring(112, 76, 104, k); d.arc(112, 76, 104, 104, -0.9, 0.5, r); d.arc(112, 76, 92, 92, -0.9, 0.5, r); d.arc(112, 76, 104, 104, 2.5, 4, b); d.arc(112, 76, 92, 92, 2.5, 4, b); d.dot(112, 128, 11, g); d.arrow(190, 30, 156, 48, p); T(d, 172, 88, "tet resist", 13); T(d, 2, 62, "amp", 13); T(d, 2, 77, "resist", 13); T(d, 124, 146, "ori", 14); T(d, 178, 24, "BamHI", 13); T(d, 86, 80, "pBR322", 15); },
  insulin: (d) => { for (let i = 0; i < 9; i++) d.ring(52 + i * 15, 42, 14, b, b, 4); for (let i = 0; i < 11; i++) d.ring(38 + i * 16, 96, 14, r, r, 4); d.line(97, 50, 99, 88, y, 3); d.line(172, 50, 166, 88, y, 3); d.path([[67, 34], [70, 22], [108, 22], [112, 34]], y, 2.4); T(d, 22, 47, "A"); T(d, 14, 101, "B"); T(d, 108, 74, "S–S"); T(d, 184, 74, "S–S", 14); T(d, 78, 132, "21 + 30 units", 14); },
  jands: (d) => { ax(d, "t", "N", 34); d.curve([[34, 118], [70, 112], [96, 92], [112, 58], [122, 16]], r); d.curve([[34, 118], [80, 110], [112, 88], [142, 60], [174, 46], [214, 42]], b); d.dash(34, 40, 214, 40); T(d, 14, 46, "K"); T(d, 96, 30, "J", 17); T(d, 150, 78, "S", 17); },
  pyramid: (d) => { d.poly([[30, 132], [170, 132], [100, 14]], k); [[132, 104, g], [104, 76, b], [76, 46, r]].forEach(([bt, tp, c]) => { const w = (h: number) => ((132 - h) / 118) * 70; d.poly([[30 + w(bt as number), bt as number], [170 - w(bt as number), bt as number], [170 - w(tp as number), tp as number], [30 + w(tp as number), tp as number]], k, c as string, 8); }); T(d, 178, 126, "1000 J", 14); T(d, 166, 96, "100", 14); T(d, 148, 64, "10", 14); T(d, 126, 32, "1", 14); T(d, 80, 124, "plants", 13); },
  speciesarea: (d) => { ax(d, "area", "S", 34); d.curve([[36, 122], [54, 84], [84, 60], [130, 44], [212, 34]], r); d.line(40, 104, 212, 62, b); T(d, 96, 36, "S = CAᶻ", 15); T(d, 144, 98, "on log paper", 13); },
  biomag: (d) => { const fish = (x: number, yy: number, s: number, c: string) => { d.oval(x, yy, 26 * s, 13 * s, c, c, 5); d.poly([[x - 12 * s, yy], [x - 20 * s, yy - 7 * s], [x - 20 * s, yy + 7 * s]], c); }; d.curve([[8, 112], [22, 106], [36, 112], [50, 106]], b); [[72, 104], [82, 112], [88, 102]].forEach(([x, yy]) => d.dot(x!, yy!, 6, g)); fish(126, 92, 0.9, y); fish(170, 72, 1.5, r); d.oval(212, 38, 30, 17, k, f, 5); d.line(224, 34, 236, 30, k, 3); d.curve([[206, 34], [194, 14], [184, 22]], k); d.line(208, 46, 206, 58); d.line(216, 46, 216, 58); ["0.003 ppb", "0.04", "0.5", "2", "25 ppm"].forEach((s, i) => T(d, [2, 72, 114, 166, 192][i]!, 138, s, 12)); },
  leafwork: (d) => { d.svg("M34 104 Q56 30 176 36 Q160 124 34 104 Z", g, g, 10); d.line(20, 116, 158, 48, g, 3); d.ring(214, 22, 26, y, y, 5); d.arrow(200, 34, 168, 54, y); d.arrow(30, 46, 62, 62, b); d.arrow(130, 104, 160, 126, r); d.arrow(18, 142, 26, 120, b); T(d, 8, 40, "CO₂"); T(d, 164, 138, "O₂"); T(d, 32, 142, "water"); T(d, 84, 84, "sugar", 16); },
  hearts: (d) => { const heart = (x: number, n: string, cross: number) => { d.svg(`M${x} 108 Q${x - 38} 78 ${x - 28} 46 Q${x - 14} 26 ${x} 44 Q${x + 14} 26 ${x + 28} 46 Q${x + 38} 78 ${x} 108 Z`, r); d.line(x - 29, 66, x + 29, 66, k); if (cross > 2) d.line(x, 44, x, 66, k); if (cross > 3) d.line(x, 66, x, 106, k); T(d, x - 4, 20, String(cross), 17); T(d, x - 22, 134, n, 14); }; heart(42, "fish", 2); heart(120, "frog", 3); heart(198, "man", 4); },
  hearts4: (d) => { d.svg("M120 136 Q40 92 60 42 Q86 12 120 38 Q154 12 180 42 Q200 92 120 136 Z", k); d.line(120, 38, 120, 134); d.line(62, 72, 178, 72); d.arrow(92, 50, 92, 86, b); d.arrow(148, 50, 148, 86, r); d.curve([[88, 108], [40, 96], [24, 60], [26, 22]], b); d.arrow(25, 34, 27, 20, b); d.curve([[152, 108], [204, 96], [218, 60], [214, 22]], r); d.arrow(216, 34, 214, 20, r); T(d, 6, 14, "to lungs", 13); T(d, 180, 14, "to body", 13); T(d, 64, 62, "RA", 13); T(d, 156, 62, "LA", 13); T(d, 98, 108, "RV", 13); T(d, 124, 108, "LV", 13); },
  plate: (d) => { d.ring(100, 74, 124, k); d.svg("M100 74 L100 14 A60 60 0 0 0 100 134 Z", g, g, 9); d.svg("M100 74 L100 14 A60 60 0 0 1 160 74 Z", y, y, 9); d.svg("M100 74 L160 74 A60 60 0 0 1 100 134 Z", r, r, 9); T(d, 50, 78, "greens", 14); T(d, 112, 54, "grain", 14); T(d, 104, 102, "protein", 13); d.ring(206, 40, 34, b, b, 8); T(d, 190, 78, "water", 14); },
  /* ---------------------------------------------------------------- English */
  opposites: (d) => { d.line(120, 20, 120, 130, f); d.arrow(108, 75, 26, 75, b); d.arrow(132, 75, 214, 75, r); T(d, 40, 60, "hot", 18); T(d, 150, 60, "cold", 18); T(d, 36, 108, "begin"); T(d, 162, 108, "end"); },
  alike: (d) => { d.ring(92, 74, 96, b, b, 11); d.ring(148, 74, 96, p, p, 11); T(d, 56, 80, "big", 17); T(d, 150, 80, "large", 17); T(d, 102, 142, "same sense", 14); },
  blank: (d) => { d.line(16, 62, 84, 62, k); d.line(150, 62, 224, 62, k); d.box(92, 42, 50, 26, y, y, 8); T(d, 20, 54, "He is"); T(d, 152, 54, "at it."); d.box(40, 100, 46, 24, f); d.box(98, 100, 46, 24, g, g, 9); d.box(156, 100, 46, 24, f); T(d, 50, 117, "bad", 14); T(d, 104, 117, "good", 14); T(d, 164, 117, "ill", 14); d.arrow(120, 98, 118, 72, g); },
  phrase: (d) => { d.svg("M26 24 H214 Q224 24 224 34 V84 Q224 94 214 94 H96 L70 122 L76 94 H26 Q16 94 16 84 V34 Q16 24 26 24 Z", k); T(d, 38, 56, "ad hoc", 19); T(d, 132, 56, "en route", 16); T(d, 56, 82, "status quo", 16); T(d, 118, 136, "Latin, French", 14); },
  idiom: (d) => { d.oval(112, 40, 120, 40, f, f, 9); d.oval(72, 46, 60, 30, f); d.oval(152, 46, 64, 32, f); for (let i = 0; i < 6; i++) d.line(56 + i * 24, 68, 48 + i * 24, 92, b, 2); T(d, 22, 122, "rain cats and dogs", 15); T(d, 52, 142, "= rain heavily", 14); },
  oneword: (d) => { for (let i = 0; i < 4; i++) d.box(14, 22 + i * 28, 82 - i * 8, 20, f); d.arrow(108, 74, 142, 74, y); d.box(150, 56, 78, 36, g, g, 9); T(d, 158, 80, "one word", 15); T(d, 18, 142, "many words", 14); },
  wordclass: (d) => { const names = ["Noun", "Pron.", "Verb", "Adj.", "Adv.", "Prep.", "Conj.", "Interj."]; const inks = [b, t, r, g, p, y, v, k]; names.forEach((n, i) => { const x = 10 + (i % 4) * 57, yy = 24 + Math.floor(i / 4) * 58; d.box(x, yy, 50, 40, inks[i]!, inks[i]!, 12); T(d, x + 6, yy + 26, n, 13); }); },
  reading: (d) => { d.svg("M120 30 Q70 14 20 30 V124 Q70 108 120 124 Q170 108 220 124 V30 Q170 14 120 30 Z", k); d.line(120, 30, 120, 124); for (let i = 0; i < 4; i++) { d.line(34, 50 + i * 16, 106, 46 + i * 16, f, 1.8); d.line(134, 46 + i * 16, 206, 50 + i * 16, f, 1.8); } d.ring(168, 74, 40, y); d.line(182, 90, 204, 114, y, 4); },
  improve: (d) => { T(d, 18, 88, "He", 17); T(d, 52, 88, "don't", 17); T(d, 112, 88, "know.", 17); d.line(48, 82, 102, 82, r, 3); T(d, 48, 46, "doesn't", 17); d.path([[66, 64], [74, 54], [82, 64]], g); d.ring(74, 40, 0.1, g); d.line(16, 100, 170, 100, f); T(d, 18, 130, "keep the sense, mend the form", 13); },
  jumble: (d) => { const at = [[20, 24], [134, 24], [20, 64], [134, 64]] as const; ["R", "P", "S", "Q"].forEach((n, i) => { d.box(at[i]![0], at[i]![1], 86, 28, f); T(d, at[i]![0] + 36, at[i]![1] + 21, n, 17); }); d.arrow(120, 98, 120, 112, y); ["P", "Q", "R", "S"].forEach((n, i) => { d.box(22 + i * 50, 116, 44, 26, g, g, 9); T(d, 38 + i * 50, 136, n, 16); }); },
  spoterror: (d) => { ["(a)", "(b)", "(c)", "(d)"].forEach((n, i) => { d.line(12 + i * 56, 70, 58 + i * 56, 70, k); T(d, 22 + i * 56, 94, n, 14); }); T(d, 14, 60, "Each of", 12); T(d, 72, 60, "them", 12); T(d, 128, 60, "are", 13); T(d, 182, 60, "here.", 12); d.oval(138, 56, 50, 30, r); T(d, 84, 132, "are → is", 16); },
  voices: (d) => { d.box(16, 26, 60, 30, b, b, 10); d.box(164, 26, 60, 30, p, p, 10); T(d, 22, 47, "doer", 15); T(d, 172, 47, "object", 14); d.arrow(80, 40, 160, 40, k); T(d, 104, 32, "acts", 13); d.box(16, 94, 60, 30, p, p, 10); d.box(164, 94, 60, 30, b, b, 10); T(d, 24, 115, "object", 14); T(d, 170, 115, "by doer", 13); d.arrow(80, 108, 160, 108, k); T(d, 94, 100, "is + V3", 13); d.curve([[60, 58], [120, 76], [180, 92]], f, 1.6); d.curve([[180, 58], [120, 76], [60, 92]], f, 1.6); },
  /* ------------------------------------------------------------- Geography */
  climatezones: (d) => { d.ring(120, 75, 124, k); [[-46, f], [-22, r], [0, y], [22, r], [46, f]].forEach(([dy, c]) => { const h = Math.sqrt(62 * 62 - (dy as number) ** 2); d.line(120 - h, 75 + (dy as number), 120 + h, 75 + (dy as number), c as string, 1.8); }); T(d, 100, 72, "hot", 14); T(d, 84, 46, "temperate", 12); T(d, 104, 26, "cold", 12); T(d, 84, 112, "temperate", 12); T(d, 104, 132, "cold", 12); T(d, 190, 80, "0°", 13); T(d, 186, 56, "23½°", 12); T(d, 176, 32, "66½°", 12); },
  globe: (d) => { d.ring(118, 76, 112, k); d.oval(118, 76, 112, 34, f); d.oval(118, 76, 46, 112, f); d.line(84, 6, 152, 146, r); d.line(62, 76, 174, 76, y, 3); T(d, 158, 146, "axis 23½°", 13); T(d, 180, 80, "Equator", 13); d.arc(118, 76, 150, 150, -0.5, 0.2, b); d.arrow(193, 84, 192, 92, b); T(d, 8, 30, "W → E", 13); },
  industry: (d) => { d.poly([[18, 120], [18, 70], [50, 88], [50, 70], [82, 88], [82, 70], [114, 88], [114, 120]], k); d.box(92, 34, 16, 54, k); d.curve([[100, 30], [112, 20], [104, 12], [120, 6]], f); for (let i = 0; i < 4; i++) d.curve([[136 + i * 24, 120], [140 + i * 24, 96], [134 + i * 24, 82]], g); d.line(126, 120, 230, 120, k); T(d, 150, 142, "farm", 14); T(d, 40, 142, "factory", 14); d.ring(196, 34, 30, y, y, 5); },
  landform: (d) => { d.curve([[8, 120], [40, 70], [72, 110], [112, 34], [150, 106], [186, 76], [232, 120]], k); d.curve([[20, 132], [70, 118], [120, 134], [170, 118], [228, 132]], r, 1.8); d.curve([[20, 144], [70, 130], [120, 146], [170, 130], [228, 144]], y, 1.8); d.line(112, 34, 112, 130, p, 2); d.curve([[112, 30], [104, 18], [118, 10]], f); T(d, 124, 30, "volcano", 13); T(d, 22, 64, "fold", 13); },
  tides: (d) => { d.ring(74, 78, 64, b, b, 8); d.oval(74, 78, 112, 72, t); d.ring(204, 78, 30, y, y, 5); d.arrow(184, 78, 136, 78, f); T(d, 52, 84, "Earth", 14); T(d, 186, 118, "Moon", 13); T(d, 112, 40, "high", 13); T(d, 6, 40, "high", 13); T(d, 58, 138, "low", 13); },
  indiamap: (d) => { d.poly([[84, 14], [118, 8], [132, 30], [168, 40], [206, 34], [212, 52], [180, 58], [164, 80], [140, 96], [124, 140], [108, 112], [92, 84], [62, 84], [52, 66], [78, 52], [74, 28]], k); d.zig(84, 26, 120, g); d.line(94, 66, 168, 62, b, 2); d.line(98, 100, 138, 92, b, 2); T(d, 150, 22, "Himalaya", 12); T(d, 100, 58, "Ganga plain", 11); T(d, 100, 90, "Deccan", 12); T(d, 16, 120, "Arabian Sea", 11); T(d, 156, 124, "Bay of Bengal", 11); },
  worldmap: (d) => { d.box(10, 16, 220, 118, f); d.line(10, 75, 230, 75, y, 2.4); d.dash(10, 52, 230, 52); d.dash(10, 98, 230, 98); d.oval(54, 50, 50, 34, g, g, 9); d.oval(70, 100, 26, 44, g, g, 9); d.oval(128, 84, 30, 50, r, r, 9); d.oval(164, 46, 84, 36, b, b, 9); d.oval(200, 112, 30, 18, p, p, 8); T(d, 14, 146, "Cancer, Equator, Capricorn", 12); },
  /* ------------------------------------------------------ History, polity */
  stupa: (d) => { d.box(30, 112, 180, 14, k); d.svg("M44 112 A76 76 0 0 1 196 112 Z", k, y, 12); d.box(106, 22, 28, 14, r); d.line(120, 22, 120, 6, r, 3); d.oval(120, 10, 34, 8, r); d.box(14, 96, 12, 30, f); d.box(214, 96, 12, 30, f); d.line(8, 100, 32, 100, f); d.line(208, 100, 232, 100, f); T(d, 92, 142, "stupa", 14); },
  charkha: (d) => { d.ring(78, 74, 108, k); d.dot(78, 74, 8, r); for (let i = 0; i < 8; i++) d.line(78, 74, 78 + 52 * Math.cos((i * TAU) / 8), 74 + 52 * Math.sin((i * TAU) / 8), f, 1.8); d.ring(196, 96, 26, k); d.line(78, 20, 196, 83, y, 1.8); d.line(78, 128, 196, 109, y, 1.8); d.line(20, 134, 226, 134, k); T(d, 150, 40, "swadeshi", 14); },
  statute: (d) => { d.box(20, 22, 100, 110, k, y, 14); d.line(34, 22, 34, 132, k); T(d, 44, 60, "We, the", 13); T(d, 44, 78, "people", 13); d.line(176, 24, 176, 124, k, 3); d.line(140, 44, 212, 44, k, 3); d.arc(150, 74, 36, 28, 0, Math.PI, b); d.arc(202, 74, 36, 28, 0, Math.PI, b); d.line(140, 44, 132, 74, f, 1.6); d.line(140, 44, 168, 74, f, 1.6); d.line(212, 44, 184, 74, f, 1.6); d.line(212, 44, 220, 74, f, 1.6); d.line(156, 126, 196, 126, k, 3); },
  fort: (d) => { d.box(56, 70, 128, 56, k); d.svg("M84 70 A36 40 0 0 1 156 70 Z", k, y, 12); d.line(120, 30, 120, 14, r, 3); d.svg("M104 126 V98 A16 18 0 0 1 136 98 V126", r); d.box(26, 44, 16, 82, f); d.box(198, 44, 16, 82, f); d.svg("M24 44 A10 12 0 0 1 44 44", f); d.svg("M196 44 A10 12 0 0 1 216 44", f); d.line(10, 126, 230, 126, k); },
  ship: (d) => { d.poly([[30, 98], [210, 98], [186, 128], [56, 128]], k, r, 12); d.line(110, 98, 110, 16, k, 3); d.poly([[114, 22], [114, 86], [178, 86]], b, b, 10); d.poly([[104, 34], [104, 86], [56, 86]], y, y, 10); d.curve([[8, 136], [48, 128], [88, 138], [128, 130], [168, 138], [232, 132]], t); d.poly([[110, 16], [134, 22], [110, 28]], p, p, 6); },
  timeline: (d) => { d.arrow(12, 84, 230, 84, k); [[42, "1776", b], [92, "1789", r], [146, "1914", g], [196, "1939", p]].forEach(([x, n, c], i) => { d.dot(x as number, 84, 12, c as string); d.line(x as number, 84, x as number, i % 2 ? 112 : 54, f, 1.6); T(d, (x as number) - 16, i % 2 ? 128 : 46, n as string, 14); }); T(d, 40, 146, "revolutions and wars", 13); },
  /* ------------------------------------------------------- Current affairs */
  defence: (d) => { d.svg("M120 12 L190 34 V76 Q190 120 120 140 Q50 120 50 76 V34 Z", k, g, 12); d.poly([[120, 44], [128, 66], [152, 66], [133, 80], [140, 104], [120, 90], [100, 104], [107, 80], [88, 66], [112, 66]], y, y, 6); T(d, 8, 26, "Army", 13); T(d, 196, 26, "Navy", 13); T(d, 166, 136, "Air Force", 13); },
  nations: (d) => { d.ring(120, 75, 60, b, b, 9); d.oval(120, 75, 60, 22, k); for (let i = 0; i < 8; i++) { const x = 120 + 92 * Math.cos((i * TAU) / 8), yy = 75 + 56 * Math.sin((i * TAU) / 8); d.dot(x, yy, 12, [r, g, y, p, t, v, r, g][i]!); d.line(120 + 32 * Math.cos((i * TAU) / 8), 75 + 32 * Math.sin((i * TAU) / 8), x, yy, f, 1.6); } },
  parliament: (d) => { d.oval(120, 58, 196, 44, k); d.line(22, 58, 22, 112, k); d.line(218, 58, 218, 112, k); d.arc(120, 112, 196, 44, 0, Math.PI, k); for (let i = 0; i < 9; i++) d.line(40 + i * 20, 76 - Math.abs(4 - i) * 1.5, 40 + i * 20, 130 - Math.abs(4 - i) * 1.5, f, 2); d.line(120, 36, 120, 12, r, 3); d.poly([[120, 12], [146, 18], [120, 24]], g, g, 6); },
  rocket: (d) => { d.svg("M120 10 Q140 34 140 92 H100 Q100 34 120 10 Z", k, b, 12); d.poly([[100, 70], [82, 100], [100, 92]], r, r, 7); d.poly([[140, 70], [158, 100], [140, 92]], r, r, 7); d.ring(120, 50, 16, y); d.curve([[108, 96], [120, 136], [132, 96]], y, 3); d.oval(120, 80, 214, 56, f); d.dot(214, 60, 12, p); T(d, 10, 142, "orbit", 13); },
  podium: (d) => { d.box(92, 64, 56, 64, k, y, 12); d.box(36, 88, 56, 40, k, f, 12); d.box(148, 100, 56, 28, k, r, 12); T(d, 114, 104, "1", 19); T(d, 58, 116, "2", 17); T(d, 170, 122, "3", 16); d.svg("M106 16 H134 V30 Q134 46 120 46 Q106 46 106 30 Z", y, y, 6); d.line(120, 46, 120, 56, y, 3); d.line(110, 58, 130, 58, y, 3); },
};

export function drawFigure(name: string): Pen {
  const pen = new Pen(false);
  FIGURES[name]!(pen);
  return pen;
}
