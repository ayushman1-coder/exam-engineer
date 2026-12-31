"use client";

import katex from "katex";
import { useMemo } from "react";
import clsx from "clsx";

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function toMathrmFormula(token: string): string {
  const body = token.replace(/([A-Za-z\)])(\d+)/g, "$1_$2");
  return `$\\mathrm{${body}}$`;
}

/**
 * Convert plain chem formulas in prose to KaTeX (K2CO3 → $\mathrm{K_2CO_3}$).
 * Skips regions that are already math-delimited, and \\begin{…}…\\end{…} tables:
 * adding `$` inside a table splits it and the raw code is shown.
 */
function sanitizeChemFormulas(src: string): string {
  if (!src) return src;
  const parts = src.split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$|\\\([\s\S]+?\\\)|\\\[[\s\S]+?\\\]|\\begin\{[a-zA-Z*]+\}[\s\S]+?\\end\{[a-zA-Z*]+\})/g);
  return parts
    .map((part, i) => {
      if (i % 2 === 1) return part; // already math
      let t = part;
      // Collapse OCR-spaced formulas: "K 2 CO 3", "H 2 SO 4", "KC N"
      t = t.replace(/\bK\s*2\s*CO\s*3\b/gi, "K2CO3");
      t = t.replace(/\bK\s*2\s*Cr\s*2\s*O\s*7\b/gi, "K2Cr2O7");
      t = t.replace(/\bNa\s*2\s*CO\s*3\b/gi, "Na2CO3");
      t = t.replace(/\bCa\s*CO\s*3\b/gi, "CaCO3");
      t = t.replace(/\bH\s*2\s*SO\s*4\b/gi, "H2SO4");
      t = t.replace(/\bH\s*2\s*O\s*2\b/gi, "H2O2");
      t = t.replace(/\bH\s*2\s*O\b/gi, "H2O");
      t = t.replace(/\bH\s*3\s*O\b/gi, "H3O");
      t = t.replace(/\bKC\s*N\b/gi, "KCN");
      t = t.replace(/\bNH\s*3\b/gi, "NH3");
      t = t.replace(/\bCO\s*2\b/gi, "CO2");
      t = t.replace(/\bCH\s*3\b/g, "CH3");
      t = t.replace(/\bCH\s*2\b/g, "CH2");

      // Common closed-form tokens (order: longer first).
      t = t.replace(
        /\b(K2Cr2O7|KMnO4|K2CO3|Na2CO3|CaCO3|H2SO4|H2O2|H3PO4|HNO3|NH4Cl|CH3OH|C2H5OH|H2O|H3O|NH3|CO2|SO2|SO3|NO2|N2O|O2|N2|Cl2|Br2|I2|H2S|KCN|NaCN|NaOH|KOH|HCl|HBr|HF)\b/g,
        (m) => toMathrmFormula(m),
      );
      // Generic element+digit formulas: Fe2O3, CuSO4, C2H5, CH3, etc.
      t = t.replace(
        /\b([A-Z][a-z]?(?:\d+[A-Z][a-z]?)*\d+)\b/g,
        (m) => {
          if (/^\d+$/.test(m)) return m;
          // Avoid years / pure numbers already excluded; skip very long OCR glue.
          if (m.length > 12) return m;
          return toMathrmFormula(m);
        },
      );
      return t;
    })
    .join("");
}

