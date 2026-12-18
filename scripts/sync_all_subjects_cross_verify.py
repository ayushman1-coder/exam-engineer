#!/usr/bin/env python3
"""
All-subject (physics/chemistry/mathematics), all-years bidirectional
chapter ↔ paper sync. Recovers garbled Match-List / OCR-junk chapter
rows from the same exam session's paper peer when possible.

Does NOT visit external sites. Does NOT publish.
Writes bank.json.gz + seed/all-subjects-repair-ids.json + reports.
"""

from __future__ import annotations

import gzip
import json
import re
import shutil
import sys
from collections import defaultdict
from copy import deepcopy
from datetime import datetime, timezone
from difflib import SequenceMatcher
from pathlib import Path

SCRIPTS = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPTS))

import audit_physics_cross_verify as audit  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
BANK_PATH = ROOT / "seed" / "bank.json.gz"
REPORT_DIR = ROOT / "seed" / "reports"
BACKUP_DIR = ROOT / "seed" / "backups"
IDS_PATH = ROOT / "seed" / "all-subjects-repair-ids.json"
SUBJECTS = {"physics", "chemistry", "mathematics"}

MONTH = audit.MONTH
MATCHISH = audit.MATCHISH
OCR_JUNK = audit.OCR_JUNK


def load_bank() -> dict:
    with gzip.open(BANK_PATH, "rt", encoding="utf-8") as f:
        return json.load(f)


def save_bank(bank: dict) -> None:
    tmp = BANK_PATH.with_suffix(".gz.tmp")
    with gzip.open(tmp, "wt", encoding="utf-8") as f:
        json.dump(bank, f, ensure_ascii=False, separators=(",", ":"))
    tmp.replace(BANK_PATH)


def parse_session_date(label, year):
    return audit.parse_session_date(label, year)


def subject_of_chapter(ch: dict) -> str:
    sid = str(ch.get("id") or "")
    if ":" in sid:
        return sid.split(":", 1)[0].lower()
    return str(ch.get("subject") or "").lower()


def latex_richness(q: dict) -> int:
    stem = audit.stem_latex(q)
    n = stem.count("$") + stem.count("\\frac") + stem.count("\\mathrm") + stem.count("\\vec")
    for o in q.get("options") or []:
        t = o.get("latex") or ""
        n += t.count("$") + t.count("\\frac") + t.count("\\mathrm")
    return n


def quality(q: dict) -> float:
    return audit.quality(q)


def content_hash(q: dict) -> str:
    return audit.content_hash(q)


def defect_flags(q: dict) -> list[str]:
    return audit.defect_flags(q)


def is_severely_broken(q: dict) -> bool:
    stem = audit.stem_latex(q)
    flags = set(defect_flags(q))
    if len(stem) < 60 and "matching_type" in flags:
        return True
    if "ocr_junk_stem" in flags:
        return True
    if "matching_possibly_incomplete" in flags and quality(q) < 5:
        return True
    if "incomplete_options" in flags or "glued_option_latex" in flags:
        return True
    if "broken_math_markers" in flags and quality(q) < 4:
        return True
    # solution bleed into stem-less match list
    sol = ((q.get("solution") or {}).get("latex") or "") if isinstance(q.get("solution"), dict) else ""
    if "matching_type" in flags and len(stem) < 100 and len(sol) > 80:
        return True
    return False


