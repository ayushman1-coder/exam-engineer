#!/usr/bin/env python3
"""
Repair chapter-wise PYQ bank entries by syncing better stem/options/figures
from matching year-wise paper questions, plus chem-formula cleanup.

Writes:
  - seed/bank.json.gz (updated)
  - seed/repair-report.json (stats + sample ids)
  - seed/repair-ids.json (ids touched, for live upsert)
"""

from __future__ import annotations

import gzip
import json
import re
import shutil
from collections import defaultdict
from copy import deepcopy
from difflib import SequenceMatcher
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BANK_PATH = ROOT / "seed" / "bank.json.gz"
REPORT_PATH = ROOT / "seed" / "repair-report.json"
IDS_PATH = ROOT / "seed" / "repair-ids.json"
PUBLIC = ROOT / "public"

MONTH = {
    "jan": 1, "january": 1, "feb": 2, "february": 2, "mar": 3, "march": 3,
    "apr": 4, "april": 4, "may": 5, "jun": 6, "june": 6, "jul": 7, "july": 7,
    "aug": 8, "august": 8, "sep": 9, "sept": 9, "september": 9,
    "oct": 10, "october": 10, "nov": 11, "november": 11, "dec": 12, "december": 12,
}

CHEM_SPACED = [
    (re.compile(r"\bK\s*2\s*CO\s*3\b", re.I), "K2CO3"),
    (re.compile(r"\bK\s*2\s*Cr\s*2\s*O\s*7\b", re.I), "K2Cr2O7"),
    (re.compile(r"\bNa\s*2\s*CO\s*3\b", re.I), "Na2CO3"),
    (re.compile(r"\bCa\s*CO\s*3\b", re.I), "CaCO3"),
    (re.compile(r"\bH\s*2\s*SO\s*4\b", re.I), "H2SO4"),
    (re.compile(r"\bH\s*2\s*O\s*2\b", re.I), "H2O2"),
    (re.compile(r"\bH\s*2\s*O\b", re.I), "H2O"),
    (re.compile(r"\bH\s*3\s*O\b", re.I), "H3O"),
    (re.compile(r"\bKC\s*N\b", re.I), "KCN"),
    (re.compile(r"\bNH\s*3\b", re.I), "NH3"),
    (re.compile(r"\bCO\s*2\b", re.I), "CO2"),
    (re.compile(r"\bCH\s*3\b"), "CH3"),
    (re.compile(r"\bCH\s*2\b"), "CH2"),
    (re.compile(r"\bIso\s+but\s+yr\s+aldehyde\b", re.I), "Isobutyraldehyde"),
    (re.compile(r"\bisobutyr\s*aldehyde\b", re.I), "Isobutyraldehyde"),
]

CHEM_TOKENS = re.compile(
    r"\b(K2Cr2O7|KMnO4|K2CO3|Na2CO3|CaCO3|H2SO4|H2O2|H3PO4|HNO3|NH4Cl|"
    r"CH3OH|C2H5OH|H2O|H3O|NH3|CO2|SO2|SO3|NO2|N2O|O2|N2|Cl2|Br2|I2|"
    r"H2S|KCN|NaCN|NaOH|KOH|HCl|HBr|HF)\b"
)
CHEM_GENERIC = re.compile(r"\b([A-Z][a-z]?(?:\d+[A-Z][a-z]?)*\d+)\b")
MATH_SPLIT = re.compile(r"(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$|\\\([\s\S]+?\\\)|\\\[[\s\S]+?\\\])")
OCR_JUNK = re.compile(r"\b\d+\s*k\s*Q\b|\bk\s*Q\b", re.I)


def load_bank() -> dict:
    with gzip.open(BANK_PATH, "rt", encoding="utf-8") as f:
        return json.load(f)


def save_bank(bank: dict) -> None:
    tmp = BANK_PATH.with_suffix(".gz.tmp")
    with gzip.open(tmp, "wt", encoding="utf-8") as f:
        json.dump(bank, f, ensure_ascii=False, separators=(",", ":"))
    tmp.replace(BANK_PATH)


def parse_session_date(label, year):
    if not label or not year:
        return None
    m = re.search(r"(\d{1,2})\s*([A-Za-z]+)", str(label))
    if not m:
        return None
    mon = MONTH.get(m.group(2).lower())
    if not mon:
        return None
    return f"{int(year):04d}-{mon:02d}-{int(m.group(1)):02d}"


def norm_text(s: str) -> str:
    s = s or ""
    s = re.sub(r"\$", "", s)
    s = re.sub(r"\\,", " ", s)
    s = re.sub(r"\\mathrm\{([^}]*)\}", r"\1", s)
    s = re.sub(r"\\[a-zA-Z]+\{([^}]*)\}", r"\1", s)
    s = re.sub(r"\\[a-zA-Z]+", " ", s)
    s = re.sub(r"[^a-zA-Z0-9]+", " ", s.lower())
    return re.sub(r"\s+", " ", s).strip()


