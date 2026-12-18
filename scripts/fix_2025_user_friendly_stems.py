#!/usr/bin/env python3
"""Clean 2025 (and matching chapter) stems for readable A–D lists and match arrays."""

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
REPORT = ROOT / "seed" / "reports" / "fix_2025_user_friendly_stems.json"


def upsert_ids(path: Path, ids: list[str]) -> None:
    existing = json.loads(path.read_text()) if path.exists() else []
    seen = set(existing)
    for i in ids:
        if i not in seen:
            existing.append(i)
            seen.add(i)
    path.write_text(json.dumps(existing, indent=2) + "\n")


def clean_stem_latex(latex: str) -> str:
    if not latex:
        return latex
    t = latex.replace("\r\n", "\n")
    # OCR literal \n only — never eat \nu / \neq / \nabla …
    t = re.sub(r"\\n(?![a-zA-Z])", "\n", t)
    # Repair accidental strip of leading \ on environments (must run before protect)
    t = re.sub(r"(^|[^\\])begin\{", r"\1\\begin{", t)
    t = re.sub(r"(^|[^\\])end\{", r"\1\\end{", t)
    # Match-list vertical spacing junk: \\[0.5 em] / \[0.5 em]
    t = re.sub(r"\\\\\[\s*0\.\d+\s*em\s*\]", "\n\n", t, flags=re.I)
    t = re.sub(r"\\\[\s*0\.\d+\s*em\s*\]", "\n\n", t, flags=re.I)
    t = re.sub(r"\[\s*0\.\d+\s*em\s*\]", "", t, flags=re.I)

    # Protect array / align / cases / … while converting \\ → newline outside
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
    # A. / B. style
    t = re.sub(r"\s+([A-E])\.\s+", r"\n\1. ", t)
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

    # Restore environments
    t = re.sub(r"@@ENV(\d+)@@", lambda m: protected[int(m.group(1))], t)

    # Clean match arrays: restore row breaks, tighten spacing
    def clean_array(m: re.Match[str]) -> str:
        body = m.group(0)
        # Newlines that leaked into the array (from a prior bad pass) → \\
        body = body.replace("\n", "\\\\")
        body = re.sub(r"\\\\{3,}", r"\\\\", body)
        # collapse spaces around & and \\
        body = re.sub(r"\s*&\s*", " & ", body)
        body = re.sub(r"\\\\\s*", r"\\\\", body)
        # (A)\ text → \mathrm{A.}\ text inside array
        body = re.sub(r"\(\s*([A-D])\s*\)\s*\\+", r"\\mathrm{\1.}\\ ", body)
        body = re.sub(r"\(\s*(IV|III|II|I)\s*\)\s*\\+", r"\\mathrm{\1.}\\ ", body)
        # Tighten label spacing: \mathrm{A.}\  \text → \mathrm{A.}\ \text
        body = re.sub(r"(\\mathrm\{[^}]+\})\\\s+", r"\1\\ ", body)
        body = re.sub(r"(\\mathrm\{[^}]+\})\\ \s+", r"\1\\ ", body)
        return body

    t = re.sub(r"\\begin\{array\}.*?\\end\{array\}", clean_array, t, flags=re.S)

    # Intro line for match lists — single blank line (do NOT eat \begin)
    t = re.sub(
        r"Match\s+List[- ]*I\s+with\s+List[- ]*II\.?\s*",
        "Match List-I with List-II.\n\n",
        t,
        flags=re.I,
        count=1,
    )

    # Fix missing spaces before math: energy of$\mathrm → energy of $\mathrm
    t = re.sub(r"([A-Za-z])\$(?=\\|[A-Za-z0-9])", r"\1 $", t)
    # Missing space after CLOSING math: $\mathrm{He}^{+}$ion → …^{+} ion
    t = re.sub(r"(?<=[0-9A-Za-z}\)\]])\$([A-Za-z])", r"$ \1", t)
    # Undo space wrongly inserted after OPENING $ (e.g. "$ x_{1}" / "$ \mathrm" / "$ x\times")
    t = re.sub(r"\$ (\\|[A-Za-z]_)", r"$\1", t)
    t = re.sub(r"\$ ([A-Za-z])(?=\\)", r"$\1", t)
    t = re.sub(r"\$ ([A-Za-z]) \$", r"$\1$", t)

    t = re.sub(r"\n{3,}", "\n\n", t)
    return t.strip()


def clean_option_latex(latex: str) -> str:
    if not latex:
        return latex
    t = latex.replace("\\n", " ")
    # Match codes often use \\ or lone \ between pairs: (A)-(I), \ (B)-(IV)
    t = re.sub(r"\\\\\s*", " ", t)
    t = re.sub(r",\s*\\\s*", ", ", t)
    t = re.sub(r"\\\s+(?=\()", " ", t)
    t = re.sub(r"\s+", " ", t).strip()
    # (A)--(I) → (A)-(I)
    t = t.replace("--", "-")
    t = re.sub(r",\s*", ", ", t)
    return t


def needs_clean(latex: str) -> bool:
    if not latex:
        return False
    if "0.5 em" in latex or "[0.5" in latex:
        return True
    if "\\\\" in latex and (
        re.search(r"\\\\\s*\([A-D]\)", latex)
        or re.search(r"\\\\\s*Statement", latex, re.I)
        or r"\begin{array}" in latex
        or latex.count("\\\\") >= 2
    ):
        return True
    if "\\n" in latex:
        return True
    if re.search(r"\([A-D]\).{8,160}\([B-D]\).{8,160}\([C-D]\)", latex) and "\n(A)" not in latex:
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

    # Papers: all 2025
    for paper in bank["papers"]:
        if paper.get("year") != 2025:
            continue
        for i, q in enumerate(paper["questions"]):
            qq = deepcopy(q)
            if clean_question(qq):
                paper["questions"][i] = qq
                payload.append(qq)
                touched.add(qq["id"])
                items.append({"id": qq["id"], "kind": "paper", "year": 2025})

    # Chapters: clean 2025 copies + any stem still using OCR \\ / 0.5em / jammed A–D
    for chapter in bank.get("chapters") or []:
        for i, q in enumerate(chapter.get("questions") or []):
            latex = ((q.get("stem") or {}).get("latex") if isinstance(q.get("stem"), dict) else "") or ""
            if q.get("year") != 2025 and not needs_clean(latex):
                continue
            qq = deepcopy(q)
            if clean_question(qq):
                chapter["questions"][i] = qq
                payload.append(qq)
                touched.add(qq["id"])
                items.append({"id": qq["id"], "kind": "chapter", "year": qq.get("year")})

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
                "ids": ids[:200],
                "sample": items[:40],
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
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