def copy_content(dst: dict, src: dict, *, replace_solution_if_bleed: bool = False) -> bool:
    before = json.dumps(
        {"s": dst.get("stem"), "o": dst.get("options"), "a": dst.get("answer"), "sol": dst.get("solution")},
        sort_keys=True,
    )
    pstem = src.get("stem") or {}
    cstem = deepcopy(dst.get("stem") or {})
    if (pstem.get("latex") or "").strip():
        cstem["latex"] = pstem["latex"]
    pimgs = list(pstem.get("images") or [])
    cimgs = list(cstem.get("images") or [])
    src_ok = [i for i in pimgs if audit.asset_exists(i)]
    dst_ok = [i for i in cimgs if audit.asset_exists(i)]
    if src_ok and (
        not dst_ok
        or sum(audit.image_bytes(i) or 0 for i in src_ok)
        >= sum(audit.image_bytes(i) or 0 for i in dst_ok)
    ):
        cstem["images"] = deepcopy(pimgs)
    dst["stem"] = cstem

    popts = src.get("options") or []
    if popts:
        new_opts = []
        by_label = {o.get("label"): o for o in (dst.get("options") or [])}
        for po in popts:
            label = po.get("label")
            co = deepcopy(by_label.get(label) or {"label": label, "latex": "", "image": None})
            pl = (po.get("latex") or "").strip()
            cl = (co.get("latex") or "").strip()
            if pl:
                co["latex"] = po["latex"]
                if (
                    po.get("image") is None
                    and co.get("image")
                    and (pl.startswith("$") or "\\mathrm" in pl or len(pl) <= 64)
                ):
                    co["image"] = None
            if po.get("image") and audit.asset_exists(po.get("image")):
                if not pl:
                    co["image"] = deepcopy(po["image"])
                    if not cl or OCR_JUNK.search(cl) or (" " in cl and not cl.startswith("$")):
                        co["latex"] = ""
            new_opts.append(co)
        dst["options"] = new_opts

    sans = src.get("answer") or {}
    dans = deepcopy(dst.get("answer") or {})
    if sans:
        if not dans.get("correct_option") and sans.get("correct_option"):
            dans["correct_option"] = sans["correct_option"]
        if dans.get("correct_value") is None and sans.get("correct_value") is not None:
            dans["correct_value"] = sans["correct_value"]
        dst["answer"] = dans

    ssol = src.get("solution") or {}
    dsol = dst.get("solution") or {}
    dst_sol_latex = (dsol.get("latex") or "") if isinstance(dsol, dict) else ""
    src_sol_latex = (ssol.get("latex") or "") if isinstance(ssol, dict) else ""
    bleed = bool(
        replace_solution_if_bleed
        and dst_sol_latex
        and (
            "AcadX" in dst_sol_latex
            or "Choose the correct" in dst_sol_latex
            or len(dst_sol_latex) > 200
            and MATCHISH.search(audit.stem_latex(dst) or "")
        )
    )
    if isinstance(ssol, dict) and src_sol_latex.strip():
        if bleed or not dst_sol_latex.strip():
            dst["solution"] = deepcopy(ssol)
    elif bleed:
        dst["solution"] = {"latex": None, "status": "pending_separate_upload", "images": []}

    after = json.dumps(
        {"s": dst.get("stem"), "o": dst.get("options"), "a": dst.get("answer"), "sol": dst.get("solution")},
        sort_keys=True,
    )
    return before != after


def build_indexes(bank: dict):
    by_id = {}
    by_date = defaultdict(list)  # (exam_date, subject, shift) -> [(paper,q)]
    by_session_matchlist = defaultdict(list)  # (exam_date, subject, shift) match-list qs
    for paper in bank.get("papers") or []:
        ed = paper.get("exam_date")
        shift = paper.get("shift")
        for q in paper.get("questions") or []:
            subj = (q.get("subject") or "").lower()
            if subj not in SUBJECTS:
                continue
            by_id[q["id"]] = q
            by_date[(ed, subj, shift)].append((paper, q))
            if MATCHISH.search(audit.stem_latex(q)):
                by_session_matchlist[(ed, subj, shift)].append((paper, q))
    return by_id, by_date, by_session_matchlist


def find_paper_match(cq: dict, subj: str, by_date, bank) -> tuple[dict | None, float, float, float]:
    year = cq.get("year")
    shift = cq.get("shift")
    ed = parse_session_date(cq.get("session_label"), year) or cq.get("exam_date")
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
                if (q.get("subject") or "").lower() == subj:
                    cands.append((paper, q))

    nstem = audit.norm_text(audit.stem_latex(cq))
    cops = audit.opt_values(cq)
    best = None
    bestsc = best_stem = best_opt = 0.0
    for _paper, pq in cands:
        sstem = (
            SequenceMatcher(None, nstem, audit.norm_text(audit.stem_latex(pq))).ratio()
            if nstem
            else 0.0
        )
        sopt = audit.opt_score(cops, audit.opt_values(pq))
        sc = max(sstem, 0.35 * sstem + 0.65 * sopt)
        if sopt >= 0.75:
            sc = max(sc, 0.55 + 0.4 * sopt)
        if OCR_JUNK.search(audit.stem_latex(cq)) and audit.stem_images(pq):
            sc = max(sc, sopt + 0.2)
        if cq.get("q_no") and pq.get("q_no") == cq.get("q_no") and sstem >= 0.5:
            sc = min(1.0, sc + 0.05)
        if sc > bestsc:
            bestsc, best, best_stem, best_opt = sc, pq, sstem, sopt
    return best, bestsc, best_stem, best_opt