/** Repair common OCR / export glitches across the full PYQ bank (all years). */
function repairLatex(src: string): string {
  let cleaned = src
    .replace(/\r\n/g, "\n")
    // OCR literal \n only — never eat \nu / \neq / \nabla …
    .replace(/\\n(?![a-zA-Z])/g, "\n")
    .replace(/\n+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Closing $ glued to following prose: 12$such → 12$ such
  cleaned = cleaned.replace(/([A-Za-z0-9\)\]])\$([A-Za-z])/g, "$1$ $2");
  // Opening $ glued after a word: that$A → that $A , word$\mathrm → word $\mathrm
  // Only when the next char starts math (letter, digit, or backslash) — never before
  // punctuation, so closing `$` in `$S$,` is left alone.
  cleaned = cleaned.replace(/([A-Za-z])\$(?=[A-Za-z0-9=\\])/g, "$1 $");
  cleaned = cleaned.replace(/([A-Za-z0-9])\$(?=\\)/g, "$1 $");

  // Drop one orphan $ if count is odd (common OCR truncation).
  if ((cleaned.match(/\$/g) || []).length % 2 === 1) {
    const idx = cleaned.lastIndexOf("$");
    if (idx >= 0) cleaned = cleaned.slice(0, idx) + cleaned.slice(idx + 1);
  }

  cleaned = cleaned
    // unit vectors: k ^ → \hat{k}
    .replace(/\b([ijk])\s*\^\s*(?=$|[^a-zA-Z{])/g, "\\hat{$1}")
    // fill blanks
    .replace(/_{3,}/g, "\\_\\_\\_\\_")
    // broken arrows / display style
    .replace(/\\long\s+right\s+arrow/gi, "\\longrightarrow")
    .replace(/\\long\s+left\s+arrow/gi, "\\longleftarrow")
    .replace(/\\displaystyle/g, "\\displaystyle")
    .replace(/\\display\s*style/g, "\\displaystyle")
    // nested \mathrm{$\mathrm{KOH}$} → \mathrm{KOH}
    .replace(/\\mathrm\{\s*\$\\mathrm\{([^}]+)\}\$\s*\}/g, "\\mathrm{$1}")
    .replace(/\\mathrm\{\s*\$([^$]+)\$\s*\}/g, "\\mathrm{$1}")
    // \sqrtg / 5\sqrt → proper sqrt
    .replace(/\\sqrtg\b/g, "\\sqrt{g}")
    .replace(/\\sqrt([a-zA-Z0-9])/g, "\\sqrt{$1}")
    .replace(/\\sqrt\s*$/g, "\\sqrt{\\ }");

  // Keep \\ row breaks inside tabular/array environments. Outside them,
  // OCR option lists often use \\ between chem species and become very tall.
  const protectedEnvs: string[] = [];
  cleaned = cleaned.replace(/\\begin\{([a-zA-Z*]+)\}[\s\S]*?\\end\{\1\}/g, (block) => {
    protectedEnvs.push(block);
    return `@@ENV${protectedEnvs.length - 1}@@`;
  });

  cleaned = cleaned
    .replace(/\\\\\s*\\mathrm/g, "\\,\\mathrm")
    .replace(/\\\\\s+/g, "\\, ")
    // stray line continuations
    .replace(/\\\s*$/g, "")
    // orphaned \( ... \) wrappers outside real environments
    .replace(/\\\(\s*/g, "")
    .replace(/\s*\\\)/g, "");

  cleaned = cleaned.replace(/@@ENV(\d+)@@/g, (_, idx) => protectedEnvs[Number(idx)] ?? "");

  if (!/\\begin\{array\}/.test(cleaned) && /\\end\{array\}/.test(cleaned)) {
    cleaned = cleaned.replace(/\\end\{array\}/g, "");
  }

  return cleaned.trim();
}

/** Row height for tables, so fractions in neighbouring rows do not touch. */
function rowStretch(src: string): string {
  if (!/\\begin\{array\}/.test(src)) return "1";
  if (/\\dfrac/.test(src)) return "2.2";
  if (/\\frac|\\xrightarrow|\\int|\\sum/.test(src)) return "1.7";
  return "1.25";
}

function renderLatex(src: string, displayMode: boolean) {
  const cleaned = repairLatex(src);
  if (!cleaned) return "";
  try {
    return katex.renderToString(cleaned, {
      throwOnError: true,
      displayMode,
      strict: "ignore",
      trust: false,
      macros: {
        "\\arraystretch": rowStretch(cleaned),
        "\\R": "\\mathbb{R}",
        "\\N": "\\mathbb{N}",
        "\\Z": "\\mathbb{Z}",
        "\\C": "\\mathbb{C}",
      },
    });
  } catch {
    // Prefer readable text over KaTeX red error boxes for irreparable fragments.
    return `<span class="math-fallback font-mono text-[0.95em]">${escapeHtml(cleaned)}</span>`;
  }
}

type Part = { type: "text" | "math"; value: string; display: boolean };

