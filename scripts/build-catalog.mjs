/**
 * Build a read-only catalog from seed/bank.json.gz plus the solution overlay.
 * Production can list years/chapters and run practice when Postgres is missing.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync, gzipSync } from "node:zlib";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BANK = path.join(ROOT, "seed", "bank.json.gz");
const OVERLAY = path.join(ROOT, "seed", "overlays", "changed_questions.json");
const INDEX_OUT = path.join(ROOT, "src", "lib", "catalog-index.json");
const PACK_ROOT = path.join(ROOT, "seed", "catalog");

const MONTHS = {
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
  return MONTHS[Number(String(examDate).slice(5, 7))] || null;
}

function titleFromSlug(slug) {
  return String(slug || "")
    .split("-")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function normalizeType(type) {
  const t = String(type || "").toLowerCase();
  if (t === "mcq_single" || t === "mcq" || t === "single") return "mcq_single";
  if (t === "mcq_multi" || t === "multi") return "mcq_multi";
  if (t === "numerical" || t === "integer" || t === "numeric") return "numerical";
  if (t === "assert_reason") return "assert_reason";
  return ["mcq_single", "mcq_multi", "numerical", "assert_reason", "other"].includes(t)
    ? t
    : "other";
}

function assetUrl(image) {
  if (!image) return null;
  const raw = typeof image === "string" ? image : image.path || image.url || "";
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw) || raw.startsWith("/")) return raw;
  return `/${String(raw).replace(/^\/+/, "")}`;
}

function normalizeQuestion(raw, ctx) {
  const stem = raw.stem || {};
  const answer = raw.answer || {};
  const solution = raw.solution || {};
  const assets = [];
  for (const [position, image] of (stem.images || []).entries()) {
    const url = assetUrl(image);
    if (!url) continue;
    assets.push({
      role: (image && image.role) || "stem_figure",
      url,
      alt: (image && image.alt) || null,
      position,
    });
  }
  const options = (raw.options || []).map((option) => ({
    label: option.label,
    latex: option.latex || null,
    image_url: assetUrl(option.image),
  }));
  const examDate = raw.exam_date ?? ctx.examDate ?? null;
  const paperId = ctx.paperId || null;
  return {
    id: raw.id,
    subject_id: String(raw.subject || ctx.subject || "").toLowerCase(),
    chapter_id: ctx.chapterId || null,
    chapter_name: ctx.chapterName || null,
    paper_id: paperId,
    q_no: raw.q_no ?? null,
    section: raw.section ?? null,
    type: normalizeType(raw.type),
    stem_latex: stem.latex || "",
    marks: raw.marks ?? 4,
    negative_marks: raw.negative_marks ?? (normalizeType(raw.type) === "numerical" ? 0 : 1),
    difficulty: raw.difficulty ?? null,
    correct_option: answer.correct_option ?? null,
    correct_value: answer.correct_value ?? null,
    value_tolerance: answer.tolerance ?? 0,
    solution_latex: solution.latex || null,
    solution_status: solution.status || "pending",
    year: raw.year ?? ctx.year ?? null,
    shift: raw.shift ?? ctx.shift ?? null,
    exam_date: examDate,
    session_label: raw.session_label || ctx.sessionLabel || sessionFromDate(examDate, paperId),
    options,
    assets,
  };
}

function breakdownFor(questions) {
  const bySubject = {};
  for (const subject of ["physics", "chemistry", "mathematics"]) {
    bySubject[subject] = { total: 0, mcq: 0, numerical: 0, other: 0 };
  }
  const types = new Set();
  for (const q of questions) {
    const subject = q.subject_id;
    const bucket =
      bySubject[subject] ||
      (bySubject[subject] = { total: 0, mcq: 0, numerical: 0, other: 0 });
    bucket.total += 1;
    types.add(q.type);
    if (q.type === "mcq_single" || q.type === "mcq_multi" || q.type === "assert_reason") {
      bucket.mcq += 1;
    } else if (q.type === "numerical") {
      bucket.numerical += 1;
    } else {
      bucket.other += 1;
    }
  }
  return { bySubject, types: [...types] };
}

function writePack(kind, id, payload) {
  const dir = path.join(PACK_ROOT, kind);
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${encodeURIComponent(id)}.json.gz`);
  writeFileSync(file, gzipSync(Buffer.from(JSON.stringify(payload))));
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

function writeQuestionsLite(questions) {
  const file = path.join(PACK_ROOT, "questions-lite.json.gz");
  writeFileSync(file, gzipSync(Buffer.from(JSON.stringify({ questions }))));
}

const bank = JSON.parse(gunzipSync(readFileSync(BANK)).toString("utf8"));
const overlay = new Map();
try {
  const parsed = JSON.parse(readFileSync(OVERLAY, "utf8"));
  for (const question of parsed.questions || []) {
    if (question?.id) overlay.set(question.id, question);
  }
} catch (err) {
  console.warn("catalog overlay skipped:", err.message);
}

function merged(question) {
  const patch = overlay.get(question.id);
  return patch ? { ...question, ...patch, id: question.id } : question;
}

rmSync(PACK_ROOT, { recursive: true, force: true });
mkdirSync(PACK_ROOT, { recursive: true });
mkdirSync(path.dirname(INDEX_OUT), { recursive: true });

const papers = [];
const liteQuestions = [];
for (const paper of bank.papers || []) {
  const examDate = paper.exam_date || null;
  const sessionLabel = paper.session_label || sessionFromDate(examDate, paper.id);
  const questions = (paper.questions || []).map((question) =>
    normalizeQuestion(merged(question), {
      paperId: paper.id,
      year: paper.year,
      shift: paper.shift ?? null,
      examDate,
      sessionLabel,
      subject: question.subject,
    }),
  );
  const { bySubject, types } = breakdownFor(questions);
  papers.push({
    id: paper.id,
    exam: paper.exam || "jee-main",
    year: paper.year,
    exam_date: examDate,
    shift: paper.shift ?? null,
    session_label: sessionLabel,
    question_count: questions.length,
    source_page_url: null,
    source_pdf_url: paper.source_pdf || null,
    bySubject,
    types,
  });
  writePack("papers", paper.id, { id: paper.id, questions });
  for (const question of questions) liteQuestions.push(liteQuestion(question));
}

const chapters = [];
for (const chapter of bank.chapters || []) {
  const slug = chapter.slug || String(chapter.id || "").split(":").slice(1).join(":");
  const subject = String(
    chapter.subject || String(chapter.id || "").split(":")[0] || "",
  ).toLowerCase();
  const id = chapter.id || `${subject}:${slug}`;
  const name = chapter.name || titleFromSlug(slug);
  const questions = (chapter.questions || []).map((question) =>
    normalizeQuestion(merged(question), {
      chapterId: id,
      chapterName: name,
      subject,
      year: question.year ?? null,
      shift: question.shift ?? null,
      examDate: question.exam_date ?? null,
      sessionLabel: question.session_label ?? null,
    }),
  );
  const yearCounts = {};
  for (const question of questions) {
    if (question.year == null) continue;
    const key = String(question.year);
    yearCounts[key] = (yearCounts[key] || 0) + 1;
  }
  chapters.push({
    id,
    subject_id: subject,
    slug,
    name,
    question_count: questions.length,
    years: Object.keys(yearCounts)
      .map(Number)
      .sort((a, b) => a - b),
    yearCounts,
  });
  writePack("chapters", id, { id, name, subject_id: subject, questions });
}

const index = {
  version: 1,
  papers,
  chapters,
};
writeFileSync(INDEX_OUT, JSON.stringify(index) + "\n");
writeFileSync(path.join(PACK_ROOT, "index.json"), JSON.stringify(index) + "\n");
writeQuestionsLite(liteQuestions);
console.log(
  `catalog: ${papers.length} papers, ${chapters.length} chapters, ${liteQuestions.length} lite questions, overlay ${overlay.size}`,
);
