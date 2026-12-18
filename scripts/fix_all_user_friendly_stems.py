#!/usr/bin/env python3
"""Clean ALL year papers + chapter stems for readable A–D lists and match arrays."""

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
REPORT = ROOT / "seed" / "reports" / "fix_all_user_friendly_stems.json"

# LaTeX commands that start with \n — a naive \\n→newline pass corrupts these.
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
    "nRightarrow",
    "nLeftarrow",
    "nLeftrightarrow",
    "nsubseteq",
    "nsupseteq",
    "natural",
)


def upsert_ids(path: Path, ids: list[str]) -> None:
    existing = json.loads(path.read_text()) if path.exists() else []
    seen = set(existing)
    for i in ids:
        if i not in seen:
            existing.append(i)
            seen.add(i)
    path.write_text(json.dumps(existing, indent=2) + "\n")


def repair_corrupted_n_commands(t: str) -> str:
    """Undo prior OCR cleanup that turned \\nu into newline+u (etc.)."""
    for cmd in _N_COMMANDS:
        rest = cmd[1:]
        # Replacement must be \\\\cmd so re.sub emits a real backslash (not \n).
        t = re.sub(rf"\n{re.escape(rest)}(?![a-zA-Z])", "\\\\" + cmd, t)
    return t


def clean_stem_latex(latex: str) -> str:
    if not latex:
        return latex
    t = latex.replace("\r\n", "\n")
    # Repair prior \\n→newline corruption before anything else
    t = repair_corrupted_n_commands(t)
    # OCR literal \n linebreaks — do NOT eat \nu / \neq / …
    t = re.sub(r"\\n(?![a-zA-Z])", "\n", t)
    # Repair accidental strip of leading \ on environments (must run before protect)
    t = re.sub(r"(^|[^\\])begin\{", r"\1\\begin{", t)
    t = re.sub(r"(^|[^\\])end\{", r"\1\\end{", t)
    # Match-list vertical spacing junk: \\[0.5 em] / \[0.5 em]
    t = re.sub(r"\\\\\[\s*0\.\d+\s*em\s*\]", "\n\n", t, flags=re.I)
    t = re.sub(r"\\\[\s*0\.\d+\s*em\s*\]", "\n\n", t, flags=re.I)
    t = re.sub(r"\[\s*0\.\d+\s*em\s*\]", "", t, flags=re.I)

    protected: list[str] = []

    def stash(m: re.Match[str]) -> str:
        protected.append(m.group(0))
        return f"@@ENV{len(protected) - 1}@@"

    t = re.sub(r"\\begin\{([a-zA-Z*]+)\}.*?\\end\{\1\}", stash, t, flags=re.S)

    # Outside envs: LaTeX row breaks → real newlines
    t = re.sub(r"\\\\\s*", "\n", t)

    # Lettered stem statements on their own lines
    t = re.sub(r"\s+\(([A-D])\)\s+(?=[A-Za-z$\\])", r"\n(\1) ", t)
    t = re.sub(r"(?:^|\n)\s*\(([A-D])\)\s+(?=[A-Za-z$\\])", r"\n(\1) ", t)
    # A. / B. style (avoid "Fig. 1" style already spaced)
    t = re.sub(r"\s+([A-E])\.\s+(?=[A-Za-z$\\(])", r"\n\1. ", t)
    # Statement / Assertion blocks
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
        body = re.sub(r"\(\s*([A-D])\s*\)\s*\\+", r"\\mathrm{\1.}\\ ", body)
        body = re.sub(r"\(\s*(IV|III|II|I)\s*\)\s*\\+", r"\\mathrm{\1.}\\ ", body)
        body = re.sub(r"(\\mathrm\{[^}]+\})\\\s+", r"\1\\ ", body)
        body = re.sub(r"(\\mathrm\{[^}]+\})\\ \s+", r"\1\\ ", body)
        return body

    t = re.sub(r"\\begin\{array\}.*?\\end\{array\}", clean_array, t, flags=re.S)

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
    t = re.sub(r",\s*", ", ", t)
    return t