def recover_broken_from_session(
    cq: dict, subj: str, by_date, by_session_matchlist
) -> tuple[dict | None, float, str]:
    """When stem is destroyed, recover using session + answer + option/solution tokens."""
    year = cq.get("year")
    shift = cq.get("shift")
    ed = parse_session_date(cq.get("session_label"), year) or cq.get("exam_date")
    if not ed:
        return None, 0.0, "no_session_date"

    flags = set(defect_flags(cq))
    cans = []
    if "matching_type" in flags or MATCHISH.search(audit.stem_latex(cq) or "Match"):
        cans = list(by_session_matchlist.get((ed, subj, shift)) or [])
        if not cans:
            for sh in (1, 2, None):
                cans.extend(by_session_matchlist.get((ed, subj, sh)) or [])
    if not cans:
        cans = list(by_date.get((ed, subj, shift)) or [])
        if not cans:
            for sh in (1, 2, None):
                cans.extend(by_date.get((ed, subj, sh)) or [])

    if not cans:
        return None, 0.0, "no_session_candidates"

    ans = (cq.get("answer") or {}).get("correct_option")
    sol = ""
    if isinstance(cq.get("solution"), dict):
        sol = audit.norm_text((cq.get("solution") or {}).get("latex") or "")
    cops = audit.opt_values(cq)
    # tokens from broken options like "-(III),"
    opt_blob = " ".join((o.get("latex") or "") for o in (cq.get("options") or []))
    romans = set(re.findall(r"\bI{1,3}|IV\b", opt_blob))

    best = None
    bestsc = 0.0
    for _paper, pq in cans:
        sc = 0.0
        pans = (pq.get("answer") or {}).get("correct_option")
        if ans and pans and ans == pans:
            sc += 0.35
        sopt = audit.opt_score(cops, audit.opt_values(pq))
        sc += 0.25 * sopt
        pstem = audit.stem_latex(pq)
        pnorm = audit.norm_text(pstem)
        if sol:
            # solution mentions list items
            overlap = SequenceMatcher(None, sol[:400], pnorm[:400]).ratio()
            sc += 0.3 * overlap
            for kw in ("galvanometer", "transformer", "metal detector", "generator", "resonance"):
                if kw in sol and kw in pnorm:
                    sc += 0.05
        if romans and re.search(r"List", pstem, re.I):
            sc += 0.05
        # prefer much higher quality paper
        if quality(pq) > quality(cq) + 2:
            sc += 0.1
        if MATCHISH.search(pstem) and ("matching_type" in flags):
            sc += 0.1
        if sc > bestsc:
            bestsc = sc
            best = pq

    if best and bestsc >= 0.45 and quality(best) > quality(cq) + 0.8:
        return best, bestsc, "session_recovery"
    return None, bestsc, "recovery_below_threshold"


def choose_source(a: dict, b: dict) -> str:
    qa, qb = quality(a), quality(b)
    if qa > qb + 0.4:
        return "chapter"
    if qb > qa + 0.4:
        return "paper"
    ra, rb = latex_richness(a), latex_richness(b)
    if ra != rb:
        return "chapter" if ra > rb else "paper"
    fa, fb = set(defect_flags(a)), set(defect_flags(b))
    if len(fa) != len(fb):
        return "paper" if len(fa) > len(fb) else "chapter"
    return "tie"


