#!/usr/bin/env python3
"""
Convert flat Match List stems into neat List-I/II arrays (2026 style) and
re-run user-friendly A–D / OCR cleanup across every paper + chapter question.
"""

from __future__ import annotations

import gzip
import json
import re
from copy import deepcopy
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BANK_PATH = ROOT / "seed" / "bank.json.gz"
OVERLAY_PATH = ROOT / "seed" / "repairs" / "all_subjects_changed_questions.json"
REPAIR_IDS = ROOT / "seed" / "repair-ids.json"
ALL_IDS = ROOT / "seed" / "all-subjects-repair-ids.json"
REPORT = ROOT / "seed" / "reports" / "fix_all_match_and_stems.json"

_N_COMMANDS = (
    "nu",
    "neq",
    "nabla",
    "notin",
    "ni",
    "nmid",
    "nparallel",
    "ncong",
    "nsim",
    "nless",
    "ngtr",
    "nleq",
    "ngeq",
    "nexists",
    "natural",
)

LETTER_LABELS = ("A", "B", "C", "D", "E")
ROMAN_LABELS = ("I", "II", "III", "IV", "V")


def upsert_ids(path: Path, ids: list[str]) -> None:
    existing = json.loads(path.read_text()) if path.exists() else []
    seen = set(existing)
    for i in ids:
        if i not in seen:
            existing.append(i)
            seen.add(i)
    path.write_text(json.dumps(existing, indent=2) + "\n")


def repair_corrupted_n_commands(t: str) -> str:
    for cmd in _N_COMMANDS:
        rest = cmd[1:]
        t = re.sub(rf"\n{re.escape(rest)}(?![a-zA-Z])", "\\\\" + cmd, t)
    return t


def _cell(text: str) -> str:
    t = (text or "").replace("\n", " ").strip()
    t = re.sub(r"\s+", " ", t)
    if not t:
        return ""
    # Already math-heavy
    if "\\" in t or "_" in t or "^" in t or re.search(r"[=<>≤≥→←]", t):
        # unwrap a single outer $…$
        m = re.fullmatch(r"\$(.+)\$", t, flags=re.S)
        if m:
            return m.group(1).strip()
        return t.replace("$", "")
    # plain words → \text{…}
    esc = t.replace("{", "\\{").replace("}", "\\}")
    return f"\\text{{{esc}}}"


def build_match_array(
    rows: list[tuple[str, str, str, str]],
    list_i_title: str = "",
    list_ii_title: str = "",
) -> str:
    """rows: (letter, left, roman, right)"""
    body_rows = []
    for letter, left, roman, right in rows:
        body_rows.append(
            f"\\mathrm{{{letter}.}}\\ {_cell(left)} & \\mathrm{{{roman}.}}\\ {_cell(right)}"
        )
    body = "\\\\".join(body_rows)
    ti = f" ({list_i_title})" if list_i_title else ""
    tii = f" ({list_ii_title})" if list_ii_title else ""
    return (
        "Match List-I with List-II.\n\n"
        f"\\begin{{array}}{{ll}}\\textbf{{List-I{ti}}} & \\textbf{{List-II{tii}}}\\\\"
        f"{body}"
        "\\end{array}\n\n"
        "Choose the correct answer from the options given below:"
    )


def extract_titles(s: str) -> tuple[str, str]:
    ti = tii = ""
    m = re.search(r"List[- ]*I\s*\(([^)]{2,60})\)", s, re.I)
    if m:
        ti = re.sub(r"\s+", " ", m.group(1)).strip(" :.-")
    m = re.search(r"List[- ]*I[I1l]\s*\(([^)]{2,60})\)", s, re.I)
    if m:
        tii = re.sub(r"\s+", " ", m.group(1)).strip(" :.-")
    if ti.lower().startswith("list"):
        ti = ""
    if tii.lower().startswith("list"):
        tii = ""
    if len(ti) > 48:
        ti = ""
    if len(tii) > 48:
        tii = ""
    return ti, tii


