/**
 * Fix Alcohols/Phenols/Ethers, Aldehydes/Ketones, Amines, Biomolecules:
 * - pack all referenced figures (JPEG) into seed/assets-critical.tar.gz
 * - remap broken assets-clean paths
 * - wire missing option images when files exist
 * - light OCR/math cleanup on stems/options
 * - refresh repair payload + repair-ids for live seed upsert
 */
import {
  createReadStream,
  createWriteStream,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  statSync,
} from "node:fs";
import { createGunzip, createGzip } from "node:zlib";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BANK = path.join(ROOT, "seed", "bank.json.gz");
const CRITICAL = path.join(ROOT, "seed", "assets-critical.tar.gz");
const REPAIR_PAYLOAD = path.join(
  ROOT,
  "seed",
  "repairs",
  "all_subjects_changed_questions.json",
);
const REPAIR_IDS = path.join(ROOT, "seed", "repair-ids.json");
const REPORT = path.join(ROOT, "seed", "reports", "four_org_chem_fix.json");
const ASSET_SRC = [
  path.join(ROOT, "public"),
  "/agent/repos/pyq-master/public",
].filter((p) => existsSync(p));

const TARGET = new Set([
  "chemistry:alcohols-phenols-and-ethers",
  "chemistry:aldehydes-and-ketones",
  "chemistry:amines",
  "chemistry:biomolecules",
]);

function readGzipJson(file) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    createReadStream(file)
      .pipe(createGunzip())
      .on("data", (c) => chunks.push(c))
      .on("error", reject)
      .on("end", () => {
        try {
          resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
        } catch (err) {
          reject(err);
        }
      });
  });
}

function writeGzipJson(file, obj) {
  const tmp = `${file}.tmp`;
  writeFileSync(tmp, JSON.stringify(obj));
  // recompress via gzip stream
  return new Promise((resolve, reject) => {
    const inp = createReadStream(tmp);
    const out = createWriteStream(file);
    inp
      .pipe(createGzip({ level: 9 }))
      .pipe(out)
      .on("finish", () => {
        try {
          execFileSync("rm", ["-f", tmp]);
        } catch {
          /* ignore */
        }
        resolve();
      })
      .on("error", reject);
  });
}

