/**
 * Production seed from seed/bank.json.gz into Postgres.
 * - Empty DB: full import of chapters + papers.
 * - Non-empty DB: repair upsert for ids listed in seed/repair-ids.json
 *   (chapter↔paper sync / chem cleanup), including option/stem assets.
 */
import { createHash } from "node:crypto";
import { existsSync, createReadStream, readFileSync, statSync, mkdirSync } from "node:fs";
// readFileSync used for asset bytea upload
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createGunzip } from "node:zlib";
import pg from "pg";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BANK = path.join(ROOT, "seed", "bank.json.gz");
const REPAIR_IDS = path.join(ROOT, "seed", "repair-ids.json");
const PHYSICS_REPAIR_IDS = path.join(ROOT, "seed", "physics-repair-ids.json");
const ALL_SUBJECTS_REPAIR_IDS = path.join(ROOT, "seed", "all-subjects-repair-ids.json");
const ALL_SUBJECTS_CHANGED = path.join(
  ROOT,
  "seed",
  "repairs",
  "all_subjects_changed_questions.json",
);
const ASSETS_TAR = path.join(ROOT, "seed", "assets.tar.gz");
const ASSETS_REPAIR_TAR = path.join(ROOT, "seed", "assets-repair.tar.gz");
const ASSET_ROOT = path.join(ROOT, "public");

