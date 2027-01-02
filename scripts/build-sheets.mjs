/**
 * Formula sheets: reads src/content/sheets/*.txt, checks every formula and writes
 *   src/content/sheets.json    the sheets, ready for the page
 *   public/figures/*.svg       the small figures; a page shows one with <use>, so it takes the colours of the theme
 *   src/lib/sheet-index.json   one short line for each sheet, for lists and links
 * Run it after a change in the texts or in drawings/figures.ts:  npm run sheets
 *
 * The text format:
 *   # key            a new sheet, named like its chapter ("physics-gravitation")
 *   ## heading       a new part
 *   label :: latex || note     a formula; a * in front marks the ones used most
 *   label => words || note     the same row in plain words, for the subjects without formulas
 *   - text           a fact
 *   ! line | meaning a memory line
 *   @ figure | caption
 */
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import katex from "katex";
import { mhchemParser } from "mhchemparser";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = path.join(ROOT, "src", "content", "sheets");
const problems = [];

/** Writes \ce{...} out as plain TeX, so the page does not need the chemistry add-on. */
function chemistry(tex) {
  let out = "";
  for (let i = 0, outer = 0; i < tex.length; ) {
    if (!tex.startsWith("\\ce{", i)) { if (tex[i] === "{") outer++; else if (tex[i] === "}") outer--; out += tex[i++]; continue; }
    let depth = 1, j = i + 4;
    while (depth && j < tex.length) { if (tex[j] === "{") depth++; else if (tex[j] === "}") depth--; j++; }
    const plain = mhchemParser.toTex(tex.slice(i + 4, j - 1), "ce");
    // Outside of any group there are no braces around it, so a long order or reaction can take a second line.
    out += outer || /[_^]$/.test(out) ? plain : plain.replace(/^\{([\s\S]*)\}$/, "$1 "); // the parser adds the braces itself
    i = j;
  }
  // The parser adds invisible letters to level the small figures. They double the size of a page, so they go.
  out = out.replace(/\{\\vphantom\{A\}\}/g, "{}").replace(/\\smash\[t\]\{([^{}]*)\}/g, "$1");
  return out.replace(/\\longrightleftharpoons/g, "\\rightleftharpoons").replace(/\\xrightleftharpoons\[\]/g, "\\xrightleftharpoons");
}
/** Lets a long line break after a comma and between words, but never inside a group. */
function breakable(tex) {
  let out = "", depth = 0;
  for (let i = 0; i < tex.length; i++) {
    const group = !depth && /^\\(text|textit)\{/.exec(tex.slice(i, i + 8));
    if (group) {
      const end = tex.indexOf("}", i);
      const words = tex.slice(i + group[0].length, end);
      if (words.length > 14 && !/[{$]/.test(words)) { out += words.split(/(?<=\S )(?=\S)/).map((w) => `${group[0]}${w}}`).join("\\allowbreak "); i = end; continue; }
    }
    if (tex.startsWith("\\left", i) && !/^\\left[a-z]/.test(tex.slice(i)) || tex.startsWith("\\begin{", i)) depth++;
    else if (tex.startsWith("\\right", i) && !/^\\right[a-z]/.test(tex.slice(i)) || tex.startsWith("\\end{", i)) depth--;
    if (tex[i] === "{") depth++; else if (tex[i] === "}") depth--;
    out += tex[i];
    if (!depth && /[,;]/.test(tex[i]) && tex[i - 1] !== "\\" && /^\\(quad|qquad|,| )/.test(tex.slice(i + 1))) out += "\\allowbreak";
  }
  return out;
}
/** How many formulas stand on one line. */
const pieces = (tex) => tex.split(/[,;](?:\\allowbreak)?\\q?quad/).length;
function tex(source, where) {
  const out = breakable(chemistry(source.trim()));
  try { katex.renderToString(out, { throwOnError: true, strict: "ignore" }); } catch (e) { problems.push(`${where}: ${e.message}\n    ${source}`); }
  return out;
}
/** Text with $...$ inside. */
function prose(source, where) {
  const parts = source.trim().split("$");
  if (parts.length % 2 === 0) problems.push(`${where}: odd number of $ in "${source}"`);
  return parts.map((s, i) => (i % 2 ? tex(s, where) : s)).join("$");
}

const bundled = await build({
  stdin: { contents: 'export * from "./src/components/drawings/figures"; export { gen } from "./src/components/drawings/chalk";', resolveDir: ROOT },
  bundle: true, write: false, format: "esm", platform: "node",
});
const { FIGURES, drawFigure, gen } = await import(`data:text/javascript;base64,${Buffer.from(bundled.outputFiles[0].text).toString("base64")}`);

const sheets = {};
const used = new Set();
for (const file of readdirSync(DIR).filter((n) => n.endsWith(".txt"))) {
  let sheet, part;
  readFileSync(path.join(DIR, file), "utf8").split("\n").forEach((raw, n) => {
    const line = raw.trim();
    const where = `${file}:${n + 1}`;
    if (!line) return;
    if (line.startsWith("# ")) { const key = line.slice(2).trim(); if (sheets[key]) problems.push(`${where}: second sheet ${key}`); sheet = sheets[key] = []; part = null; return; }
    if (line.startsWith("## ")) { sheet.push((part = { title: prose(line.slice(3), where), rows: [] })); return; }
    if (!part) { problems.push(`${where}: no part yet`); return; }
    if (line.startsWith("- ")) part.rows.push({ fact: prose(line.slice(2), where) });
    else if (line.startsWith("! ") || line.startsWith("@ ")) {
      const cut = line.indexOf(" | ");
      if (cut < 0) { problems.push(`${where}: " | " is missing`); return; }
      const [head, tail] = [line.slice(2, cut).trim(), prose(line.slice(cut + 3), where)];
      if (line[0] === "!") part.rows.push({ trick: prose(head, where), means: tail });
      else { if (!FIGURES[head]) problems.push(`${where}: no figure "${head}"`); used.add(head); part.rows.push({ figure: head, caption: tail }); }
    } else {
      const top = line.startsWith("*");
      const body = top ? line.slice(1) : line;
      if (!body.includes(" :: ") && body.includes(" => ")) {
        const [label, rest] = body.split(" => ");
        const [say, note] = rest.split(" || ");
        part.rows.push({ label: prose(label, where), say: prose(say, where), ...(note ? { note: prose(note, where) } : {}), ...(top ? { top: 1 } : {}) });
        return;
      }
      const [label, rest] = body.split(" :: ");
      if (!rest) { problems.push(`${where}: " :: " is missing`); return; }
      const [formula, note] = rest.split(" || ");
      part.rows.push({ label: prose(label, where), tex: tex(formula, where), ...(note ? { note: prose(note, where) } : {}), ...(top ? { top: 1 } : {}) });
    }
  });
}
for (const name of Object.keys(FIGURES)) if (!used.has(name)) problems.push(`figure "${name}" is not used`);

const short = (d) => d.replace(/-?\d+\.\d+/g, (n) => String(Math.round(Number(n) * 10) / 10));
const escape = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const figures = {};
for (const name of Object.keys(FIGURES).sort()) {
  const { shapes, labels } = drawFigure(name);
  const paths = shapes.flatMap((shape) =>
    gen.toPaths(shape).filter((q) => q.stroke !== "transparent" || (q.fill && q.fill !== "none")).map((q, i) => {
      const faint = shape.options.fillStyle === "hachure" && shape.options.fill && (i === 0) ? ' opacity=".45"' : "";
      const dash = shape.options.strokeLineDash ? ` stroke-dasharray="${shape.options.strokeLineDash.join(" ")}"` : "";
      const fill = q.fill && q.fill !== "none" ? ` fill="${q.fill}"` : "";
      return `<path d="${short(q.d)}" stroke="${q.stroke}" stroke-width="${Math.round(q.strokeWidth * 9) / 10}"${fill}${faint}${dash}/>`;
    }),
  );
  figures[name] = paths.join("") + labels.filter((l) => l[2]).map(([x, y, s, size]) => `<text x="${Math.round(x)}" y="${Math.round(y)}" font-size="${size}" fill="var(--fg)">${escape(s)}</text>`).join("");
}
const count = (parts, test) => parts.reduce((sum, part) => sum + part.rows.filter(test).length, 0);
const index = Object.fromEntries(Object.entries(sheets).map(([key, parts]) => [key, { formulas: parts.flatMap((q) => q.rows).reduce((sum, r) => sum + (r.tex ? pieces(r.tex) : r.say ? 1 : 0), 0), tricks: count(parts, (r) => r.trick), figure: parts.flatMap((q) => q.rows).find((r) => r.figure)?.figure }]));
for (const [key, i] of Object.entries(index)) if (!i.figure) problems.push(`${key}: no figure`);

if (problems.length) { console.error(problems.join("\n")); console.error(`${problems.length} problems`); process.exitCode = 1; }
else {
  writeFileSync(path.join(ROOT, "src", "content", "sheets.json"), JSON.stringify(sheets));
  const out = path.join(ROOT, "public", "figures");
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  for (const [name, body] of Object.entries(figures)) {
    writeFileSync(path.join(out, `${name}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 150"><g id="f" fill="none" stroke-linecap="round" stroke-linejoin="round">${body}</g></svg>`);
  }
  writeFileSync(path.join(ROOT, "src", "lib", "sheet-index.json"), `${JSON.stringify(index, null, 1)}\n`);
  const total = (k) => Object.values(index).reduce((s, i) => s + i[k], 0);
  console.log(`${Object.keys(sheets).length} sheets, ${total("formulas")} formulas, ${total("tricks")} memory lines, ${Object.keys(figures).length} figures`);
}
