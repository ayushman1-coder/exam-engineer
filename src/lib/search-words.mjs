/**
 * The words of a question, as the search index stores them and as a visitor types them.
 * Used by scripts/build-search-index.mjs and by src/lib/search.ts, so both sides agree.
 */

/** Words that say nothing about a question. */
const COMMON = new Set(
  (
    "a an and any are as at be been being but by can could did do does each for from given had has have having he her his how if in into is it its " +
    "let may more most no nor not of on one only or other our out over same she should so some such than that the their them then there these they " +
    "this those through to two under up was we were what when where which while who whom whose will with would you your " +
    "following find found value values option options correct incorrect answer choose statement statements select question questions respectively " +
    "है हैं था थी थे का की के को में से पर और या एक यह वह इस उस ने हो तो भी जो कि लिए गया गई गए निम्नलिखित कौन सा सी किस"
  ).split(" "),
);

/** Names that LaTeX writes as a command and that people do search for. */
const NAMED = /\\(alpha|beta|gamma|delta|epsilon|theta|lambda|mu|nu|pi|rho|sigma|tau|phi|psi|omega|sin|cos|tan|cot|sec|cosec|csc|log|ln|lim|det)(?![a-zA-Z])/g;
const FORMULA = /^(?:[A-Z][a-z]?|\d|[()[\]+-])+$/;

/** "$K_2 Hg I_4$" is typed as K2HgI4. */
function formulas(math) {
  const plain = math
    .replace(/\\(?:mathrm|text|rm|mathbf|operatorname)\s*/g, "")
    .replace(/[\\${}_^,;!~]|\s/g, "");
  return plain.length <= 24 && /[A-Z].*[A-Z\d]/.test(plain) && FORMULA.test(plain) ? plain : "";
}

function plainText(text) {
  const extra = [];
  const out = text
    .replace(/\[\[IMG\d+\]\]|<\/?u>/g, " ")
    .replace(/\\(?:begin|end)\{[^}]*\}(?:\{[^}]*\})?/g, " ")
    .replace(/\$\$?([^$]+)\$\$?/g, (all, math) => {
      const f = formulas(math);
      if (f) extra.push(f);
      return ` ${math} `;
    })
    .replace(NAMED, " $1 ")
    .replace(/\\(?:mathrm|text|textbf|textit|mathbf|rm|operatorname)\s*(?=\{)/g, "")
    .replace(/\\[a-zA-Z]+/g, " ")
    .replace(/[_^{}$\\*]/g, "");
  return `${out} ${extra.join(" ")}`;
}

/** One spelling for a word: plain letters, no plural s, and -ise for -ize. */
function oneSpelling(word) {
  let w = word.replace(/iz(?=e|ed|es|ing|ation|ations)/, "is");
  if (w.length > 4 && /[a-z]s$/.test(w) && !/(?:ss|us|is)$/.test(w)) w = w.slice(0, -1);
  return w;
}

/** @param {string} text @returns {string[]} */
export function searchWords(text) {
  const words = plainText(text)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/['’`]/g, "")
    .match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu);
  const out = new Set();
  for (const word of words || []) {
    if (word.length < 2 || word.length > 40 || COMMON.has(word)) continue;
    // Short numbers are in every second question. Years and the like are worth finding.
    if (/^\d+$/.test(word) && word.length < 3) continue;
    out.add(oneSpelling(word));
  }
  return [...out];
}

export const WORD_FILES = 256;
/** The file that holds a word. Words with the same first two letters share a file, so a beginning can be looked up. */
export function wordFile(word) {
  let h = 0;
  for (const ch of word.slice(0, 2)) h = (h * 131 + ch.codePointAt(0)) >>> 0;
  return h % WORD_FILES;
}
/** Shorter words must match whole: "ion" is not the beginning of every "ionisation". */
export const MIN_BEGINNING = 4;

/** Questions in one file of the index. */
export const DOCS_PER_FILE = 200;
/** The order of the exams in the index, and in the results of one year. */
export const SEARCH_EXAMS = ["main", "advanced", "neet", "bitsat", "nda", "ssc"];
