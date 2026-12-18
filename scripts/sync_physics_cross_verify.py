#!/usr/bin/env python3
"""
Bidirectional Physics sync between chapter-wise and year-wise records.

Rules:
  - Subject: physics only
  - Chapter-wise: all years may be updated
  - Year/paper section: ONLY questions belonging to papers with year in {2024,2025,2026}
  - Auto-sync only exact/high-confidence matches
  - Prefer higher quality() side; on tie with formatting-only diffs, prefer the side
    with more LaTeX delimiters / figures that exist on disk
  - Never guess math; never touch chemistry/mathematics
  - Does NOT publish

Writes:
  - seed/bank.json.gz (updated)
  - seed/reports/physics_sync_report.json
  - seed/physics-repair-ids.json (touched ids for later live upsert)
  - seed/backups/physics_bank_before_sync.json.gz (full bank backup)
"""

from __future__ import annotations

import gzip
import json
import re
import shutil
from copy import deepcopy
from datetime import datetime, timezone
from difflib import SequenceMatcher
import sys
from pathlib import Path

SCRIPTS = Path(__file__).resolve().parent
if str(SCRIPTS) not in sys.path:
    sys.path.insert(0, str(SCRIPTS))

# Reuse audit helpers
import audit_physics_cross_verify as audit  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
BANK_PATH = ROOT / "seed" / "bank.json.gz"
REPORT_DIR = ROOT / "seed" / "reports"
BACKUP_DIR = ROOT / "seed" / "backups"
IDS_PATH = ROOT / "seed" / "physics-repair-ids.json"
YEAR_SCOPE = {2024, 2025, 2026}


def load_bank() -> dict:
    with gzip.open(BANK_PATH, "rt", encoding="utf-8") as f:
        return json.load(f)


def save_bank(bank: dict) -> None:
    tmp = BANK_PATH.with_suffix(".gz.tmp")
    with gzip.open(tmp, "wt", encoding="utf-8") as f:
        json.dump(bank, f, ensure_ascii=False, separators=(",", ":"))
    tmp.replace(BANK_PATH)


def latex_richness(q: dict) -> int:
    stem = audit.stem_latex(q)
    n = stem.count("$") + stem.count("\\frac") + stem.count("\\mathrm") + stem.count("\\vec")
    for o in q.get("options") or []:
        t = (o.get("latex") or "")
        n += t.count("$") + t.count("\\frac") + t.count("\\mathrm")
    return n


def choose_source(chapter_q: dict, paper_q: dict) -> str:
    qc, qp = audit.quality(chapter_q), audit.quality(paper_q)
    if qc > qp + 0.4:
        return "chapter"
    if qp > qc + 0.4:
        return "paper"
    # tie-break: richer latex, then more existing images
    rc, rp = latex_richness(chapter_q), latex_richness(paper_q)
    if rc != rp:
        return "chapter" if rc > rp else "paper"
    ic = sum(1 for i in audit.stem_images(chapter_q) if audit.asset_exists(i))
    ip = sum(1 for i in audit.stem_images(paper_q) if audit.asset_exists(i))
    if ic != ip:
        return "chapter" if ic > ip else "paper"
    return "tie"