_LABEL_TOKEN = re.compile(
    r"(?:(?<=^)|(?<=\s)|(?<=[:;.\}$]))"
    r"(?:"
    r"\(([A-Ea-e])\)|"  # (A) (a)
    r"\b([A-Ea-e])\.(?=\s|\$|\\)|"  # A.  (space, math, or command)
    r"\(([ivxIVX]{1,4})\)|"  # (i) (IV)
    r"\b([IVX]{1,3})\.(?=\s|\$|\\)|"  # I. II. before space/math
    r"\(([1-5])\)|"  # (1)
    r"\(([P-Tp-t])\)"  # (P)
    r")\s*",
)


def _norm_label(raw: str) -> tuple[str, str] | None:
    """Return (side, canonical) where side is 'L' or 'R'."""
    u = raw.upper()
    if u in LETTER_LABELS:
        return ("L", u)
    if u in ROMAN_LABELS:
        return ("R", u)
    low = raw.lower()
    roman_map = {"i": "I", "ii": "II", "iii": "III", "iv": "IV", "v": "V"}
    if low in roman_map:
        return ("R", roman_map[low])
    num_map = {"1": "I", "2": "II", "3": "III", "4": "IV", "5": "V"}
    if raw in num_map:
        return ("R", num_map[raw])
    pq_map = {"P": "I", "Q": "II", "R": "III", "S": "IV", "T": "V"}
    if u in pq_map:
        return ("R", pq_map[u])
    return None


def _parse_interleaved_items(body: str) -> tuple[dict[str, str], dict[str, str]]:
    """Parse A/B/C/D and I/II/III/IV items from a flat (possibly interleaved) body."""
    # Only strip the trailing options prompt — not mid-intro "select the correct option…"
    body = re.sub(
        r"\bChoose the (?:most appropriate |correct )?answer from the options given below:?[\s\S]*$",
        "",
        body,
        flags=re.I,
    )
    matches = list(_LABEL_TOKEN.finditer(body))
    left: dict[str, str] = {}
    right: dict[str, str] = {}
    for i, m in enumerate(matches):
        raw = next(g for g in m.groups() if g)
        norm = _norm_label(raw)
        if not norm:
            continue
        side, lab = norm
        start = m.end()
        end = matches[i + 1].start() if i + 1 < len(matches) else len(body)
        text = body[start:end].strip(" \t\n;|:.")
        text = re.sub(r"\s+", " ", text)
        # drop trailing list headers accidentally captured
        text = re.sub(r"\bList[- ]*I[I1l]?\b.*$", "", text, flags=re.I).strip(" .;:")
        # drop trailing "Choose…" fragments that vary in wording
        text = re.sub(
            r"\b(?:Choose|select)\b[\s\S]*$",
            "",
            text,
            flags=re.I,
        ).strip(" .;:")
        if not text or len(text) > 240:
            continue
        if side == "L":
            left.setdefault(lab, text)
        else:
            right.setdefault(lab, text)
    return left, right