def stem_latex(q: dict) -> str:
    return ((q.get("stem") or {}).get("latex") or "").strip()


def stem_images(q: dict) -> list:
    return list((q.get("stem") or {}).get("images") or [])


def opt_values(q: dict) -> list[str]:
    out = []
    for o in q.get("options") or []:
        t = norm_text(o.get("latex") or "")
        if t:
            out.append(t)
    return out


def opt_score(a: list[str], b: list[str]) -> float:
    if not a or not b:
        return 0.0
    used = set()
    sc = 0.0
    for x in a:
        best, bi = 0.0, None
        for i, y in enumerate(b):
            if i in used:
                continue
            r = SequenceMatcher(None, x, y).ratio()
            if r > best:
                best, bi = r, i
        if bi is not None and best >= 0.6:
            used.add(bi)
            sc += best
    return sc / max(len(a), len(b))


def quality(q: dict) -> float:
    stem = stem_latex(q)
    imgs = stem_images(q)
    opts = q.get("options") or []
    score = 0.0
    if "$" in stem or "\\mathrm" in stem or "\\frac" in stem:
        score += 3
    if OCR_JUNK.search(stem):
        score -= 6
    if re.search(r"[A-Za-z]\s+[a-z]\s+[a-z]", stem):  # "Iso but yr"
        score -= 1
    if imgs:
        score += 4
    for o in opts:
        latex = (o.get("latex") or "").strip()
        img = o.get("image")
        if latex.startswith("$") or "\\mathrm" in latex:
            score += 1
        elif latex and " " in latex and not latex.startswith("$") and re.search(r"\d", latex) and not img:
            # "44 V 22 V" / broken OCR
            score -= 1
        if img and not latex:
            score += 0.3
        if img and latex == "":
            # polluted chapter OCR crops still count less than clean paper latex
            pass
    # Completeness of options
    n = len(opts)
    filled = sum(1 for o in opts if (o.get("latex") or "").strip() or o.get("image"))
    score += filled
    if n and filled < n:
        score -= (n - filled)
    return score


def to_mathrm(token: str) -> str:
    body = re.sub(r"([A-Za-z\)])(\d+)", r"\1_\2", token)
    return f"$\\mathrm{{{body}}}$"


def sanitize_chem_text(src: str) -> str:
    if not src:
        return src
    parts = MATH_SPLIT.split(src)
    out = []
    for i, part in enumerate(parts):
        if i % 2 == 1:
            out.append(part)
            continue
        t = part
        for rx, rep in CHEM_SPACED:
            t = rx.sub(rep, t)
        t = CHEM_TOKENS.sub(lambda m: to_mathrm(m.group(0)), t)
        t = CHEM_GENERIC.sub(
            lambda m: m.group(0) if len(m.group(0)) > 12 else to_mathrm(m.group(0)),
            t,
        )
        out.append(t)
    return "".join(out)


def sanitize_question_chem(q: dict) -> bool:
    changed = False
    stem = q.get("stem") or {}
    latex = stem.get("latex") or ""
    new = sanitize_chem_text(latex)
    if new != latex:
        stem["latex"] = new
        q["stem"] = stem
        changed = True
    for o in q.get("options") or []:
        ol = o.get("latex") or ""
        nol = sanitize_chem_text(ol)
        if nol != ol:
            o["latex"] = nol
            changed = True
    sol = q.get("solution") or {}
    if isinstance(sol, dict) and sol.get("latex"):
        sl = sol["latex"]
        nsl = sanitize_chem_text(sl)
        if nsl != sl:
            sol["latex"] = nsl
            q["solution"] = sol
            changed = True
    return changed


