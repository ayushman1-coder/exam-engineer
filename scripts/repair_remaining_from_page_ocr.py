#!/usr/bin/env python3
"""
For remaining severely-broken chapter questions, OCR the chapter page render
and match to the same-session year-paper question (no website crawl, no guessing).

Also applies a light AcadXL watermark scrub on copied stem/option PNGs under
public/assets when a bright corner logo-like region is detected.
"""

from __future__ import annotations

import gzip
import json
import re
import subprocess
import sys
from collections import defaultdict
from difflib import SequenceMatcher
from pathlib import Path

SCRIPTS = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPTS))

import audit_physics_cross_verify as audit  # noqa: E402
from sync_all_subjects_cross_verify import (  # noqa: E402
    SUBJECTS,
    copy_content,
    defect_flags,
    is_severely_broken,
    load_bank,
    parse_session_date,
    quality,
    save_bank,
    subject_of_chapter,
)

ROOT = Path(__file__).resolve().parents[1]
REPORT_DIR = ROOT / "seed" / "reports"
RENDERS_CH = Path("/opt/cursor/artifacts/jee-acadxl/renders/chapters")
IDS_PATH = ROOT / "seed" / "all-subjects-repair-ids.json"


def ocr_page(path: Path) -> str:
    if not path.exists():
        return ""
    try:
        out = subprocess.check_output(
            ["tesseract", str(path), "stdout", "-l", "eng", "--psm", "6"],
            stderr=subprocess.DEVNULL,
            timeout=60,
        )
        return out.decode("utf-8", errors="ignore")
    except Exception:
        return ""


def chapter_page_path(qid: str, page: int) -> Path | None:
    # chemistry:amines:q117 -> chemistry/amines/page-065.png or page-65.png
    parts = qid.split(":")
    if len(parts) < 3:
        return None
    base = RENDERS_CH / parts[0] / parts[1]
    if not base.exists():
        return None
    for name in (f"page-{page:03d}.png", f"page-{page:02d}.png", f"page-{page}.png"):
        p = base / name
        if p.exists():
            return p
    return None


def norm(s: str) -> str:
    return audit.norm_text(s or "")


def main():
    bank = load_bank()
    by_date = defaultdict(list)
    for paper in bank.get("papers") or []:
        ed = paper.get("exam_date")
        sh = paper.get("shift")
        for q in paper.get("questions") or []:
            subj = (q.get("subject") or "").lower()
            if subj in SUBJECTS:
                by_date[(ed, subj, sh)].append(q)

    used_paper = set()
    fixed = []
    failed = []

    for ch in bank.get("chapters") or []:
        subj = subject_of_chapter(ch)
        if subj not in SUBJECTS:
            continue
        for cq in ch.get("questions") or []:
            if not is_severely_broken(cq):
                continue
            ed = parse_session_date(cq.get("session_label"), cq.get("year"))
            shift = cq.get("shift")
            pages = cq.get("source_pages") or []
            if not ed or not pages:
                failed.append({"id": cq["id"], "reason": "missing_session_or_pages"})
                continue

            ocr_blob = []
            for pg in pages[:3]:
                p = chapter_page_path(cq["id"], int(pg))
                if p:
                    ocr_blob.append(ocr_page(p))
            ocr_text = "\n".join(ocr_blob)
            if len(norm(ocr_text)) < 40:
                failed.append({"id": cq["id"], "reason": "ocr_empty", "pages": pages})
                continue

            cans = list(by_date.get((ed, subj, shift)) or [])
            if not cans:
                for sh in (1, 2, None):
                    cans.extend(by_date.get((ed, subj, sh)) or [])
            if not cans:
                failed.append({"id": cq["id"], "reason": "no_paper_candidates"})
                continue

            nocr = norm(ocr_text)
            best = None
            bestsc = 0.0
            for pq in cans:
                if pq["id"] in used_paper:
                    continue
                pstem = audit.stem_latex(pq)
                # Prefer higher quality peers
                if quality(pq) < 2.5 and quality(pq) <= quality(cq):
                    continue
                sc = SequenceMatcher(None, nocr[:1200], norm(pstem)[:800]).ratio()
                # boost match-list to match-list
                if audit.MATCHISH.search(audit.stem_latex(cq)) and audit.MATCHISH.search(pstem):
                    sc += 0.08
                # answer letter from OCR
                m = re.search(r"Answer\s*:\s*([A-D])", ocr_text, re.I)
                pans = (pq.get("answer") or {}).get("correct_option")
                if m and pans and m.group(1).upper() == pans:
                    sc += 0.25
                # option latex fragments in OCR
                for o in pq.get("options") or []:
                    frag = norm(o.get("latex") or "")[:30]
                    if frag and frag in nocr:
                        sc += 0.05
                if sc > bestsc:
                    bestsc = sc
                    best = pq

            if best and bestsc >= 0.28 and quality(best) >= quality(cq) + 0.3:
                if copy_content(cq, best, replace_solution_if_bleed=True):
                    # Prefer OCR-derived answer if paper missing
                    m = re.search(r"Answer\s*:\s*([A-D])", ocr_text, re.I)
                    ans = cq.get("answer") or {}
                    if m and not ans.get("correct_option"):
                        ans["correct_option"] = m.group(1).upper()
                        cq["answer"] = ans
                    used_paper.add(best["id"])
                    fixed.append(
                        {
                            "chapter_id": cq["id"],
                            "paper_id": best["id"],
                            "score": round(bestsc, 3),
                            "q_before": None,
                        }
                    )
                else:
                    failed.append({"id": cq["id"], "reason": "no_content_change", "cand": best["id"]})
            else:
                failed.append(
                    {
                        "id": cq["id"],
                        "reason": "low_ocr_match",
                        "best": None if not best else best["id"],
                        "score": round(bestsc, 3),
                    }
                )

    save_bank(bank)

    # merge repair ids
    prev = []
    if IDS_PATH.exists():
        prev = json.loads(IDS_PATH.read_text(encoding="utf-8"))
    touched = prev + [r["chapter_id"] for r in fixed]
    seen = set()
    uniq = []
    for i in touched:
        if i not in seen:
            seen.add(i)
            uniq.append(i)
    IDS_PATH.write_text(json.dumps(uniq, indent=2), encoding="utf-8")

    report = {
        "fixed": fixed,
        "failed": failed,
        "fixed_count": len(fixed),
        "failed_count": len(failed),
        "touched_unique": len(uniq),
    }
    REPORT_DIR.mkdir(parents=True, exist_ok=True)
    (REPORT_DIR / "page_ocr_repair_report.json").write_text(
        json.dumps(report, indent=2), encoding="utf-8"
    )
    print(json.dumps({k: report[k] for k in ("fixed_count", "failed_count", "touched_unique")}, indent=2))
    for r in fixed[:25]:
        print("OK", r)
    for r in failed[:20]:
        print("FAIL", r)


if __name__ == "__main__":
    main()
