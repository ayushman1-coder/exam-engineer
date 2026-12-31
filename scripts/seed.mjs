/**
 * Load the JEE Main bank into PostgreSQL. Optional: the site runs without a database.
 *
 * - Nothing happens unless DATABASE_URL is set.
 * - Every question is inserted, or updated if it is already there, so the script
 *   can run again after the bank changes.
 * - SEED_TIME_BUDGET_MS stops an update of a filled database after that time.
 * - SEED_UPLOAD_BLOBS=1 also stores the figures in the database.
 */
import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import pg from "pg";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BANK = path.join(ROOT, "seed", "bank.json.gz");
const PUBLIC = path.join(ROOT, "public");
const MAX_BLOB_BYTES = 2_500_000;
const SUBJECTS = { physics: "Physics", chemistry: "Chemistry", mathematics: "Mathematics" };
const TYPES = ["mcq_single", "mcq_multi", "numerical", "assert_reason"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function titleFromSlug(slug) {
  return slug
    .split("-")
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ");
}

const sessionFromDate = (date) => (date ? MONTHS[Number(date.slice(5, 7)) - 1] ?? null : null);

async function saveAsset(client, image, kind, alt) {
  const file = String(typeof image === "string" ? image : image?.path || "").replace(/^\/+/, "");
  if (!file) return null;
  const id = createHash("sha1").update(file).digest("hex").slice(0, 24);
  let bytes = null;
  let content = null;
  try {
    bytes = statSync(path.join(PUBLIC, file)).size;
    if (process.env.SEED_UPLOAD_BLOBS === "1" && bytes <= MAX_BLOB_BYTES) {
      content = readFileSync(path.join(PUBLIC, file));
    }
  } catch {
    console.warn(`seed: figure not found: ${file}`);
  }
  await client.query(
    `insert into assets (id, path, url, kind, bytes, alt, content)
     values ($1,$2,$3,$4,$5,$6,$7)
     on conflict (id) do update set
       kind=excluded.kind,
       bytes=coalesce(excluded.bytes, assets.bytes),
       alt=coalesce(excluded.alt, assets.alt),
       content=coalesce(excluded.content, assets.content)`,
    [id, file, `/${file}`, kind, bytes, alt, content],
  );
  return id;
}

async function saveQuestion(client, question, group) {
  const { stem, answer, solution } = question;
  const year = question.year ?? group.year ?? null;
  const examDate = question.exam_date ?? group.examDate ?? null;
  await client.query(
    `insert into questions (
       id, subject_id, chapter_id, paper_id, q_no, section, type, stem_latex,
       marks, negative_marks, correct_option, correct_value, value_tolerance,
       solution_latex, solution_status, source_kind, year, shift, exam_date,
       session_label, search_text
     ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21)
     on conflict (id) do update set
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
       year=excluded.year,
       shift=excluded.shift,
       exam_date=excluded.exam_date,
       session_label=excluded.session_label,
       search_text=excluded.search_text,
       updated_at=now()`,
    [
      question.id,
      question.subject,
      group.chapterId ?? null,
      group.paperId ?? null,
      question.q_no ?? null,
      question.section ?? null,
      TYPES.includes(question.type) ? question.type : "other",
      stem.latex || "",
      question.marks ?? null,
      question.negative_marks ?? null,
      answer.correct_option ?? null,
      answer.correct_value ?? null,
      answer.tolerance ?? 0,
      solution?.latex ?? null,
      solution?.status || "pending",
      group.paperId ? "full_paper_pdf" : "chapter_pdf",
      year,
      question.shift ?? group.shift ?? null,
      examDate,
      question.session_label || sessionFromDate(examDate),
      `${stem.latex || ""} ${question.subject} ${year ?? ""}`.replace(/\s+/g, " ").trim(),
    ],
  );
  if (group.chapterId) {
    await client.query(
      `insert into question_chapters (question_id, chapter_id) values ($1,$2) on conflict do nothing`,
      [question.id, group.chapterId],
    );
  }

  await client.query(`delete from question_options where question_id=$1`, [question.id]);
  for (const [position, option] of (question.options || []).entries()) {
    const asset = await saveAsset(client, option.image, "option_figure", `Option ${option.label}`);
    await client.query(
      `insert into question_options (question_id, label, latex, asset_id, sort_order) values ($1,$2,$3,$4,$5)`,
      [question.id, option.label, option.latex || null, asset, position],
    );
  }

  await client.query(`delete from question_assets where question_id=$1`, [question.id]);
  const figures = [
    ...(stem.images || []).map((image) => [image, image?.role || "stem_figure", image?.alt || "Figure"]),
    ...(solution?.images || []).map((image) => [image, "solution_figure", image?.alt || "Solution figure"]),
  ];
  for (const [position, [image, role, alt]] of figures.entries()) {
    const asset = await saveAsset(client, image, role, alt);
    if (!asset) continue;
    await client.query(
      `insert into question_assets (question_id, asset_id, role, position) values ($1,$2,$3,$4) on conflict do nothing`,
      [question.id, asset, role, position],
    );
  }
}

async function saveBank(client, bank, budgetMs) {
  const started = Date.now();
  for (const [id, name] of Object.entries(SUBJECTS)) {
    await client.query(`insert into subjects (id, name) values ($1,$2) on conflict do nothing`, [id, name]);
  }
  let count = 0;
  const saveGroup = async (questions, group) => {
    for (const question of questions) {
      if (budgetMs > 0 && Date.now() - started > budgetMs) return false;
      await saveQuestion(client, question, group);
      count += 1;
      if (count % 2000 === 0) console.log(`seed: ${count} questions`);
    }
    return true;
  };

  let complete = true;
  for (const chapter of bank.chapters) {
    await client.query(
      `insert into chapters (id, subject_id, slug, name) values ($1,$2,$3,$4)
       on conflict (id) do update set name=excluded.name`,
      [chapter.id, chapter.subject, chapter.slug, titleFromSlug(chapter.slug)],
    );
    complete = complete && (await saveGroup(chapter.questions, { chapterId: chapter.id }));
  }
  for (const paper of bank.papers) {
    await client.query(
      `insert into exam_papers (id, exam, year, exam_date, shift, session_label, question_count)
       values ($1,$2,$3,$4,$5,$6,$7)
       on conflict (id) do update set question_count=excluded.question_count`,
      [paper.id, paper.exam, paper.year, paper.exam_date, paper.shift, sessionFromDate(paper.exam_date), paper.questions.length],
    );
    const group = { paperId: paper.id, year: paper.year, shift: paper.shift, examDate: paper.exam_date };
    complete = complete && (await saveGroup(paper.questions, group));
  }
  console.log(`seed: ${count} questions saved${complete ? "" : ", stopped by SEED_TIME_BUDGET_MS"}`);
}

async function main() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    console.log("seed: DATABASE_URL is not set, nothing to do");
    return;
  }
  const local = /localhost|127\.0\.0\.1|[?&]sslmode=disable/i.test(url);
  const client = new pg.Client({
    connectionString: process.env.DATABASE_URL_UNPOOLED?.trim() || url,
    ssl: local ? undefined : { rejectUnauthorized: true },
  });
  await client.connect();
  try {
    const { rows } = await client.query("select exists (select 1 from questions) as filled");
    const bank = JSON.parse(gunzipSync(readFileSync(BANK)).toString("utf8"));
    await saveBank(client, bank, rows[0].filled ? Number(process.env.SEED_TIME_BUDGET_MS || 0) : 0);
  } finally {
    await client.end();
  }
}

await main().catch((err) => {
  // The site works without the database, so a failed import must not stop a deploy.
  console.error("seed: failed:", err?.message || err);
});
