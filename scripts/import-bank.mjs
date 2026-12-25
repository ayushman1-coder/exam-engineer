/**
 * Import AcadXL JEE PYQ JSON + asset metadata into Postgres / PGlite.
 * Idempotent: upserts by primary key. Does not invent answers or metadata.
 */
import { createHash } from "node:crypto";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DATA = process.env.PYQ_DATA_DIR?.trim() || path.join(ROOT, "data", "extracted");
const ASSET_ROOT = path.join(ROOT, "public");

const SUBJECTS = [
  ["physics", "Physics"],
  ["chemistry", "Chemistry"],
  ["mathematics", "Mathematics"],
];

function titleFromSlug(slug) {
  return String(slug || "")
    .split("-")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function sessionFromDate(examDate, paperId) {
  if (!examDate) {
    const id = String(paperId || "").toLowerCase();
    if (id.includes("jan")) return "January";
    if (id.includes("feb")) return "February";
    if (id.includes("mar")) return "March";
    if (id.includes("apr")) return "April";
    if (id.includes("may")) return "May";
    if (id.includes("jun") || id.includes("july") || id.includes("jul")) return "June/July";
    if (id.includes("aug")) return "August";
    if (id.includes("sep")) return "September";
    if (id.includes("oct")) return "October";
    if (id.includes("nov")) return "November";
    if (id.includes("dec")) return "December";
    return null;
  }
  const month = Number(String(examDate).slice(5, 7));
  const map = {
    1: "January",
    2: "February",
    3: "March",
    4: "April",
    5: "May",
    6: "June",
    7: "July",
    8: "August",
    9: "September",
    10: "October",
    11: "November",
    12: "December",
  };
  return map[month] || null;
}

function normalizeType(t) {
  const v = String(t || "other");
  if (["mcq_single", "mcq_multi", "numerical", "assert_reason", "other"].includes(v)) return v;
  return "other";
}

function assetIdFor(relPath) {
  return createHash("sha1").update(relPath).digest("hex").slice(0, 24);
}

async function walkJson(dir) {
  const out = [];
  async function walk(d) {
    let entries = [];
    try {
      entries = await readdir(d, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const full = path.join(d, e.name);
      if (e.isDirectory()) await walk(full);
      else if (e.name.endsWith(".json")) out.push(full);
    }
  }
  await walk(dir);
  return out.sort();
}

function createDb() {
  const url = process.env.DATABASE_URL?.trim() ?? "";
  if (url) {
    const pool = new pg.Pool({ connectionString: url, max: 4 });
    return {
      kind: "pg",
      async query(text, params = []) {
        return (await pool.query(text, params)).rows;
      },
      async exec(text) {
        await pool.query(text);
      },
      async end() {
        await pool.end();
      },
    };
  }
  const dataDir = path.join(ROOT, ".data", "pglite");
  const pglitePromise = (async () => {
    const { mkdir } = await import("node:fs/promises");
    await mkdir(dataDir, { recursive: true });
    const db = new PGlite(dataDir);
    const files = (await readdir(path.join(ROOT, "migrations")))
      .filter((f) => f.endsWith(".sql"))
      .sort();
    await db.exec(`
      create table if not exists schema_migrations (
        name text primary key,
        applied_at timestamptz not null default now()
      );
    `);
    const done = new Set(
      (await db.query("select name from schema_migrations")).rows.map((r) => r.name),
    );
    for (const file of files.filter((f) => !done.has(f))) {
      await db.exec(await readFile(path.join(ROOT, "migrations", file), "utf8"));
      await db.query("insert into schema_migrations (name) values ($1)", [file]);
    }
    return db;
  })();
  return {
    kind: "pglite",
    async query(text, params = []) {
      const db = await pglitePromise;
      return (await db.query(text, params)).rows;
    },
    async exec(text) {
      const db = await pglitePromise;
      await db.exec(text);
    },
    async end() {},
  };
}

async function ensureAsset(db, relPath, kind, alt) {
  if (!relPath) return null;
  const normalized = String(relPath).replace(/^\/+/, "");
  const publicPath = normalized.startsWith("assets/")
    ? normalized
    : `assets/${normalized.replace(/^assets\//, "")}`;
  const id = assetIdFor(publicPath);
  let bytes = null;
  try {
    bytes = (await stat(path.join(ASSET_ROOT, publicPath))).size;
  } catch {
    // keep null; import report will flag missing files
  }
  await db.query(
    `insert into assets (id, path, url, kind, bytes, alt)
     values ($1,$2,$3,$4,$5,$6)
     on conflict (id) do update set path=excluded.path, url=excluded.url, kind=excluded.kind, bytes=excluded.bytes, alt=excluded.alt`,
    [id, publicPath, `/${publicPath}`, kind, bytes, alt || null],
  );
  return { id, path: publicPath, missing: bytes == null };
}

async function upsertQuestion(db, q, ctx, report) {
  const subject = String(q.subject || ctx.subject || "").toLowerCase();
  if (!["physics", "chemistry", "mathematics"].includes(subject)) {
    report.failed.push({ id: q.id, reason: "invalid_subject" });
    return;
  }
  const type = normalizeType(q.type);
  const stem = q.stem || {};
  const answer = q.answer || {};
  const solution = q.solution || {};
  const stemLatex = stem.latex || "";
  if (!stemLatex.trim()) {
    report.warnings.push({ id: q.id, reason: "empty_stem" });
  }
  const chapterId = ctx.chapterId || null;
  const paperId = ctx.paperId || null;
  const year = q.year ?? ctx.year ?? null;
  const shift = q.shift ?? ctx.shift ?? null;
  const examDate = q.exam_date ?? ctx.examDate ?? null;
  const sessionLabel = q.session_label || ctx.sessionLabel || sessionFromDate(examDate, paperId);
  const searchText = [
    stemLatex,
    ...(q.options || []).map((o) => o.latex || ""),
    subject,
    ctx.chapterName || "",
    String(year || ""),
  ]
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();

  await db.query(
    `insert into questions (
      id, subject_id, chapter_id, paper_id, q_no, section, type, stem_latex,
      marks, negative_marks, difficulty, correct_option, correct_value, value_tolerance,
      solution_latex, solution_status, source_kind, source_pdf, source_pages,
      year, shift, exam_date, session_label, search_text, updated_at
    ) values (
      $1,$2,$3,$4,$5,$6,$7,$8,
      $9,$10,$11,$12,$13,$14,
      $15,$16,$17,$18,$19,
      $20,$21,$22,$23,$24, now()
    )
    on conflict (id) do update set
      subject_id=excluded.subject_id,
      chapter_id=coalesce(excluded.chapter_id, questions.chapter_id),
      paper_id=coalesce(excluded.paper_id, questions.paper_id),
      q_no=excluded.q_no,
      section=excluded.section,
      type=excluded.type,
      stem_latex=excluded.stem_latex,
      marks=excluded.marks,
      negative_marks=excluded.negative_marks,
      correct_option=excluded.correct_option,
      correct_value=excluded.correct_value,
      value_tolerance=excluded.value_tolerance,
      solution_latex=excluded.solution_latex,
      solution_status=excluded.solution_status,
      source_kind=excluded.source_kind,
      source_pdf=excluded.source_pdf,
      source_pages=excluded.source_pages,
      year=excluded.year,
      shift=excluded.shift,
      exam_date=excluded.exam_date,
      session_label=excluded.session_label,
      search_text=excluded.search_text,
      updated_at=now()`,
    [
      q.id,
      subject,
      chapterId,
      paperId,
      q.q_no ?? null,
      q.section ?? null,
      type,
      stemLatex,
      q.marks ?? null,
      q.negative_marks ?? null,
      q.difficulty ?? null,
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

  if (chapterId) {
    await db.query(
      `insert into question_chapters (question_id, chapter_id, is_primary)
       values ($1,$2,true)
       on conflict (question_id, chapter_id) do update set is_primary=excluded.is_primary`,
      [q.id, chapterId],
    );
  }

  await db.query(`delete from question_options where question_id=$1`, [q.id]);
  await db.query(`delete from question_assets where question_id=$1`, [q.id]);

  let optOrder = 0;
  for (const opt of q.options || []) {
    let assetId = null;
    if (opt.image) {
      const imgPath = typeof opt.image === "string" ? opt.image : opt.image.path;
      const a = await ensureAsset(db, imgPath, "option_figure", `Option ${opt.label}`);
      if (a) {
        assetId = a.id;
        if (a.missing) report.missing_assets.push({ question_id: q.id, path: a.path });
      }
    }
    await db.query(
      `insert into question_options (question_id, label, latex, asset_id, sort_order)
       values ($1,$2,$3,$4,$5)`,
      [q.id, opt.label, opt.latex || null, assetId, optOrder++],
    );
  }

  let pos = 0;
  for (const img of stem.images || []) {
    const imgPath = typeof img === "string" ? img : img.path;
    const role = (typeof img === "object" && img.role) || "stem_figure";
    const a = await ensureAsset(db, imgPath, role, img.alt || `Figure for ${q.id}`);
    if (a) {
      if (a.missing) report.missing_assets.push({ question_id: q.id, path: a.path });
      await db.query(
        `insert into question_assets (question_id, asset_id, role, position)
         values ($1,$2,$3,$4)
         on conflict do nothing`,
        [q.id, a.id, role, pos++],
      );
    }
  }

  for (const img of solution.images || []) {
    const imgPath = typeof img === "string" ? img : img.path;
    const a = await ensureAsset(db, imgPath, "solution_figure", `Solution figure for ${q.id}`);
    if (a) {
      if (a.missing) report.missing_assets.push({ question_id: q.id, path: a.path });
      await db.query(
        `insert into question_assets (question_id, asset_id, role, position)
         values ($1,$2,$3,$4)
         on conflict do nothing`,
        [q.id, a.id, "solution_figure", pos++],
      );
    }
  }

  report.questions += 1;
}

async function importChapters(db, report) {
  const files = await walkJson(path.join(DATA, "chapters"));
  for (const file of files) {
    const raw = JSON.parse(await readFile(file, "utf8"));
    const subject = String(raw.subject || "").toLowerCase();
    const slug = raw.slug || path.basename(file, ".json");
    const chapterId = raw.id || `${subject}:${slug}`;
    const name = titleFromSlug(slug);
    await db.query(
      `insert into chapters (id, subject_id, slug, name, source_pdf_url)
       values ($1,$2,$3,$4,$5)
       on conflict (id) do update set name=excluded.name, source_pdf_url=excluded.source_pdf_url`,
      [chapterId, subject, slug, name, raw.source_pdf || null],
    );
    report.chapters += 1;
    for (const q of raw.questions || []) {
      await upsertQuestion(
        db,
        q,
        {
          subject,
          chapterId,
          chapterName: name,
          sourceKind: "chapter_pdf",
          sourcePdf: raw.source_pdf || null,
        },
        report,
      );
    }
  }
}

async function importPapers(db, report) {
  const files = await walkJson(path.join(DATA, "full_papers"));
  for (const file of files) {
    const raw = JSON.parse(await readFile(file, "utf8"));
    const paperId = raw.id || path.basename(file, ".json");
    const year = raw.year;
    const shift = raw.shift ?? null;
    const examDate = raw.exam_date || null;
    const sessionLabel = sessionFromDate(examDate, paperId);
    const qs = raw.questions || [];
    await db.query(
      `insert into exam_papers (id, exam, year, exam_date, shift, session_label, question_count, source_pdf_url)
       values ($1,'jee-main',$2,$3,$4,$5,$6,$7)
       on conflict (id) do update set
         year=excluded.year, exam_date=excluded.exam_date, shift=excluded.shift,
         session_label=excluded.session_label, question_count=excluded.question_count,
         source_pdf_url=excluded.source_pdf_url`,
      [paperId, year, examDate, shift, sessionLabel, qs.length, raw.source_pdf || null],
    );

    // Default marking scheme per type present in paper
    const types = new Set(qs.map((q) => normalizeType(q.type)));
    for (const t of types) {
      const sample = qs.find((q) => normalizeType(q.type) === t) || {};
      await db.query(
        `insert into marking_schemes (id, paper_id, question_type, marks, negative_marks)
         values ($1,$2,$3,$4,$5)
         on conflict (paper_id, question_type) do update set
           marks=excluded.marks, negative_marks=excluded.negative_marks`,
        [
          `${paperId}:${t}`,
          paperId,
          t,
          sample.marks ?? (t === "numerical" ? 4 : 4),
          sample.negative_marks ?? (t === "numerical" ? 0 : 1),
        ],
      );
    }

    report.papers += 1;
    for (const q of qs) {
      await upsertQuestion(
        db,
        q,
        {
          subject: q.subject,
          paperId,
          year,
          shift,
          examDate,
          sessionLabel,
          sourceKind: "full_paper_pdf",
          sourcePdf: raw.source_pdf || null,
        },
        report,
      );
    }
  }
}

async function main() {
  const db = createDb();
  const report = {
    started_at: new Date().toISOString(),
    chapters: 0,
    papers: 0,
    questions: 0,
    failed: [],
    warnings: [],
    missing_assets: [],
  };
  const runId = `import-${Date.now()}`;
  try {
    for (const [id, name] of SUBJECTS) {
      await db.query(
        `insert into subjects (id, name) values ($1,$2) on conflict (id) do update set name=excluded.name`,
        [id, name],
      );
    }
    await db.query(
      `insert into import_runs (id, status, report_json) values ($1,'running','{}'::jsonb)`,
      [runId],
    );

    console.log("import: chapters...");
    await importChapters(db, report);
    console.log("import: full papers...");
    await importPapers(db, report);

    report.finished_at = new Date().toISOString();
    report.status = "ok";
    report.missing_asset_count = report.missing_assets.length;
    report.failed_count = report.failed.length;
    report.warning_count = report.warnings.length;

    // Cap large arrays in DB report
    const dbReport = {
      ...report,
      missing_assets: report.missing_assets.slice(0, 200),
      failed: report.failed.slice(0, 200),
      warnings: report.warnings.slice(0, 200),
    };
    await db.query(
      `update import_runs set status='ok', finished_at=now(), report_json=$2::jsonb where id=$1`,
      [runId, JSON.stringify(dbReport)],
    );

    const counts = await db.query(`
      select
        (select count(*)::int from exam_papers) as papers,
        (select count(*)::int from chapters) as chapters,
        (select count(*)::int from questions) as questions,
        (select count(*)::int from question_options) as options,
        (select count(*)::int from assets) as assets
    `);
    report.db_counts = counts[0];
    console.log(JSON.stringify({ ok: true, ...report, missing_assets: report.missing_asset_count }, null, 2));
    await readFile(path.join(ROOT, "data", "import-report.json"), "utf8").catch(() => null);
    const { writeFile, mkdir } = await import("node:fs/promises");
    await mkdir(path.join(ROOT, "data"), { recursive: true });
    await writeFile(
      path.join(ROOT, "data", "import-report.json"),
      JSON.stringify(report, null, 2),
    );
  } catch (err) {
    console.error(err);
    try {
      await db.query(
        `update import_runs set status='failed', finished_at=now(), report_json=$2::jsonb where id=$1`,
        [runId, JSON.stringify({ error: String(err), ...report })],
      );
    } catch {}
    process.exitCode = 1;
  } finally {
    await db.end();
  }
}

await main();