function endsWithWord(value: string) {
  // A colon alone or after a digit, as in "$a$:$b$" or "2:$x$", can be a ratio and stays tight.
  return /[A-Za-z0-9),.]$|[A-Za-z)\]°][:;!?]$/.test(value);
}

function startsWithWord(value: string) {
  return /^[A-Za-z0-9(]/.test(value);
}

/**
 * Pull \\begin{env}...\\end{env} out as display-math parts so surrounding
 * prose ("Choose the correct answer…") is not fed through KaTeX (which
 * collapses spaces and can make the whole page scroll sideways).
 */
function splitLatexEnvironments(src: string): Part[] {
  const re = /\\begin\{([a-zA-Z*]+)\}[\s\S]*?\\end\{\1\}/g;
  const parts: Part[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    if (m.index > last) {
      parts.push({ type: "text", value: src.slice(last, m.index), display: false });
    }
    parts.push({ type: "math", value: m[0], display: true });
    last = m.index + m[0].length;
  }
  if (last < src.length) {
    parts.push({ type: "text", value: src.slice(last), display: false });
  }
  if (!parts.length) parts.push({ type: "text", value: src, display: false });
  return parts;
}

function splitDollarLatex(src: string): Part[] {
  // Allow \\begin{…}\\end{…} inside $…$ (non-greedy still stops at the next $).
  // Do NOT exclude newlines — matrix/adj stems are often one logical $…$ block.
  const re =
    /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\$([\s\S]+?)\$|\\\(([\s\S]+?)\\\)/g;
  const parts: Part[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    if (m.index > last) {
      parts.push({ type: "text", value: src.slice(last, m.index), display: false });
    }
    if (m[1] != null) parts.push({ type: "math", value: m[1], display: true });
    else if (m[2] != null) parts.push({ type: "math", value: m[2], display: true });
    else if (m[3] != null) {
      const body = m[3];
      // Only matrix/array environments need display math. Long inline stems
      // (e.g. mixture A/B/C lines) must stay inline or they create huge gaps.
      const display = /\\begin\{/.test(body);
      parts.push({
        type: "math",
        value: body,
        display,
      });
    } else {
      parts.push({ type: "math", value: m[4]!, display: false });
    }
    last = m.index + m[0].length;
  }
  if (last < src.length) {
    parts.push({ type: "text", value: src.slice(last), display: false });
  }
  if (!parts.length) parts.push({ type: "text", value: src, display: false });
  return parts;
}

function splitMixedLatex(src: string): Part[] {
  // CRITICAL: split $…$ BEFORE extracting \\begin environments.
  // Doing environments first orphans `$A=` / `$` around bmatrix and makes
  // the next `$` swallow following prose (spaces collapse → "Thenthesum…").
  const hasDelim =
    src.includes("$") || src.includes("\\(") || src.includes("\\[");
  if (hasDelim) {
    const dollarParts = splitDollarLatex(src);
    const out: Part[] = [];
    for (const part of dollarParts) {
      if (part.type === "math") {
        out.push(part);
        continue;
      }
      if (/\\begin\{/.test(part.value)) {
        out.push(...splitLatexEnvironments(part.value));
      } else {
        out.push(part);
      }
    }
    return out.length ? out : [{ type: "text", value: src, display: false }];
  }
  return splitLatexEnvironments(src);
}

/** Normalize OCR / KaTeX linebreak junk before splitting prose vs math. */
function normalizeStemBreaks(src: string): string {
  let t = src.replace(/\r\n/g, "\n");
  // OCR literal \n only — never eat \nu / \neq / \nabla …
  t = t.replace(/\\n(?![a-zA-Z])/g, "\n");
  // Drop Match-list vertical spacing like \\[0.5 em] / \[0.5 em]
  t = t.replace(/\\\\\[\s*0\.\d+\s*em\s*\]/gi, "\n\n");
  t = t.replace(/\\\[\s*0\.\d+\s*em\s*\]/gi, "\n\n");
  t = t.replace(/\[\s*0\.\d+\s*em\s*\]/gi, "");
  return t;
}

/** Put Statement I / II, Assertion / Reason, List I / II on their own lines. */
function structureProse(text: string): string {
  let t = text.replace(/\r\n/g, "\n");
  t = t.replace(/\\n(?![a-zA-Z])/g, "\n");
  // OCR often uses LaTeX \\ as a row break between stem statements.
  t = t.replace(/\\\\\s*/g, "\n");

  // "Match List-I with List-II" is one sentence: hide its list names (U+0001)
  // from the header rules below, which start a new line at every "List-I".
  t = t.replace(
    /\s*\b(Match\s+(?:the\s+)?(?:(?:items?|entries)\s+(?:of|in|from)\s+)?)([LC])((?:ist|olumn)\b)/gi,
    "\n\n$1$2\u0001$3",
  );
  t = t.replace(/(\u0001[^\n]{0,80}?\bwith\s+(?:the\s+)?(?:[a-z]+\s+(?:of|in|from)\s+)?)([LC])((?:ist|olumn)\b)/gi, "$1$2\u0001$3");

  t = t.replace(/\s*(Statement\s*[-–:]?\s*I{1,3}\s*:)/gi, "\n\n$1");
  t = t.replace(/\s*(Assertion\s*\(?\s*A\s*\)?\s*:)/gi, "\n\n$1");
  t = t.replace(/\s*(Reason\s*\(?\s*R\s*\)?\s*:)/gi, "\n\n$1");
  t = t.replace(/\s*(List\s*[-–]?\s*I{1,3}\b[^\n]*)/gi, "\n\n$1");
  t = t.replace(/\s*(LIST[- ]*I{1,3}\b[^\n]*)/g, "\n\n$1");
  t = t.replace(/\s*(Column\s*[-–]?\s*I{1,3}\b[^\n]*)/gi, "\n\n$1");
  t = t.replace(/\s*(Match\s+(?:the\s+)?List\b[^\n]*)/gi, "\n\n$1");
  t = t.replace(/\s*(Match\s+LIST[- ]*I\b[^\n]*)/gi, "\n\n$1");
  t = t.replace(/List[- ]*Iwith\s*List[- ]*I[l1]/gi, "List-I with List-II");
  t = t.replace(/LIST[- ]*l\b/gi, "List-II");
  // "Choose the correct…" starts its own line, unless it ends a sentence, as in
  // "In the light of the above statements, choose the correct answer".
  t = t.replace(/\s*\b((?:Codes?|Choose the correct)\b[^\n]*)/gi, (_, line: string) => (/^[a-z]/.test(line) ? ` ${line}` : `\n\n${line}`));
  t = t.replace(/\s*(Case\s*[-–:]?\s*(?:I{1,3}|[0-9]+)\s*:)/gi, "\n\n$1");
  // List-II roman rows: I. / II. / III. / IV.
  t = t.replace(/(^|[\n.])\s*((?:I{1,3}|IV))\s*[\.:)]\s+/gm, "$1\n$2. ");
  // Lettered stem lists "(A) … (B) …" — require content after ") ", so
  // mid-sentence "(A), (B) and (C)" (comma, no space+word) stays inline.
  t = t.replace(/\s+\(([A-D])\)\s+(?=[A-Za-z$\\])/g, "\n($1) ");
  t = t.replace(/(?:^|\n)\s*(\([A-D]\))\s+(?=[A-Za-z$\\])/gm, "\n$1 ");
  // Lettered stem lists: "A. …" / "B. …" and "A. Foo" after List headers.
  t = t.replace(/\s+([A-E])\.\s+/g, "\n$1. ");
  // Statement lines without a dot: "A Foo" / "B Bar" after a newline/header.
  t = t.replace(/(?:^|\n)\s*([A-E])\s+(?=[A-Z$\\])/gm, "\n$1. ");
  // Common OCR: "List-Iwith List-Il" / "List-ll"
  t = t.replace(/List[- ]*Iwith\s*List[- ]*I[l1]/gi, "List-I with List-II");
  t = t.replace(/List[- ]*I[l1]\b/g, "List-II");
  // Do NOT .trim() — joinParts feeds fragments like "\n\nB. " after $…$, and
  // trimming those newlines collapses A/B/C stem lists onto one line.
  return t.replace(/\u0001/g, "").replace(/\n{3,}/g, "\n\n");
}

function proseToHtml(text: string): string {
  const structured = structureProse(text);
  return escapeHtml(structured)
    .replace(/\n\n/g, "<br/><br/>")
    .replace(/\n/g, "<br/>");
}

function joinParts(parts: Part[]): string {
  const rebuilt: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i]!;
    if (part.type === "text") {
      let html = proseToHtml(part.value);
      const prevPart = parts[i - 1];
      // A display block already starts and ends its own line.
      if (prevPart?.type === "math" && prevPart.display) html = html.replace(/^(?:\s|<br\/>)+/, "");
      if (parts[i + 1]?.type === "math" && parts[i + 1]!.display) html = html.replace(/(?:\s|<br\/>)+$/, "");
      // Insert a space when math is glued to the next word mid-line, but NEVER
      // strip leading <br/> — that collapses "A./B./C." stem lists after $…$.
      if (
        prevPart?.type === "math" &&
        startsWithWord(part.value.trimStart()) &&
        !/^\s*\n/.test(part.value)
      ) {
        html = " " + html.replace(/^(?:&nbsp;|\s)*/, "");
      }
      const nextPart = parts[i + 1];
      if (
        nextPart?.type === "math" &&
        endsWithWord(part.value.trimEnd()) &&
        !/\n\s*$/.test(part.value)
      ) {
        html = html.replace(/(?:&nbsp;|\s)*$/, "") + " ";
      }
      rebuilt.push(html);
    } else {
      const mathHtml = renderLatex(part.value, part.display);
      rebuilt.push(
        part.display
          ? `<span class="math-display my-2 block scroll-x">${mathHtml}</span>`
          : mathHtml,
      );
    }
  }
  return rebuilt.join("");
}