function resolveAsset(rel) {
  const normalized = String(rel || "")
    .replace(/^\/+/, "")
    .replace(/^assets-clean\//, "assets/");
  for (const root of ASSET_SRC) {
    const cand = path.join(root, normalized);
    if (existsSync(cand) && statSync(cand).isFile()) return { disk: cand, rel: normalized };
    // stem.png vs stem_figure.png soft fallbacks
    if (normalized.endsWith("_stem.png")) {
      const alt = normalized.replace(/_stem\.png$/, "_stem_figure.png");
      const c2 = path.join(root, alt);
      if (existsSync(c2) && statSync(c2).isFile()) return { disk: c2, rel: alt };
    }
  }
  return null;
}

function repairLatex(src) {
  if (!src || typeof src !== "string") return src;
  let t = src
    .replace(/\r\n/g, "\n")
    .replace(/\\n/g, "\n")
    .replace(/\n+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\uff08/g, "(")
    .replace(/\uff09/g, ")")
    .replace(/\uff0c/g, ",")
    .trim();

  // common OCR word splits
  const wordFixes = [
    [/\bto\s*lui\s*dine\b/gi, "toluidine"],
    [/\bp-to\s*lui\s*dine\b/gi, "p-toluidine"],
    [/\bCy\s*clo\s*hex\s*yl\b/gi, "Cyclohexyl"],
    [/\bCy\s*clo\s*hexane\b/gi, "Cyclohexane"],
    [/\bcarb\s*aldehyde\b/gi, "carbaldehyde"],
    [/\bPhenol\s*phthalein\b/gi, "Phenolphthalein"],
    [/\bSalic\s*yl\s*aldehyde\b/gi, "Salicylaldehyde"],
    [/\bToludine\b/gi, "Toluidine"],
    [/\bbenz\s*amide\b/gi, "benzamide"],
    [/\bani\s*line\b/gi, "aniline"],
    [/\bbrom\s*ination\b/gi, "bromination"],
    [/\bnitr\s*ation\b/gi, "nitration"],
    [/\bTollen'?s\s*test\b/gi, "Tollens' test"],
  ];
  for (const [re, rep] of wordFixes) t = t.replace(re, rep);

  // spaced chem formulas
  t = t
    .replace(/\bH\s*2\s*SO\s*4\b/gi, "H2SO4")
    .replace(/\bH\s*NO\s*3\b/gi, "HNO3")
    .replace(/\bH\s*2\s*O\b/gi, "H2O")
    .replace(/\bNH\s*3\b/gi, "NH3")
    .replace(/\bNO\s*2\b/gi, "NO2")
    .replace(/\bCH\s*3\b/g, "CH3")
    .replace(/\bBr\s*2\b/g, "Br2")
    .replace(/\bCl\s*2\b/g, "Cl2");

  // glue $ delimiters
  t = t.replace(/([A-Za-z0-9.,;:?!\)])\$(?!\$)/g, "$1 $");
  t = t.replace(/([A-Za-z0-9])\$(?=\\)/g, "$1 $");
  if ((t.match(/\$/g) || []).length % 2 === 1) {
    const idx = t.lastIndexOf("$");
    if (idx >= 0) t = t.slice(0, idx) + t.slice(idx + 1);
  }
  return t;
}

function chapterIdOf(q) {
  const id = String(q.id || "");
  const parts = id.split(":");
  if (parts.length >= 2 && !id.startsWith("jee-")) return `${parts[0]}:${parts[1]}`;
  return null;
}

function collectPaths(q) {
  const out = [];
  const stem = q.stem || {};
  for (const im of stem.images || []) {
    if (im?.path) out.push(["stem", im]);
    else if (typeof im === "string") out.push(["stem", { path: im }]);
  }
  for (const opt of q.options || []) {
    if (opt?.image?.path) out.push(["opt", opt.image, opt]);
    else if (typeof opt?.image === "string") out.push(["opt", { path: opt.image }, opt]);
  }
  return out;
}

function rewritePathToJpg(rel) {
  return rel.replace(/\.(png|jpeg|webp)$/i, ".jpg");
}

async function optimizeToJpg(diskPath) {
  const input = readFileSync(diskPath);
  return sharp(input)
    .rotate()
    .resize({ width: 1400, withoutEnlargement: true })
    .jpeg({ quality: 72, mozjpeg: true })
    .toBuffer();
}

function wireMissingOptionImages(q, chapterSlug) {
  let n = 0;
  for (const opt of q.options || []) {
    if (!opt || opt.image?.path) continue;
    if ((opt.latex || "").trim()) continue; // text option
    const qNo = String(q.q_no || q.id.split(":").pop()?.replace(/^q/, "")).padStart(3, "0");
    const candidates = [
      `assets/chapters/chemistry/${chapterSlug}/q${qNo}_option_${opt.label}.png`,
      `assets/chapters/chemistry/${chapterSlug}/q${qNo}_opt_${opt.label}.png`,
    ];
    for (const c of candidates) {
      if (resolveAsset(c)) {
        opt.image = {
          path: c,
          role: "option_figure",
          alt: `Option ${opt.label}`,
        };
        opt.latex = opt.latex || "";
        n += 1;
        break;
      }
    }
  }
  return n;
}

function fixBrokenStemImage(q) {
  const stem = q.stem || (q.stem = { latex: "", images: [] });
  if (!Array.isArray(stem.images)) stem.images = [];
  const fixed = [];
  let changed = 0;
  for (const im of stem.images) {
    const raw = typeof im === "string" ? im : im?.path;
    if (!raw) continue;
    let rel = String(raw).replace(/^\/+/, "").replace(/^assets-clean\//, "assets/");
    let hit = resolveAsset(rel);
    if (!hit && rel.endsWith("_page.png")) {
      // page dumps often unused; drop if unresolvable
      changed += 1;
      continue;
    }
    if (!hit && rel.includes("/q45_stem.png")) {
      hit = resolveAsset(rel.replace("assets-clean/", "assets/"));
    }
    if (!hit) {
      // keep but mark; pack step will skip
      fixed.push(typeof im === "string" ? { path: rel, role: "stem_figure" } : { ...im, path: rel });
      continue;
    }
    const next = typeof im === "string" ? { path: hit.rel, role: "stem_figure" } : { ...im, path: hit.rel };
    if (next.path !== raw) changed += 1;
    fixed.push(next);
  }
  stem.images = fixed;
  return changed;
}

async function main() {
  console.log("loading bank…");
  const bank = await readGzipJson(BANK);
  const touched = [];
  const needed = new Map(); // rel png/jpg source path -> disk
  let wiredOpts = 0;
  let stemFixes = 0;
  let latexFixes = 0;

  for (const ch of bank.chapters || []) {
    const cid = ch.id || `${ch.subject}:${ch.slug}`;
    if (!TARGET.has(cid)) continue;
    const slug = ch.slug || cid.split(":")[1];
    for (const q of ch.questions || []) {
      let changed = false;

      const sf = fixBrokenStemImage(q);
      if (sf) {
        stemFixes += sf;
        changed = true;
      }

      const w = wireMissingOptionImages(q, slug);
      if (w) {
        wiredOpts += w;
        changed = true;
      }

      // latex cleanup
      if (q.stem?.latex) {
        const next = repairLatex(q.stem.latex);
        if (next !== q.stem.latex) {
          q.stem.latex = next;
          latexFixes += 1;
          changed = true;
        }
      }
      for (const opt of q.options || []) {
        if (opt?.latex) {
          const next = repairLatex(opt.latex);
          if (next !== opt.latex) {
            opt.latex = next;
            latexFixes += 1;
            changed = true;
          }
        }
      }
      if (q.solution?.latex) {
        const next = repairLatex(q.solution.latex);
        if (next !== q.solution.latex) {
          q.solution.latex = next;
          changed = true;
        }
      }

      // collect figure paths + convert path strings to .jpg for pack
      const stem = q.stem || {};
      for (const im of stem.images || []) {
        if (!im?.path) continue;
        const hit = resolveAsset(im.path);
        if (!hit) continue;
        const jpgRel = rewritePathToJpg(hit.rel);
        needed.set(jpgRel, hit.disk);
        if (im.path !== jpgRel) {
          im.path = jpgRel;
          changed = true;
        }
      }
      for (const opt of q.options || []) {
        const im = opt?.image;
        if (!im?.path) continue;
        const hit = resolveAsset(im.path);
        if (!hit) continue;
        const jpgRel = rewritePathToJpg(hit.rel);
        needed.set(jpgRel, hit.disk);
        if (im.path !== jpgRel) {
          im.path = jpgRel;
          changed = true;
        }
      }

      // special: amines q003 option A/D files exist
      if (q.id === "chemistry:amines:q003") {
        for (const lab of ["A", "D"]) {
          const opt = (q.options || []).find((o) => o.label === lab);
          if (!opt) continue;
          const p = `assets/chapters/chemistry/amines/q003_option_${lab}.png`;
          const hit = resolveAsset(p);
          if (hit) {
            const jpgRel = rewritePathToJpg(hit.rel);
            needed.set(jpgRel, hit.disk);
            opt.image = { path: jpgRel, role: "option_figure", alt: `Option ${lab}` };
            opt.latex = "";
            changed = true;
            wiredOpts += 1;
          }
        }
      }

      // alcohols q098 stem
      if (q.id === "chemistry:alcohols-phenols-and-ethers:q098") {
        const p = "assets/full_papers/2022/jee-main-2022-27-jun-shift-2/q45_stem.png";
        const hit = resolveAsset(p);
        if (hit) {
          const jpgRel = rewritePathToJpg(hit.rel);
          needed.set(jpgRel, hit.disk);
          q.stem.images = [
            {
              path: jpgRel,
              role: "stem_figure",
              alt: "Match List I with List II",
            },
          ];
          changed = true;
          stemFixes += 1;
        }
      }

      if (changed) touched.push(q.id);
    }
  }

  console.log({
    touched: touched.length,
    stemFixes,
    wiredOpts,
    latexFixes,
    assets: needed.size,
  });

  // Build staging dir and critical tar
  const stage = path.join(ROOT, ".tmp-four-chem-assets");
  execFileSync("rm", ["-rf", stage]);
  mkdirSync(stage, { recursive: true });

  let bytes = 0;
  let packed = 0;
  for (const [jpgRel, disk] of needed) {
    const outPath = path.join(stage, jpgRel);
    mkdirSync(path.dirname(outPath), { recursive: true });
    const buf = await optimizeToJpg(disk);
    writeFileSync(outPath, buf);
    bytes += buf.length;
    packed += 1;
    if (packed % 200 === 0) console.log(`optimized ${packed}/${needed.size}`);
  }
  console.log(`optimized ${packed} files, ${(bytes / 1e6).toFixed(1)} MB`);

  // tar.gz
  execFileSync(
    "tar",
    ["-czf", CRITICAL, "-C", stage, "assets"],
    { stdio: "inherit" },
  );
  const gz = statSync(CRITICAL).size;
  console.log(`wrote ${CRITICAL} (${(gz / 1e6).toFixed(1)} MB)`);

  // Persist bank
  console.log("writing bank.json.gz…");
  // write compact via python for speed/memory
  writeFileSync(
    path.join(ROOT, "seed", "bank.fourchem.json"),
    JSON.stringify(bank),
  );
  execFileSync(
    "python3",
    [
      "-c",
      "import gzip,shutil,sys; shutil.copyfileobj(open(sys.argv[1],'rb'), gzip.open(sys.argv[2],'wb',9))",
      path.join(ROOT, "seed", "bank.fourchem.json"),
      BANK,
    ],
    { stdio: "inherit" },
  );
  execFileSync("rm", ["-f", path.join(ROOT, "seed", "bank.fourchem.json")]);

  // Merge into repair payload (keep other subjects; replace these chapter qs)
  let payload = { questions: [] };
  if (existsSync(REPAIR_PAYLOAD)) {
    payload = JSON.parse(readFileSync(REPAIR_PAYLOAD, "utf8"));
  }
  const byId = new Map((payload.questions || []).map((q) => [q.id, q]));
  for (const ch of bank.chapters || []) {
    const cid = ch.id || `${ch.subject}:${ch.slug}`;
    if (!TARGET.has(cid)) continue;
    for (const q of ch.questions || []) byId.set(q.id, q);
  }
  payload.questions = [...byId.values()];
  mkdirSync(path.dirname(REPAIR_PAYLOAD), { recursive: true });
  writeFileSync(REPAIR_PAYLOAD, JSON.stringify(payload));
  console.log(`repair payload questions: ${payload.questions.length}`);

  // repair ids = touched + all target chapter ids (ensure upsert of path rewrites)
  const allTargetIds = [];
  for (const ch of bank.chapters || []) {
    const cid = ch.id || `${ch.subject}:${ch.slug}`;
    if (!TARGET.has(cid)) continue;
    for (const q of ch.questions || []) allTargetIds.push(q.id);
  }
  let prevIds = [];
  if (existsSync(REPAIR_IDS)) {
    try {
      prevIds = JSON.parse(readFileSync(REPAIR_IDS, "utf8"));
      if (!Array.isArray(prevIds)) prevIds = prevIds.ids || [];
    } catch {
      prevIds = [];
    }
  }
  const idSet = new Set([...prevIds, ...allTargetIds]);
  writeFileSync(REPAIR_IDS, JSON.stringify([...idSet], null, 2));

  mkdirSync(path.dirname(REPORT), { recursive: true });
  writeFileSync(
    REPORT,
    JSON.stringify(
      {
        chapters: [...TARGET],
        touched: touched.length,
        stemFixes,
        wiredOpts,
        latexFixes,
        packed,
        criticalBytes: gz,
        sampleTouched: touched.slice(0, 30),
        anisole: "chemistry:alcohols-phenols-and-ethers:q157",
      },
      null,
      2,
    ),
  );

  execFileSync("rm", ["-rf", stage]);
  console.log("done");
}

await main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