def copy_better_content(chapter_q: dict, paper_q: dict) -> bool:
    """Copy stem latex/images + options from paper into chapter question (keep id)."""
    before = json.dumps(chapter_q.get("stem"), sort_keys=True) + json.dumps(
        chapter_q.get("options"), sort_keys=True
    )
    # Stem
    pstem = paper_q.get("stem") or {}
    cstem = chapter_q.get("stem") or {}
    if (pstem.get("latex") or "").strip():
        cstem["latex"] = pstem["latex"]
    pimgs = list(pstem.get("images") or [])
    cimgs = list(cstem.get("images") or [])
    if pimgs and (not cimgs or quality({"stem": pstem, "options": []}) >= quality({"stem": cstem, "options": []})):
        cstem["images"] = deepcopy(pimgs)
    elif pimgs and not cimgs:
        cstem["images"] = deepcopy(pimgs)
    chapter_q["stem"] = cstem

    # Options: prefer paper latex; keep paper images when present
    popts = paper_q.get("options") or []
    if popts:
        new_opts = []
        by_label = {o.get("label"): o for o in (chapter_q.get("options") or [])}
        for po in popts:
            label = po.get("label")
            co = deepcopy(by_label.get(label) or {"label": label, "latex": "", "image": None})
            pl = (po.get("latex") or "").strip()
            cl = (co.get("latex") or "").strip()
            if pl:
                co["latex"] = po["latex"]
                # Drop redundant OCR image when paper has clean latex
                if po.get("image") is None and co.get("image") and (
                    pl.startswith("$") or "\\mathrm" in pl or len(pl) <= 40
                ):
                    co["image"] = None
            elif po.get("image"):
                co["image"] = deepcopy(po["image"])
                if not cl or OCR_JUNK.search(cl) or (" " in cl and not cl.startswith("$")):
                    co["latex"] = ""
            elif not pl and po.get("image") is None and cl and not co.get("image"):
                pass
            if po.get("image") and (not pl):
                co["image"] = deepcopy(po["image"])
            new_opts.append(co)
        chapter_q["options"] = new_opts

    after = json.dumps(chapter_q.get("stem"), sort_keys=True) + json.dumps(
        chapter_q.get("options"), sort_keys=True
    )
    return before != after


def asset_exists(img) -> bool:
    if not img:
        return False
    path = img if isinstance(img, str) else img.get("path")
    if not path:
        return False
    return (PUBLIC / path).exists()


def special_case_ac_q137(q: dict, paper_index: dict) -> bool:
    if q.get("id") != "physics:alternating-current:q137":
        return False
    paper_q = paper_index.get("jee-main-2024-30-jan-shift-1:q14")
    if not paper_q:
        return False
    return copy_better_content(q, paper_q)


def special_case_chem_q097(q: dict) -> bool:
    if q.get("id") != "chemistry:aldehydes-and-ketones:q097":
        return False
    stem = {
        "latex": (
            "Isobutyraldehyde on reaction with formaldehyde and $\\mathrm{K_2CO_3}$ "
            "gives compound 'A'. Compound 'A' reacts with $\\mathrm{KCN}$ and yields "
            "compound 'B', which on hydrolysis gives a stable compound 'C'. The compound 'C' is"
        ),
        "images": [],
    }
    # Prefer clean paper-path assets; fall back to chapter paths (already replaced on disk).
    opt_paths = []
    for lab, fname in [
        ("A", "q76_option_A.png"),
        ("B", "q76_option_B.png"),
        ("C", "q76_option_C.png"),
        ("D", "q76_option_D.png"),
    ]:
        paper_path = f"assets/full_papers/2022/jee-main-2022-28-jun-shift-2/{fname}"
        chapter_path = f"assets/chapters/chemistry/aldehydes-and-ketones/q097_option_{lab}.png"
        path = paper_path if (PUBLIC / paper_path).exists() else chapter_path
        opt_paths.append((lab, path))

    # A/B can be clean latex; C/D are ring diagrams → images only.
    options = [
        {
            "label": "A",
            "latex": "$\\mathrm{HO{-}CH_2{-}C(CH_3)_2{-}CH(OH){-}COOH}$",
            "image": None,
        },
        {
            "label": "B",
            "latex": "$\\mathrm{HO{-}CH_2CH_2{-}CH(CH_3){-}CH(OH){-}COOH}$",
            "image": None,
        },
        {
            "label": "C",
            "latex": "",
            "image": {
                "path": opt_paths[2][1],
                "role": "option_figure",
                "alt": "Pantolactone (stable γ-lactone)",
            },
        },
        {
            "label": "D",
            "latex": "",
            "image": {
                "path": opt_paths[3][1],
                "role": "option_figure",
                "alt": "Isomeric γ-lactone",
            },
        },
    ]
    # Also keep A/B images available as fallback files on disk, but latex preferred in UI.
    q["stem"] = stem
    q["options"] = options
    q["year"] = 2022
    q["shift"] = 2
    q["session_label"] = "28 Jun, Shift 2"
    ans = q.get("answer") or {}
    ans["correct_option"] = "C"
    q["answer"] = ans
    return True


def build_paper_indexes(bank: dict):
    by_id = {}
    by_date = defaultdict(list)
    for paper in bank.get("papers") or []:
        for q in paper.get("questions") or []:
            by_id[q["id"]] = q
            by_date[(paper.get("exam_date"), q.get("subject"), paper.get("shift"))].append(
                (paper, q)
            )
    return by_id, by_date