def copy_content(dst: dict, src: dict) -> bool:
    """Copy stem latex/images + options (+ answer if dst missing) from src → dst. Keep dst id/meta."""
    before = json.dumps(
        {"s": dst.get("stem"), "o": dst.get("options"), "a": dst.get("answer")},
        sort_keys=True,
    )
    pstem = src.get("stem") or {}
    cstem = deepcopy(dst.get("stem") or {})
    if (pstem.get("latex") or "").strip():
        cstem["latex"] = pstem["latex"]
    pimgs = list(pstem.get("images") or [])
    cimgs = list(cstem.get("images") or [])
    # Prefer src images when they exist on disk; else keep dst
    src_imgs_ok = [i for i in pimgs if audit.asset_exists(i)]
    dst_imgs_ok = [i for i in cimgs if audit.asset_exists(i)]
    if src_imgs_ok and (
        not dst_imgs_ok
        or sum(audit.image_bytes(i) or 0 for i in src_imgs_ok)
        >= sum(audit.image_bytes(i) or 0 for i in dst_imgs_ok)
    ):
        cstem["images"] = deepcopy(pimgs)
    elif src_imgs_ok and not cimgs:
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
                # Drop redundant OCR option image when clean latex exists
                if (
                    po.get("image") is None
                    and co.get("image")
                    and (pl.startswith("$") or "\\mathrm" in pl or len(pl) <= 48)
                ):
                    co["image"] = None
            if po.get("image") and audit.asset_exists(po.get("image")):
                if not pl:
                    co["image"] = deepcopy(po["image"])
                    if not cl or audit.OCR_JUNK.search(cl) or (
                        " " in cl and not cl.startswith("$")
                    ):
                        co["latex"] = ""
                elif not pl.startswith("$") and len(pl) < 8:
                    co["image"] = deepcopy(po["image"])
            new_opts.append(co)
        dst["options"] = new_opts

    # Answer: fill if destination missing; if both present and differ, keep dest
    # unless dest empty.
    sans = src.get("answer") or {}
    dans = deepcopy(dst.get("answer") or {})
    if sans:
        if not dans.get("correct_option") and sans.get("correct_option"):
            dans["correct_option"] = sans["correct_option"]
        if dans.get("correct_value") is None and sans.get("correct_value") is not None:
            dans["correct_value"] = sans["correct_value"]
        dst["answer"] = dans

    # Solution: copy if dest empty and src has latex
    ssol = src.get("solution") or {}
    dsol = dst.get("solution") or {}
    if isinstance(ssol, dict) and (ssol.get("latex") or "").strip():
        if not isinstance(dsol, dict) or not (dsol.get("latex") or "").strip():
            dst["solution"] = deepcopy(ssol)

    after = json.dumps(
        {"s": dst.get("stem"), "o": dst.get("options"), "a": dst.get("answer")},
        sort_keys=True,
    )
    return before != after


def paper_year_for_qid(bank: dict, qid: str) -> int | None:
    for paper in bank.get("papers") or []:
        for q in paper.get("questions") or []:
            if q.get("id") == qid:
                return paper.get("year")
    return None