def needs_clean(latex: str, options: list | None = None) -> bool:
    if latex:
        if re.search(r"0\.5\s*em|\\\\\[\s*0\.\d+\s*em", latex, re.I):
            return True
        if re.search(r"\\n(?![a-zA-Z])", latex):
            return True
        # Corrupted \nu etc.
        for cmd in _N_COMMANDS:
            if re.search(rf"\n{re.escape(cmd[1:])}(?![a-zA-Z])", latex):
                return True
        if re.search(r"\\\\\s*\([A-D]\)", latex) or re.search(
            r"\\\\\s*(Statement|Assertion|Reason)", latex, re.I
        ):
            return True
        if "Match List" in latex and re.search(r"List-II\.\\(?!begin)", latex):
            return True
        if (
            re.search(r"\([A-D]\)\s+[A-Za-z$\\].{5,200}\([B-D]\)\s+[A-Za-z$\\]", latex)
            and "\n(A)" not in latex
        ):
            return True
        if r"\begin{array}" in latex and (
            "0.5" in latex or re.search(r"\(\s*[A-D]\s*\)\s*\\", latex)
        ):
            return True
    for o in options or []:
        if not isinstance(o, dict):
            continue
        ol = o.get("latex") or ""
        if re.search(r"\\\\\s*\(|,\s*\\\s*\(", ol):
            return True
    return False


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


def main() -> None:
    with gzip.open(BANK_PATH, "rt", encoding="utf-8") as f:
        bank = json.load(f)

    payload: list[dict] = []
    items: list[dict] = []
    touched: set[str] = set()
    year_counts: dict[str, int] = {}

    # Papers: every year — only rewrite stems/options that still need cleanup
    for paper in bank["papers"]:
        year = paper.get("year")
        for i, q in enumerate(paper["questions"]):
            latex = ((q.get("stem") or {}).get("latex") if isinstance(q.get("stem"), dict) else "") or ""
            if not needs_clean(latex, q.get("options")):
                continue
            qq = deepcopy(q)
            if not clean_question(qq):
                continue
            paper["questions"][i] = qq
            payload.append(qq)
            touched.add(qq["id"])
            items.append({"id": qq["id"], "kind": "paper", "year": year})
            key = f"paper:{year}"
            year_counts[key] = year_counts.get(key, 0) + 1

    # Chapters: every year — same cleanup for chapter-practice copies
    for chapter in bank.get("chapters") or []:
        for i, q in enumerate(chapter.get("questions") or []):
            latex = ((q.get("stem") or {}).get("latex") if isinstance(q.get("stem"), dict) else "") or ""
            if not needs_clean(latex, q.get("options")):
                continue
            qq = deepcopy(q)
            if not clean_question(qq):
                continue
            chapter["questions"][i] = qq
            payload.append(qq)
            touched.add(qq["id"])
            items.append({"id": qq["id"], "kind": "chapter", "year": qq.get("year")})
            key = f"chapter:{qq.get('year')}"
            year_counts[key] = year_counts.get(key, 0) + 1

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
                "fixed_count": len(payload),
                "unique_ids": len(ids),
                "paper_fixes": sum(1 for x in items if x["kind"] == "paper"),
                "chapter_fixes": sum(1 for x in items if x["kind"] == "chapter"),
                "by_bucket": dict(sorted(year_counts.items())),
                "ids": ids[:300],
                "sample": items[:60],
            },
            indent=2,
        )
        + "\n"
    )
    print(
        json.dumps(
            {
                "fixed": len(payload),
                "unique": len(ids),
                "paper": sum(1 for x in items if x["kind"] == "paper"),
                "chapter": sum(1 for x in items if x["kind"] == "chapter"),
                "by_bucket": dict(sorted(year_counts.items())),
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
