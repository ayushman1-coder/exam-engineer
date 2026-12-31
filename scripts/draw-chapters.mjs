/**
 * Writes the small slate of each chapter to public/chalk, and the list of names
 * to src/lib/chapter-drawings.json. Run it after a change in
 * src/components/drawings/chapters.ts:  npm run drawings
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "public", "chalk");
// The board's chalk colours. An image file cannot read the variables of the page.
const CHALK = {
  fg: "#f2efe5", muted: "#a9c0b5", main: "#ffd571", physics: "#94c2ff", chemistry: "#ffa5cd", mathematics: "#ffb884",
  biology: "#bfe48c", neet: "#86dfe4", bitsat: "#cbb5ff", nda: "#d9d68a",
};
const result = await build({
  stdin: { contents: 'export * from "./src/components/drawings/chapters"; export { gen } from "./src/components/drawings/chalk";', resolveDir: ROOT },
  bundle: true, write: false, format: "esm", platform: "node",
});
const { CHAPTER_DRAWINGS, drawChapter, gen } = await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString("base64")}`);
const colour = (c) => (c || "none").replace(/var\(--(\w+)\)/, (_, name) => CHALK[name]);
const short = (d) => d.replace(/-?\d+\.\d+/g, (n) => String(Math.round(Number(n))));

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const names = Object.keys(CHAPTER_DRAWINGS).sort();
let bytes = 0;
for (const name of names) {
  const paths = drawChapter(name, true).shapes.flatMap((shape) =>
    gen.toPaths(shape).map((p, i) => {
      const faint = i === 0 && shape.options.fill && shape.options.fillStyle === "hachure" ? ' opacity=".5"' : "";
      const dash = shape.options.strokeLineDash ? ` stroke-dasharray="${shape.options.strokeLineDash.join(" ")}"` : "";
      const fill = p.fill && p.fill !== "none" ? ` fill="${colour(p.fill)}"` : "";
      return `<path d="${short(p.d)}" stroke="${colour(p.stroke)}" stroke-width="${Math.round(p.strokeWidth * 10) / 10}"${fill}${faint}${dash}/>`;
    }),
  );
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -4 340 224" fill="none" stroke-linecap="round" stroke-linejoin="round">${paths.join("")}</svg>`;
  bytes += svg.length;
  writeFileSync(path.join(OUT, `${name}.svg`), svg);
}
writeFileSync(path.join(ROOT, "src", "lib", "chapter-drawings.json"), `${JSON.stringify(names, null, 1)}\n`);
console.log(`${names.length} drawings, ${Math.round(bytes / 1024)} KB`);