function looksLikeProse(src: string): boolean {
  if (/\n/.test(src)) return true;
  if (
    /\b(Statement|Assertion|Reason|Match List|Given below|Choose the|List-I|List I|Column)\b/i.test(
      src,
    )
  ) {
    return true;
  }
  const words = src.trim().split(/\s+/).filter(Boolean).length;
  const commands = (src.match(/\\[a-zA-Z]+/g) || []).length;
  if (words >= 10 && commands <= Math.max(2, words / 4)) return true;
  if (/^[A-E,\s&]+(?:only)?$/i.test(src.trim()) && src.includes("&")) return true;
  if (/_{3,}/.test(src) && words >= 4) return true;
  return false;
}

function looksLikeLatexBlock(src: string): boolean {
  return /\\begin\{|\\dfrac|\\frac|\\int|\\sum|\\lim|\\mathrm|\\mathbb|\\left|\\right/.test(
    src,
  );
}

/**
 * Renders PYQ latex for every year/paper/chapter via KaTeX.
 * Applies globally (not limited to recent years).
 */
export function MathText({
  latex,
  display = false,
  className,
}: {
  latex: string;
  display?: boolean;
  className?: string;
}) {
  const html = useMemo(() => {
    const raw = latex || "";
    if (!raw.trim()) return "";
    const src = sanitizeChemFormulas(normalizeStemBreaks(raw));

    const hasEnv = /\\begin\{[a-zA-Z*]+\}/.test(src);
    const hasDelim =
      src.includes("$") || src.includes("\\(") || src.includes("\\[");

    // Match-list / table stems: keep "Choose the correct…" as prose.
    if (hasEnv || hasDelim) {
      const parts = splitMixedLatex(src).map((p) =>
        p.type === "math" ? { ...p, display: display || p.display } : p,
      );
      // Trim only the full rendered result — never trim per-fragment newlines.
      return joinParts(parts)
        .replace(/^(?:<br\/>)+/, "")
        .replace(/(?:<br\/>)+$/, "");
    }

    if (looksLikeProse(src) && !looksLikeLatexBlock(src)) {
      return proseToHtml(src).replace(/^(?:<br\/>)+/, "");
    }

    if (looksLikeLatexBlock(src) || /\\[a-zA-Z]+/.test(src)) {
      return renderLatex(src, display || src.length > 80);
    }

    return proseToHtml(src);
  }, [latex, display]);

  return (
    <span
      className={clsx("math-text leading-relaxed [&_.math-display]:text-[1.05em]", className)}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