def try_convert_flat_match(latex: str) -> str | None:
    """Return new stem latex if we can build a neat array; else None."""
    if not latex:
        return None
    if "\\begin{array}" in latex or "\\begin{tabular}" in latex:
        return None
    if not re.search(r"Match\s+List|List[- ]*I\b.*List[- ]*I|correct match between", latex, re.I):
        return None

    s = latex.replace("\r\n", "\n")
    s = re.sub(r"List[- ]*Iwith\s*List[- ]*I[l1]", "List-I with List-II", s, flags=re.I)
    s = re.sub(r"\s*\|\s*", " ", s)

    ti, tii = extract_titles(s)

    # Body after the match intro — never eat the first A./(a) item
    body = s
    m_intro = re.search(
        r"^(?:Match\s+List[- ]*I\s+with\s+List[- ]*II\.?\s*|"
        r"Match[\s\S]{0,160}?(?:given below(?: the lists?)?|options given below|choices given below(?: the list)?)\.?\s*|"
        r"correct match between[\s\S]{0,80}?:?\s*)",
        s,
        re.I,
    )
    if m_intro:
        body = s[m_intro.end() :]
    # If intro still ate into items, cut back to first label
    cut = re.search(r"(?:\([A-Ea-e]\)|[A-Ea-e]\.\s|\([ivxIVX]{1,3}\))", body)
    # keep body as-is; labels are found inside body including List-I headers
    # Drop leading List-I / List-II headers + word titles only (never eat (a)/(i) items)
    body = re.sub(
        r"^(?:List[- ]*I\b(?:\s*\([^)]{3,60}\))?[:\s]*)?(?:List[- ]*I[I1l]\b(?:\s*\([^)]{3,60}\))?[:\s]*)?",
        "",
        body,
        flags=re.I,
    )

    left, right = _parse_interleaved_items(body)

    letters = [L for L in LETTER_LABELS if L in left]
    romans = [R for R in ROMAN_LABELS if R in right]
    if len(letters) < 2 or len(romans) < 2:
        return None

    # Must include the first List-I item (A) — skipping A means the parser ate it
    if "A" not in left or "I" not in right:
        return None
    letters = [L for L in LETTER_LABELS if L in left]
    romans = [R for R in ROMAN_LABELS if R in right]
    n = min(len(letters), len(romans), 5)
    if n < 2:
        return None
    rows = [(letters[i], left[letters[i]], romans[i], right[romans[i]]) for i in range(n)]
    if rows[0][0] != "A" or rows[0][2] != "I":
        return None
    if any(len(x[1]) < 1 or len(x[3]) < 1 for x in rows):
        return None
    # Reject if a "left" cell clearly still contains another letter item dump
    if any(re.search(r"\b[A-D]\.\s+[A-Z]", x[1]) for x in rows):
        return None

    return build_match_array(rows, ti, tii)


def clean_stem_latex(latex: str) -> str:
    if not latex:
        return latex
    t = latex.replace("\r\n", "\n")
    t = repair_corrupted_n_commands(t)
    t = re.sub(r"\\n(?![a-zA-Z])", "\n", t)
    t = re.sub(r"(^|[^\\])begin\{", r"\1\\begin{", t)
    t = re.sub(r"(^|[^\\])end\{", r"\1\\end{", t)
    t = re.sub(r"\\\\\[\s*0\.\d+\s*em\s*\]", "\n\n", t, flags=re.I)
    t = re.sub(r"\\\[\s*0\.\d+\s*em\s*\]", "\n\n", t, flags=re.I)
    t = re.sub(r"\[\s*0\.\d+\s*em\s*\]", "", t, flags=re.I)

    # Try flat → array first (before \\→newline)
    converted = try_convert_flat_match(t)
    if converted:
        return converted

    protected: list[str] = []

    def stash(m: re.Match[str]) -> str:
        protected.append(m.group(0))
        return f"@@ENV{len(protected) - 1}@@"

    t = re.sub(r"\\begin\{([a-zA-Z*]+)\}.*?\\end\{\1\}", stash, t, flags=re.S)
    t = re.sub(r"\\\\\s*", "\n", t)
    t = re.sub(r"\s+\(([A-D])\)\s+(?=[A-Za-z$\\])", r"\n(\1) ", t)
    t = re.sub(r"(?:^|\n)\s*\(([A-D])\)\s+(?=[A-Za-z$\\])", r"\n(\1) ", t)
    t = re.sub(r"\s+([A-E])\.\s+(?=[A-Za-z$\\(])", r"\n\1. ", t)
    t = re.sub(r"\s*(Statement\s*\(?\s*I{1,3}\s*\)?\s*:)", r"\n\n\1", t, flags=re.I)
    t = re.sub(r"\s*(Assertion\s*\(?\s*A\s*\)?\s*:)", r"\n\n\1", t, flags=re.I)
    t = re.sub(r"\s*(Reason\s*\(?\s*R\s*\)?\s*:)", r"\n\n\1", t, flags=re.I)
    t = re.sub(
        r"\s*(Choose the correct answer from the options given below:?)",
        r"\n\n\1",
        t,
        flags=re.I,
    )
    t = re.sub(r"@@ENV(\d+)@@", lambda m: protected[int(m.group(1))], t)

    def clean_array(m: re.Match[str]) -> str:
        body = m.group(0)
        body = body.replace("\n", "\\\\")
        body = re.sub(r"\\\\{3,}", r"\\\\", body)
        body = re.sub(r"\s*&\s*", " & ", body)
        body = re.sub(r"\\\\\s*", r"\\\\", body)
        body = re.sub(r"(\\mathrm\{[^}]+\})\\\s+", r"\1\\ ", body)
        body = re.sub(r"(\\mathrm\{[^}]+\})\\ \s+", r"\1\\ ", body)
        return body

    t = re.sub(r"\\begin\{array\}.*?\\end\{array\}", clean_array, t, flags=re.S)

    if re.search(r"Match\s+List|List[- ]*I", t, re.I) and "\\begin{array}" in t:
        t = re.sub(
            r"Match\s+List[- ]*I\s+with\s+List[- ]*II\.?\s*",
            "Match List-I with List-II.\n\n",
            t,
            flags=re.I,
            count=1,
        )

    t = re.sub(r"([A-Za-z])\$(?=\\|[A-Za-z0-9])", r"\1 $", t)
    t = re.sub(r"(?<=[0-9A-Za-z}\)\]])\$([A-Za-z])", r"$ \1", t)
    t = re.sub(r"\$ (\\|[A-Za-z]_)", r"$\1", t)
    t = re.sub(r"\$ ([A-Za-z])(?=\\)", r"$\1", t)
    t = re.sub(r"\$ ([A-Za-z]) \$", r"$\1$", t)
    t = re.sub(r"\n{3,}", "\n\n", t)
    return t.strip()