function loadRepairIds() {
  const seen = new Set();
  const out = [];
  for (const file of [REPAIR_IDS, PHYSICS_REPAIR_IDS, ALL_SUBJECTS_REPAIR_IDS]) {
    if (!existsSync(file)) continue;
    const ids = JSON.parse(readFileSync(file, "utf8"));
    if (!Array.isArray(ids)) continue;
    for (const id of ids) {
      if (!id || seen.has(id)) continue;
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

const ALLOWED_ASSET_EXT = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg"]);

function safeExtractTar(tarPath, label) {
  const listing = execFileSync("tar", ["-tzf", tarPath], { encoding: "utf8" })
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  for (const entry of listing) {
    const normalized = entry.replace(/^\.?\//, "");
    if (
      !normalized ||
      normalized.startsWith("/") ||
      normalized.includes("..") ||
      normalized.includes("\0")
    ) {
      throw new Error(`${label}: refused unsafe path ${entry}`);
    }
    if (normalized.endsWith("/")) continue;
    if (!normalized.startsWith("assets/")) {
      throw new Error(`${label}: refused non-assets path ${entry}`);
    }
    const ext = path.extname(normalized).toLowerCase();
    if (!ALLOWED_ASSET_EXT.has(ext)) {
      throw new Error(`${label}: refused non-image path ${entry}`);
    }
  }
  console.log(`seed: extracting ${label} → public/ (${listing.length} entries)`);
  execFileSync("tar", ["-xzf", tarPath, "-C", ASSET_ROOT], { stdio: "inherit" });
}

function extractAssetsOverlay() {
  mkdirSync(ASSET_ROOT, { recursive: true });
  // Prefer scripts/extract-assets.mjs during build/start; keep seed resilient if called alone.
  if (existsSync(ASSETS_TAR) && !existsSync(path.join(ASSET_ROOT, "assets"))) {
    safeExtractTar(ASSETS_TAR, "seed/assets.tar.gz");
  } else if (!existsSync(ASSETS_TAR)) {
    console.warn("seed: seed/assets.tar.gz missing — figure URLs may 404 until assets are packed");
  }
  // Optional repair overlay (image-only under assets/).
  if (existsSync(ASSETS_REPAIR_TAR)) {
    safeExtractTar(ASSETS_REPAIR_TAR, "seed/assets-repair.tar.gz");
  }
}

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

function titleFromSlug(slug) {
  return String(slug || "")
    .split("-")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function sessionFromDate(examDate) {
  if (!examDate) return null;
  const month = Number(String(examDate).slice(5, 7));
  const map = {
    1: "January", 2: "February", 3: "March", 4: "April", 5: "May", 6: "June",
    7: "July", 8: "August", 9: "September", 10: "October", 11: "November", 12: "December",
  };
  return map[month] || null;
}

function normalizeType(t) {
  const v = String(t || "other");
  return ["mcq_single", "mcq_multi", "numerical", "assert_reason", "other"].includes(v)
    ? v
    : "other";
}

function assetIdFor(relPath) {
  return createHash("sha1").update(relPath).digest("hex").slice(0, 24);
}

async function ensureAsset(client, relPath, kind, alt) {
  if (!relPath) return null;
  const normalized = String(relPath).replace(/^\/+/, "");
  const publicPath = normalized.startsWith("assets/")
    ? normalized
    : `assets/${normalized.replace(/^assets\//, "")}`;
  const id = assetIdFor(publicPath);
  const diskPath = path.join(ASSET_ROOT, publicPath);
  let bytes = null;
  let content = null;
  try {
    bytes = statSync(diskPath).size;
    // Blobs are optional — static /assets after extract is enough for publish.
    // Opt in with SEED_UPLOAD_BLOBS=1 (and keep rows under 2.5MB).
    if (
      process.env.SEED_UPLOAD_BLOBS === "1" &&
      bytes > 0 &&
      bytes <= 2_500_000
    ) {
      content = readFileSync(diskPath);
    }
  } catch {
    bytes = null;
    content = null;
  }
  const niceAlt =
    alt && /^figure for (q\d+|.*:q\d+)/i.test(String(alt).trim())
      ? "Figure"
      : alt || null;
  await client.query(
    `insert into assets (id, path, url, kind, bytes, alt, content)
     values ($1,$2,$3,$4,$5,$6,$7)
     on conflict (id) do update set
       path=excluded.path,
       url=excluded.url,
       kind=excluded.kind,
       bytes=coalesce(excluded.bytes, assets.bytes),
       alt=coalesce(excluded.alt, assets.alt),
       content=coalesce(excluded.content, assets.content)`,
    [id, publicPath, `/${publicPath}`, kind, bytes, niceAlt, content],
  );
  return id;
}

function indexBankQuestions(bank) {
  const byId = new Map();
  const chapterCtx = new Map();
  for (const ch of bank.chapters || []) {
    const subject = String(ch.subject || "").toLowerCase();
    const slug = ch.slug || String(ch.id || "").split(":").pop();
    const chapterId = ch.id || `${subject}:${slug}`;
    for (const q of ch.questions || []) {
      byId.set(q.id, q);
      chapterCtx.set(q.id, {
        subject,
        chapterId,
        sourceKind: "chapter_pdf",
        sourcePdf: ch.source_pdf || null,
      });
    }
  }
  for (const paper of bank.papers || []) {
    for (const q of paper.questions || []) {
      byId.set(q.id, q);
      chapterCtx.set(q.id, {
        subject: q.subject,
        paperId: paper.id,
        year: paper.year,
        shift: paper.shift ?? null,
        examDate: paper.exam_date || null,
        sessionLabel: sessionFromDate(paper.exam_date),
        sourceKind: "full_paper_pdf",
        sourcePdf: paper.source_pdf || null,
      });
    }
  }
  // Overlay compact repair payload (shipped even when bank.json.gz is gitignored).
  if (existsSync(ALL_SUBJECTS_CHANGED)) {
    try {
      const payload = JSON.parse(readFileSync(ALL_SUBJECTS_CHANGED, "utf8"));
      for (const q of payload.questions || []) {
        if (!q?.id) continue;
        byId.set(q.id, q);
        if (!chapterCtx.has(q.id)) {
          const subject = String(q.subject || String(q.id).split(":")[0] || "").toLowerCase();
          chapterCtx.set(q.id, {
            subject,
            chapterId: String(q.id).startsWith("jee-") ? null : String(q.id).split(":").slice(0, 2).join(":"),
            paperId: String(q.id).startsWith("jee-") ? String(q.id).split(":")[0] : null,
            year: q.year ?? null,
            shift: q.shift ?? null,
            examDate: q.exam_date || null,
            sessionLabel: q.session_label || sessionFromDate(q.exam_date),
            sourceKind: String(q.id).startsWith("jee-") ? "full_paper_pdf" : "chapter_pdf",
            sourcePdf: null,
          });
        }
      }
    } catch (err) {
      console.warn("seed: failed to overlay all_subjects_changed_questions.json", err?.message || err);
    }
  }
  return { byId, chapterCtx };
}

async function upsertQuestion(client, q, ctx) {
  const subject = String(q.subject || ctx.subject || "").toLowerCase();
  if (!["physics", "chemistry", "mathematics"].includes(subject)) return;
  const type = normalizeType(q.type);
  const stem = q.stem || {};
  const answer = q.answer || {};
  const solution = q.solution || {};
  const stemLatex = stem.latex || "";
  const year = q.year ?? ctx.year ?? null;
  const shift = q.shift ?? ctx.shift ?? null;
  const examDate = q.exam_date ?? ctx.examDate ?? null;
  const sessionLabel = q.session_label || ctx.sessionLabel || sessionFromDate(examDate);
  const searchText = [stemLatex, subject, String(year || "")].join(" ").replace(/\s+/g, " ").trim();

  await client.query(
    `insert into questions (
      id, subject_id, chapter_id, paper_id, q_no, section, type, stem_latex,
      marks, negative_marks, correct_option, correct_value, value_tolerance,
      solution_latex, solution_status, source_kind, source_pdf, source_pages,
      year, shift, exam_date, session_label, search_text, updated_at
    ) values (
      $1,$2,$3,$4,$5,$6,$7,$8,
      $9,$10,$11,$12,$13,
      $14,$15,$16,$17,$18,
      $19,$20,$21,$22,$23, now()
    )
    on conflict (id) do update set
      chapter_id=coalesce(excluded.chapter_id, questions.chapter_id),
      paper_id=coalesce(excluded.paper_id, questions.paper_id),
      stem_latex=excluded.stem_latex,
      correct_option=excluded.correct_option,
      correct_value=excluded.correct_value,
      solution_latex=excluded.solution_latex,
      solution_status=excluded.solution_status,
      year=coalesce(excluded.year, questions.year),
      shift=coalesce(excluded.shift, questions.shift),
      session_label=coalesce(excluded.session_label, questions.session_label),
      search_text=excluded.search_text,
      updated_at=now()`,
    [
      q.id,
      subject,
      ctx.chapterId || null,
      ctx.paperId || null,
      q.q_no ?? null,
      q.section ?? null,
      type,
      stemLatex,
      q.marks ?? null,
      q.negative_marks ?? null,
      answer.correct_option ?? null,
      answer.correct_value ?? null,
      answer.tolerance ?? 0,
      solution.latex ?? null,
      solution.status || "pending",
      ctx.sourceKind,
      ctx.sourcePdf || null,
      Array.isArray(q.source_pages) ? q.source_pages : null,
      year,
      shift,
      examDate,
      sessionLabel,
      searchText,
    ],
  );

  if (ctx.chapterId) {
    await client.query(
      `insert into question_chapters (question_id, chapter_id, is_primary)
       values ($1,$2,true) on conflict do nothing`,
      [q.id, ctx.chapterId],
    );
  }

  await client.query(`delete from question_options where question_id=$1`, [q.id]);
  await client.query(`delete from question_assets where question_id=$1`, [q.id]);

  let order = 0;
  for (const opt of q.options || []) {
    let assetId = null;
    if (opt.image) {
      const imgPath = typeof opt.image === "string" ? opt.image : opt.image.path;
      assetId = await ensureAsset(client, imgPath, "option_figure", `Option ${opt.label}`);
    }
    await client.query(
      `insert into question_options (question_id, label, latex, asset_id, sort_order)
       values ($1,$2,$3,$4,$5)`,
      [q.id, opt.label, opt.latex || null, assetId, order++],
    );
  }

  let pos = 0;
  for (const img of stem.images || []) {
    const imgPath = typeof img === "string" ? img : img.path;
    const role = (typeof img === "object" && img.role) || "stem_figure";
    const assetId = await ensureAsset(client, imgPath, role, img.alt || `Figure for ${q.id}`);
    if (assetId) {
      await client.query(
        `insert into question_assets (question_id, asset_id, role, position)
         values ($1,$2,$3,$4) on conflict do nothing`,
        [q.id, assetId, role, pos++],
      );
    }
  }

  for (const img of solution.images || []) {
    const imgPath = typeof img === "string" ? img : img.path;
    const assetId = await ensureAsset(
      client,
      imgPath,
      "solution_figure",
      `Solution figure for ${q.id}`,
    );
    if (assetId) {
      await client.query(
        `insert into question_assets (question_id, asset_id, role, position)
         values ($1,$2,$3,$4) on conflict do nothing`,
        [q.id, assetId, "solution_figure", pos++],
      );
    }
  }
}

async function ensureSubjects(client) {
  for (const [id, name] of [
    ["physics", "Physics"],
    ["chemistry", "Chemistry"],
    ["mathematics", "Mathematics"],
  ]) {
    await client.query(
      `insert into subjects (id, name) values ($1,$2) on conflict (id) do update set name=excluded.name`,
      [id, name],
    );
  }
}

async function fullSeed(client, bank) {
  await ensureSubjects(client);
  let qCount = 0;
  for (const ch of bank.chapters || []) {
    const subject = String(ch.subject || "").toLowerCase();
    const slug = ch.slug || String(ch.id || "").split(":").pop();
    const chapterId = ch.id || `${subject}:${slug}`;
    const name = titleFromSlug(slug);
    await client.query(
      `insert into chapters (id, subject_id, slug, name, source_pdf_url)
       values ($1,$2,$3,$4,$5)
       on conflict (id) do update set name=excluded.name`,
      [chapterId, subject, slug, name, ch.source_pdf || null],
    );
    for (const q of ch.questions || []) {
      await upsertQuestion(client, q, {
        subject,
        chapterId,
        sourceKind: "chapter_pdf",
        sourcePdf: ch.source_pdf || null,
      });
      qCount += 1;
      if (qCount % 2000 === 0) console.log(`seed: ${qCount} questions…`);
    }
  }

  for (const paper of bank.papers || []) {
    const paperId = paper.id;
    const year = paper.year;
    const shift = paper.shift ?? null;
    const examDate = paper.exam_date || null;
    const sessionLabel = sessionFromDate(examDate);
    const qs = paper.questions || [];
    await client.query(
      `insert into exam_papers (id, exam, year, exam_date, shift, session_label, question_count, source_pdf_url)
       values ($1,'jee-main',$2,$3,$4,$5,$6,$7)
       on conflict (id) do update set question_count=excluded.question_count`,
      [paperId, year, examDate, shift, sessionLabel, qs.length, paper.source_pdf || null],
    );
    for (const q of qs) {
      await upsertQuestion(client, q, {
        subject: q.subject,
        paperId,
        year,
        shift,
        examDate,
        sessionLabel,
        sourceKind: "full_paper_pdf",
        sourcePdf: paper.source_pdf || null,
      });
      qCount += 1;
      if (qCount % 2000 === 0) console.log(`seed: ${qCount} questions…`);
    }
  }
  console.log(`seed: done, questions upserted ~${qCount}`);
}

async function repairSeed(client, bank) {
  const ids = loadRepairIds();
  if (ids.length === 0) {
    console.log("seed repair: no repair-ids.json / physics-repair-ids.json — skip");
    return;
  }
  await ensureSubjects(client);
  const { byId, chapterCtx } = indexBankQuestions(bank);
  // Ensure chapters referenced by repairs exist
  for (const ch of bank.chapters || []) {
    const subject = String(ch.subject || "").toLowerCase();
    const slug = ch.slug || String(ch.id || "").split(":").pop();
    const chapterId = ch.id || `${subject}:${slug}`;
    await client.query(
      `insert into chapters (id, subject_id, slug, name, source_pdf_url)
       values ($1,$2,$3,$4,$5)
       on conflict (id) do update set name=excluded.name`,
      [chapterId, subject, slug, titleFromSlug(slug), ch.source_pdf || null],
    );
  }

  const budgetMs = Number(process.env.SEED_TIME_BUDGET_MS || 0);
  const started = Date.now();
  let n = 0;
  let missing = 0;
  for (const id of ids) {
    if (budgetMs > 0 && Date.now() - started > budgetMs) {
      console.log(`seed repair: time budget hit after ${n}/${ids.length}`);
      break;
    }
    const q = byId.get(id);
    if (!q) {
      missing += 1;
      continue;
    }
    // Only repair rows that already exist in production (or always upsert).
    await upsertQuestion(client, q, chapterCtx.get(id) || { subject: q.subject });
    n += 1;
    if (n % 500 === 0) console.log(`seed repair: ${n}/${ids.length}…`);
  }
  console.log(`seed repair: upserted ${n} (missing in bank: ${missing})`);
}

async function uploadDiskAssetBlobs(client) {
  // Heavy: can OOM/timeout publish builds. Opt in with SEED_UPLOAD_BLOBS=1.
  if (process.env.SEED_UPLOAD_BLOBS !== "1") {
    console.log("seed: skip asset blob upload (set SEED_UPLOAD_BLOBS=1 to enable)");
    return;
  }
  const assetsDir = path.join(ASSET_ROOT, "assets");
  if (!existsSync(assetsDir)) {
    console.log("seed: no public/assets to upload as blobs");
    return;
  }
  // Ensure column exists even if migrate order races.
  await client.query(`alter table assets add column if not exists content bytea`);
  const { execFileSync } = await import("node:child_process");
  let listing = [];
  try {
    listing = execFileSync("find", [assetsDir, "-type", "f"], { encoding: "utf8" })
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
  } catch {
    listing = [];
  }
  let n = 0;
  for (const file of listing) {
    const rel = path.relative(ASSET_ROOT, file).replace(/\\/g, "/");
    if (!rel.startsWith("assets/")) continue;
    const ext = path.extname(rel).toLowerCase();
    if (!ALLOWED_ASSET_EXT.has(ext)) continue;
    try {
      const st = statSync(file);
      if (st.size <= 0 || st.size > 2_500_000) continue;
      await ensureAsset(client, rel, "figure", "Figure");
      n += 1;
      if (n % 200 === 0) console.log(`seed: uploaded ${n} asset blobs…`);
    } catch {
      // skip unreadable
    }
  }
  console.log(`seed: uploaded ${n} asset blobs into Postgres`);
}

async function repairFromPayloadOnly(client) {
  if (!existsSync(ALL_SUBJECTS_CHANGED)) {
    console.log("seed: no repair payload — nothing to upsert");
    return;
  }
  const payload = JSON.parse(readFileSync(ALL_SUBJECTS_CHANGED, "utf8"));
  const questions = payload.questions || [];
  await ensureSubjects(client);
  const emptyBank = { chapters: [], papers: [] };
  const { byId, chapterCtx } = indexBankQuestions(emptyBank);
  // indexBankQuestions already overlays ALL_SUBJECTS_CHANGED
  const budgetMs = Number(process.env.SEED_TIME_BUDGET_MS || 0);
  const started = Date.now();
  let n = 0;
  for (const q of byId.values()) {
    if (budgetMs > 0 && Date.now() - started > budgetMs) {
      console.log(`seed payload repair: time budget hit after ${n}/${byId.size}`);
      break;
    }
    // Ensure chapter row exists for chapter questions
    const ctx = chapterCtx.get(q.id) || { subject: q.subject };
    if (ctx.chapterId) {
      const subject = String(ctx.subject || q.subject || "").toLowerCase();
      const slug = String(ctx.chapterId).split(":").pop();
      await client.query(
        `insert into chapters (id, subject_id, slug, name, source_pdf_url)
         values ($1,$2,$3,$4,$5)
         on conflict (id) do update set name=excluded.name`,
        [ctx.chapterId, subject, slug, titleFromSlug(slug), null],
      );
    }
    await upsertQuestion(client, q, ctx);
    n += 1;
    if (n % 500 === 0) console.log(`seed payload repair: ${n}/${byId.size}…`);
  }
  console.log(`seed payload repair: upserted ${n} (payload listed ${questions.length})`);
}

async function main() {
  const url = process.env.DATABASE_URL?.trim() ?? "";
  if (!url) {
    console.log("seed: DATABASE_URL unset — skip");
    return;
  }

  const needsSsl = !/localhost|127\.0\.0\.1/i.test(url) && !/[?&]sslmode=disable/i.test(url);
  const allowInsecureSsl = process.env.PGSSL_REJECT_UNAUTHORIZED === "false";
  const client = new pg.Client({
    connectionString: process.env.DATABASE_URL_UNPOOLED?.trim() || url,
    ssl: needsSsl ? { rejectUnauthorized: !allowInsecureSsl } : undefined,
  });
  await client.connect();
  try {
    // Assets are extracted in build/start via extract-assets.mjs; keep seed resilient.
    extractAssetsOverlay();
    await uploadDiskAssetBlobs(client);

    const count = await client.query("select count(*)::int as c from questions");
    const existing = count.rows[0]?.c || 0;

    if (existsSync(BANK)) {
      console.log("seed: loading bank…");
      const bank = await readGzipJson(BANK);
      if (existing === 0) {
        await fullSeed(client, bank);
      } else {
        console.log(`seed: already has ${existing} questions — running repair upsert`);
        await repairSeed(client, bank);
      }
    } else {
      console.log("seed: bank archive absent — applying repair payload only (live DB mode)");
      if (existing === 0) {
        console.warn("seed: empty DB and no bank.json.gz — cannot full-seed");
      } else {
        await repairFromPayloadOnly(client);
      }
    }
  } finally {
    await client.end();
  }
}

await main().catch((err) => {
  // Never fail the production build solely because seed/repair timed out.
  console.error("seed: non-fatal error:", err?.message || err);
  process.exitCode = 0;
});