def main():
    REPORT_DIR.mkdir(parents=True, exist_ok=True)
    BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    backup = BACKUP_DIR / "all_subjects_bank_before_sync.json.gz"
    if not backup.exists():
        shutil.copy2(BANK_PATH, backup)

    # ensure assets linked for quality checks
    assets = ROOT / "public" / "assets"
    if not assets.exists():
        alt = Path("/agent/repos/pyq-master/public/assets")
        if alt.exists():
            assets.parent.mkdir(parents=True, exist_ok=True)
            if not assets.exists():
                assets.symlink_to(alt)

    bank = load_bank()
    by_id, by_date, by_session_matchlist = build_indexes(bank)

    stats = defaultdict(int)
    log = {
        "started_at": datetime.now(timezone.utc).isoformat(),
        "chapter_updated": [],
        "paper_updated": [],
        "recovered_broken": [],
        "ties_skipped": 0,
    }
    touched = []

    for ch in bank.get("chapters") or []:
        subj = subject_of_chapter(ch)
        if subj not in SUBJECTS:
            continue
        for cq in ch.get("questions") or []:
            stats[f"chapter_q_{subj}"] += 1
            match = None
            score = stem_r = opt_r = 0.0
            method = "fuzzy"

            if is_severely_broken(cq):
                stats["severely_broken_seen"] += 1
                match, score, method = recover_broken_from_session(
                    cq, subj, by_date, by_session_matchlist
                )
                stem_r = opt_r = score
                if match and method == "session_recovery":
                    if copy_content(cq, match, replace_solution_if_bleed=True):
                        stats["recovered_writes"] += 1
                        log["recovered_broken"].append(
                            {
                                "chapter_id": cq["id"],
                                "paper_id": match["id"],
                                "score": round(score, 3),
                                "subject": subj,
                            }
                        )
                        touched.append(cq["id"])
                    continue

            if not match:
                match, score, stem_r, opt_r = find_paper_match(cq, subj, by_date, bank)
                method = "fuzzy"

            if not match:
                stats["unmatched"] += 1
                continue

            bucket = audit.confidence_bucket(score, stem_r, opt_r)
            if bucket not in ("exact", "high") and method != "session_recovery":
                stats["low_confidence_skip"] += 1
                continue

            stats["pairs_high"] += 1
            if content_hash(cq) == content_hash(match):
                stats["already_identical"] += 1
                continue

            prefer = choose_source(cq, match)
            if prefer == "tie":
                # formatting standardize if normalized equal
                same_stem = audit.norm_text(audit.stem_latex(cq)) == audit.norm_text(
                    audit.stem_latex(match)
                )
                same_opts = (
                    audit.opt_score(audit.opt_values(cq), audit.opt_values(match)) >= 0.98
                )
                if same_stem and same_opts:
                    prefer = (
                        "paper"
                        if latex_richness(match) > latex_richness(cq)
                        else ("chapter" if latex_richness(cq) > latex_richness(match) else "tie")
                    )
                if prefer == "tie":
                    log["ties_skipped"] += 1
                    continue

            if prefer == "paper":
                if copy_content(cq, match, replace_solution_if_bleed=True):
                    stats["chapter_writes"] += 1
                    log["chapter_updated"].append(
                        {"chapter_id": cq["id"], "from": match["id"], "subject": subj}
                    )
                    touched.append(cq["id"])
            elif prefer == "chapter":
                # all years allowed for paper writes (user request)
                if copy_content(match, cq, replace_solution_if_bleed=False):
                    stats["paper_writes"] += 1
                    log["paper_updated"].append(
                        {"paper_id": match["id"], "from": cq["id"], "subject": subj}
                    )
                    touched.append(match["id"])

    # Chem formula sanitize via existing repair module (hyphenated filename).
    sanitize_question_chem = None
    try:
        import importlib.util

        spec = importlib.util.spec_from_file_location(
            "repair_chapter_paper_bank",
            SCRIPTS / "repair-chapter-paper-bank.py",
        )
        if spec and spec.loader:
            mod = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(mod)
            sanitize_question_chem = getattr(mod, "sanitize_question_chem", None)
    except Exception:
        sanitize_question_chem = None

    if sanitize_question_chem:
        for ch in bank.get("chapters") or []:
            if subject_of_chapter(ch) != "chemistry":
                continue
            for cq in ch.get("questions") or []:
                if sanitize_question_chem(cq):
                    stats["chem_sanitized"] += 1
                    touched.append(cq["id"])
        for paper in bank.get("papers") or []:
            for pq in paper.get("questions") or []:
                if (pq.get("subject") or "").lower() != "chemistry":
                    continue
                if sanitize_question_chem(pq):
                    stats["chem_sanitized"] += 1
                    touched.append(pq["id"])

    save_bank(bank)
    seen = set()
    uniq = []
    for i in touched:
        if i not in seen:
            seen.add(i)
            uniq.append(i)
    IDS_PATH.write_text(json.dumps(uniq, indent=2), encoding="utf-8")

    log["stats"] = dict(stats)
    log["touched_unique"] = len(uniq)
    log["finished_at"] = datetime.now(timezone.utc).isoformat()
    log["chapter_updated"] = log["chapter_updated"][:80]
    log["paper_updated"] = log["paper_updated"][:80]
    log["recovered_broken"] = log["recovered_broken"][:120]
    (REPORT_DIR / "all_subjects_sync_report.json").write_text(
        json.dumps(log, indent=2), encoding="utf-8"
    )
    md = [
        "# All-subjects cross-sync\n\n",
        f"- Chapter writes: **{stats['chapter_writes']}**\n",
        f"- Paper writes (all years): **{stats['paper_writes']}**\n",
        f"- Severely broken recovered from session peer: **{stats['recovered_writes']}**\n",
        f"- Chem sanitized: **{stats['chem_sanitized']}**\n",
        f"- Unique ids touched: **{len(uniq)}**\n",
        f"- Ties skipped: **{log['ties_skipped']}**\n",
        "\nNot published.\n",
    ]
    (REPORT_DIR / "all_subjects_sync_summary.md").write_text("".join(md), encoding="utf-8")
    print("".join(md))


if __name__ == "__main__":
    main()