def clean_option_latex(latex: str) -> str:
    if not latex:
        return latex
    t = repair_corrupted_n_commands(latex.replace("\r\n", "\n"))
    t = re.sub(r"\\n(?![a-zA-Z])", " ", t)
    t = re.sub(r"\\\\\s*", " ", t)
    t = re.sub(r",\s*\\\s*", ", ", t)
    t = re.sub(r"\\\s+(?=\()", " ", t)
    t = re.sub(r"\s+", " ", t).strip()
    t = t.replace("--", "-")
    # Normalize match codes: A-I, B-II style spaces
    t = re.sub(r"\s*,\s*", ", ", t)
    t = re.sub(r"\s*-\s*", "-", t)
    return t


def clean_question(q: dict) -> bool:
    changed = False
    stem = q.get("stem")
    if isinstance(stem, dict):
        latex = stem.get("latex") or ""
        cleaned = clean_stem_latex(latex)
        if cleaned != latex:
            q["stem"] = {**stem, "latex": cleaned}
            changed = True
    for o in q.get("options") or []:
        if not isinstance(o, dict):
            continue
        latex = o.get("latex") or ""
        cleaned = clean_option_latex(latex)
        if cleaned != latex:
            o["latex"] = cleaned
            changed = True
    return changed


def needs_touch(q: dict) -> bool:
    latex = ((q.get("stem") or {}).get("latex") if isinstance(q.get("stem"), dict) else "") or ""
    if not latex:
        return False
    if re.search(r"0\.5\s*em|\\\\\[\s*0\.\d+\s*em", latex, re.I):
        return True
    if re.search(r"\\n(?![a-zA-Z])", latex):
        return True
    for cmd in _N_COMMANDS:
        if re.search(rf"\n{re.escape(cmd[1:])}(?![a-zA-Z])", latex):
            return True
    if re.search(r"\\\\\s*\([A-D]\)", latex) and "\\begin{array}" not in latex:
        return True
    if re.search(r"\\\\\s*(Statement|Assertion|Reason)", latex, re.I):
        return True
    if (
        re.search(r"Match\s+List|List[- ]*I\b.*List[- ]*I|correct match between", latex, re.I)
        and "\\begin{array}" not in latex
        and "\\begin{tabular}" not in latex
    ):
        return True
    if (
        re.search(r"\([A-D]\)\s+[A-Za-z$\\].{5,200}\([B-D]\)\s+[A-Za-z$\\]", latex)
        and "\n(A)" not in latex
        and not re.search(r"\][^{]{0,20}\([A-D]\),", latex)
    ):
        return True
    for o in q.get("options") or []:
        if isinstance(o, dict) and re.search(r"\\\\\s*\(|,\s*\\\s*\(", o.get("latex") or ""):
            return True
    return False


