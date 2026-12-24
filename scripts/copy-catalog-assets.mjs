/**
 * Copy the read-only catalog packs into public/__catalog so Cloudflare static
 * assets can serve them to the Worker. Filenames are decoded (`%3A` -> `:`)
 * because the asset server resolves URL paths after decoding.
 *
 * These files include answer keys. Runtime middleware must 404 /__catalog.
 */
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync, gzipSync } from "node:zlib";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "seed", "catalog");
const DEST = path.join(ROOT, "public", "__catalog");
// JEE Advanced packs live outside seed/catalog because build-catalog.mjs rebuilds that folder.
const ADVANCED_SRC = path.join(ROOT, "seed", "advanced", "papers");

function decodeTree(dir) {
  for (const name of readdirSync(dir)) {
    const from = path.join(dir, name);
    const decoded = decodeURIComponent(name);
    const to = decoded === name ? from : path.join(dir, decoded);
    if (to !== from) renameSync(from, to);
    if (statSync(to).isDirectory()) decodeTree(to);
  }
}

function liteQuestion(question) {
  return {
    id: question.id,
    subject_id: question.subject_id,
    chapter_id: question.chapter_id ?? null,
    chapter_name: question.chapter_name ?? null,
    paper_id: question.paper_id ?? null,
    q_no: question.q_no ?? null,
    section: question.section ?? null,
    type: question.type,
    stem_latex: question.stem_latex || "",
    year: question.year ?? null,
    shift: question.shift ?? null,
    exam_date: question.exam_date ?? null,
    session_label: question.session_label ?? null,
  };
}

function ensureQuestionsLite() {
  const dest = path.join(SRC, "questions-lite.json.gz");
  const papersDir = path.join(SRC, "papers");
  if (!existsSync(papersDir)) return;
  const questions = [];
  for (const name of readdirSync(papersDir).sort()) {
    if (!name.endsWith(".json.gz")) continue;
    const parsed = JSON.parse(gunzipSync(readFileSync(path.join(papersDir, name))).toString("utf8"));
    for (const question of parsed.questions || []) questions.push(liteQuestion(question));
  }
  writeFileSync(dest, gzipSync(Buffer.from(JSON.stringify({ questions }))));
}

export function copyCatalogAssets() {
  if (!existsSync(SRC)) {
    console.warn("catalog assets skipped: seed/catalog is missing");
    return;
  }
  ensureQuestionsLite();
  rmSync(DEST, { recursive: true, force: true });
  mkdirSync(path.dirname(DEST), { recursive: true });
  cpSync(SRC, DEST, { recursive: true });
  decodeTree(DEST);
  if (existsSync(ADVANCED_SRC)) {
    cpSync(ADVANCED_SRC, path.join(DEST, "advanced"), { recursive: true });
  }
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  copyCatalogAssets();
  console.log("copied catalog packs to public/__catalog");
}