def find_paper_match(cq: dict, subj: str, by_date, bank) -> tuple[dict | None, float]:
    year = cq.get("year")
    shift = cq.get("shift")
    ed = parse_session_date(cq.get("session_label"), year)
    cands = []
    if ed:
        cands = list(by_date.get((ed, subj, shift)) or [])
        if not cands:
            for sh in (1, 2, None):
                cands.extend(by_date.get((ed, subj, sh)) or [])
    if not cands and year:
        for paper in bank.get("papers") or []:
            if paper.get("year") != year:
                continue
            if shift and paper.get("shift") not in (shift, None):
                continue
            for q in paper.get("questions") or []:
                if q.get("subject") == subj:
                    cands.append((paper, q))

    nstem = norm_text(stem_latex(cq))
    cops = opt_values(cq)
    best = None
    bestsc = 0.0
    for _paper, pq in cands:
        sstem = SequenceMatcher(None, nstem, norm_text(stem_latex(pq))).ratio()
        sopt = opt_score(cops, opt_values(pq))
        sc = max(sstem, 0.35 * sstem + 0.65 * sopt)
        if sopt >= 0.75:
            sc = max(sc, 0.55 + 0.4 * sopt)
        # Boost when OCR junk in chapter and paper has figures/clean latex
        if OCR_JUNK.search(stem_latex(cq)) and stem_images(pq):
            sc = max(sc, sopt + 0.2)
        if sc > bestsc:
            bestsc = sc
            best = pq
    return best, bestsc


def main():
    bank = load_bank()
    by_id, by_date = build_paper_indexes(bank)
    repaired_ids = []
    stats = {
        "chapter_questions": 0,
        "matched": 0,
        "copied_from_paper": 0,
        "chem_sanitized": 0,
        "special_ac_q137": False,
        "special_chem_q097": False,
        "samples": [],
    }

    for ch in bank.get("chapters") or []:
        subj = (ch.get("subject") or str(ch.get("id", "")).split(":")[0]).lower()
        for cq in ch.get("questions") or []:
            stats["chapter_questions"] += 1
            changed = False
            handled_special = False

            if special_case_ac_q137(cq, by_id):
                changed = True
                handled_special = True
                stats["special_ac_q137"] = True
            if special_case_chem_q097(cq):
                changed = True
                handled_special = True
                stats["special_chem_q097"] = True

            if not handled_special:
                match, score = find_paper_match(cq, subj, by_date, bank)
                if match and score >= 0.62:
                    stats["matched"] += 1
                    if quality(match) > quality(cq) + 0.4:
                        if copy_better_content(cq, match):
                            changed = True
                            stats["copied_from_paper"] += 1
                            if len(stats["samples"]) < 12:
                                stats["samples"].append(
                                    {
                                        "chapter_id": cq["id"],
                                        "paper_id": match["id"],
                                        "score": round(score, 3),
                                        "q_chapter": round(quality(cq), 2),
                                        "q_paper": round(quality(match), 2),
                                    }
                                )

            if sanitize_question_chem(cq):
                changed = True
                stats["chem_sanitized"] += 1

            if changed:
                repaired_ids.append(cq["id"])

    # Also sanitize paper questions lightly (display consistency if seeded)
    paper_chem = 0
    for paper in bank.get("papers") or []:
        for pq in paper.get("questions") or []:
            if sanitize_question_chem(pq):
                paper_chem += 1
                repaired_ids.append(pq["id"])
    stats["paper_chem_sanitized"] = paper_chem

    # Deduplicate ids preserving order
    seen = set()
    uniq_ids = []
    for i in repaired_ids:
        if i not in seen:
            seen.add(i)
            uniq_ids.append(i)
    stats["repaired_unique"] = len(uniq_ids)

    save_bank(bank)
    IDS_PATH.write_text(json.dumps(uniq_ids, indent=2), encoding="utf-8")
    REPORT_PATH.write_text(json.dumps(stats, indent=2), encoding="utf-8")

    # Spot-check critical questions
    checks = {}
    for ch in bank["chapters"]:
        for q in ch.get("questions") or []:
            if q["id"] in (
                "physics:alternating-current:q137",
                "chemistry:aldehydes-and-ketones:q097",
            ):
                checks[q["id"]] = {
                    "stem": (q.get("stem") or {}).get("latex", "")[:220],
                    "stem_images": (q.get("stem") or {}).get("images"),
                    "options": [
                        {
                            "label": o.get("label"),
                            "latex": (o.get("latex") or "")[:80],
                            "image": (o.get("image") or {}).get("path")
                            if isinstance(o.get("image"), dict)
                            else o.get("image"),
                        }
                        for o in (q.get("options") or [])
                    ],
                }
    stats["spot_checks"] = checks
    REPORT_PATH.write_text(json.dumps(stats, indent=2), encoding="utf-8")
    print(json.dumps({k: v for k, v in stats.items() if k != "spot_checks"}, indent=2))
    print("--- spot checks ---")
    print(json.dumps(checks, indent=2))


if __name__ == "__main__":
    main()