def main() -> None:
    with gzip.open(BANK_PATH, "rt", encoding="utf-8") as f:
        bank = json.load(f)

    payload: list[dict] = []
    items: list[dict] = []
    touched: set[str] = set()
    stats = {"match_converted": 0, "paper": 0, "chapter": 0}

    for paper in bank["papers"]:
        year = paper.get("year")
        for i, q in enumerate(paper["questions"]):
            if not needs_touch(q):
                continue
            before = ((q.get("stem") or {}).get("latex") if isinstance(q.get("stem"), dict) else "") or ""
            qq = deepcopy(q)
            if not clean_question(qq):
                continue
            after = ((qq.get("stem") or {}).get("latex") if isinstance(qq.get("stem"), dict) else "") or ""
            if "\\begin{array}" in after and "\\begin{array}" not in before:
                stats["match_converted"] += 1
            paper["questions"][i] = qq
            payload.append(qq)
            touched.add(qq["id"])
            items.append({"id": qq["id"], "kind": "paper", "year": year})
            stats["paper"] += 1

    for chapter in bank.get("chapters") or []:
        for i, q in enumerate(chapter.get("questions") or []):
            if not needs_touch(q):
                continue
            before = ((q.get("stem") or {}).get("latex") if isinstance(q.get("stem"), dict) else "") or ""
            qq = deepcopy(q)
            if not clean_question(qq):
                continue
            after = ((qq.get("stem") or {}).get("latex") if isinstance(qq.get("stem"), dict) else "") or ""
            if "\\begin{array}" in after and "\\begin{array}" not in before:
                stats["match_converted"] += 1
            chapter["questions"][i] = qq
            payload.append(qq)
            touched.add(qq["id"])
            items.append({"id": qq["id"], "kind": "chapter", "year": qq.get("year")})
            stats["chapter"] += 1

    tmp = BANK_PATH.with_suffix(".gz.tmp")
    with gzip.open(tmp, "wt", encoding="utf-8") as f:
        json.dump(bank, f, ensure_ascii=False, separators=(",", ":"))
    tmp.replace(BANK_PATH)

    overlay = json.loads(OVERLAY_PATH.read_text()) if OVERLAY_PATH.exists() else {"questions": []}
    by_id = {q["id"]: i for i, q in enumerate(overlay.get("questions") or [])}
    for q in payload:
        if q["id"] in by_id:
            overlay["questions"][by_id[q["id"]]] = q
        else:
            overlay["questions"].append(q)
            by_id[q["id"]] = len(overlay["questions"]) - 1
    overlay["count"] = len(overlay["questions"])
    OVERLAY_PATH.write_text(json.dumps(overlay, ensure_ascii=False, separators=(",", ":")))

    ids = sorted(touched)
    upsert_ids(REPAIR_IDS, ids)
    upsert_ids(ALL_IDS, ids)

    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(
        json.dumps(
            {
                **stats,
                "unique_ids": len(ids),
                "sample": items[:80],
                "ids": ids[:400],
            },
            indent=2,
        )
        + "\n"
    )
    print(json.dumps({**stats, "unique": len(ids)}, indent=2))


if __name__ == "__main__":
    main()