def main():
    REPORT_DIR.mkdir(parents=True, exist_ok=True)
    BACKUP_DIR.mkdir(parents=True, exist_ok=True)

    # Full bank backup before mutation
    backup_path = BACKUP_DIR / "physics_bank_before_sync.json.gz"
    if not backup_path.exists():
        shutil.copy2(BANK_PATH, backup_path)

    bank = load_bank()
    paper_by_id, by_date, _year_papers = audit.build_paper_indexes(bank)

    # Index mutable paper questions by id (physics only)
    paper_q_refs = {}
    for paper in bank.get("papers") or []:
        for q in paper.get("questions") or []:
            if q.get("subject") == "physics":
                paper_q_refs[q["id"]] = (paper, q)

    chapter_q_refs = {}
    for ch in bank.get("chapters") or []:
        if not (
            str(ch.get("id", "")).startswith("physics:")
            or (ch.get("subject") or "").lower() == "physics"
        ):
            continue
        for q in ch.get("questions") or []:
            chapter_q_refs[q["id"]] = (ch, q)

    log = {
        "started_at": datetime.now(timezone.utc).isoformat(),
        "chapter_updated": [],
        "paper_updated": [],
        "ties_skipped": [],
        "possible_skipped": [],
        "matching_type_synced": [],
        "stats": {
            "pairs_considered": 0,
            "chapter_writes": 0,
            "paper_writes": 0,
            "ties": 0,
            "skipped_out_of_year_paper_write": 0,
            "no_change": 0,
        },
    }

    for cid, (ch, cq) in chapter_q_refs.items():
        match, score, stem_r, opt_r = audit.find_paper_match(
            cq, by_date, bank, paper_by_id
        )
        if not match:
            continue
        bucket = audit.confidence_bucket(score, stem_r, opt_r)
        if bucket not in ("exact", "high"):
            if bucket == "possible":
                log["possible_skipped"].append(
                    {"chapter_id": cid, "paper_id": match["id"], "score": round(score, 3)}
                )
            continue

        log["stats"]["pairs_considered"] += 1
        if audit.content_hash(cq) == audit.content_hash(match):
            log["stats"]["no_change"] += 1
            continue

        prefer = choose_source(cq, match)
        flags = set(audit.defect_flags(cq)) | set(audit.defect_flags(match))
        is_matching = "matching_type" in flags

        if prefer == "tie":
            # Still sync if one side has defects the other lacks
            fc, fp = set(audit.defect_flags(cq)), set(audit.defect_flags(match))
            if fc - fp and not (fp - fc):
                prefer = "paper"
            elif fp - fc and not (fc - fp):
                prefer = "chapter"
            else:
                log["ties_skipped"].append(
                    {
                        "chapter_id": cid,
                        "paper_id": match["id"],
                        "score": round(score, 3),
                        "flags_c": sorted(fc),
                        "flags_p": sorted(fp),
                    }
                )
                log["stats"]["ties"] += 1
                continue

        changed_c = changed_p = False
        if prefer == "paper":
            changed_c = copy_content(cq, match)
            if changed_c:
                log["stats"]["chapter_writes"] += 1
                log["chapter_updated"].append(
                    {
                        "chapter_id": cid,
                        "from_paper": match["id"],
                        "confidence": bucket,
                        "score": round(score, 3),
                    }
                )
        elif prefer == "chapter":
            # Update chapter is no-op source; update paper only if in year scope
            py = paper_year_for_qid(bank, match["id"])
            if py in YEAR_SCOPE:
                # match is the live object in bank
                changed_p = copy_content(match, cq)
                if changed_p:
                    log["stats"]["paper_writes"] += 1
                    log["paper_updated"].append(
                        {
                            "paper_id": match["id"],
                            "from_chapter": cid,
                            "year": py,
                            "confidence": bucket,
                            "score": round(score, 3),
                        }
                    )
            else:
                log["stats"]["skipped_out_of_year_paper_write"] += 1
                # Still: if chapter is worse somehow we already chose chapter as source
                # meaning chapter is better — paper older than 2024 left untouched by design.

        if is_matching and (changed_c or changed_p):
            log["matching_type_synced"].append(
                {"chapter_id": cid, "paper_id": match["id"], "prefer": prefer}
            )

    touched = []
    for row in log["chapter_updated"]:
        touched.append(row["chapter_id"])
    for row in log["paper_updated"]:
        touched.append(row["paper_id"])
    # unique
    seen = set()
    uniq = []
    for i in touched:
        if i not in seen:
            seen.add(i)
            uniq.append(i)

    save_bank(bank)
    IDS_PATH.write_text(json.dumps(uniq, indent=2), encoding="utf-8")

    # Trim huge possible list in report
    log["possible_skipped"] = log["possible_skipped"][:100]
    log["ties_skipped"] = log["ties_skipped"][:100]
    log["finished_at"] = datetime.now(timezone.utc).isoformat()
    log["touched_unique"] = len(uniq)
    (REPORT_DIR / "physics_sync_report.json").write_text(
        json.dumps(log, indent=2), encoding="utf-8"
    )

    # Short markdown
    md = []
    md.append("# Physics Cross-Sync Report\n\n")
    md.append(f"- Pairs considered (exact/high, content differed): **{log['stats']['pairs_considered']}**\n")
    md.append(f"- Chapter records updated: **{log['stats']['chapter_writes']}**\n")
    md.append(f"- Year-paper records updated (2024–2026 only): **{log['stats']['paper_writes']}**\n")
    md.append(f"- Ties left untouched: **{log['stats']['ties']}**\n")
    md.append(
        f"- Skipped paper writes (pre-2024 paper peer): **{log['stats']['skipped_out_of_year_paper_write']}**\n"
    )
    md.append(f"- Matching-type questions synced: **{len(log['matching_type_synced'])}**\n")
    md.append(f"- Unique ids touched: **{len(uniq)}**\n")
    md.append("\n**Not published.** Awaiting approval.\n")
    (REPORT_DIR / "physics_sync_summary.md").write_text("".join(md), encoding="utf-8")
    print("".join(md))


if __name__ == "__main__":
    main()
