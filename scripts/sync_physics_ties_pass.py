#!/usr/bin/env python3
"""Second pass: sync exact/high Physics pairs that were left as ties when latex richness differs."""

from __future__ import annotations

import gzip
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

SCRIPTS = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPTS))

import audit_physics_cross_verify as audit  # noqa: E402
from sync_physics_cross_verify import (  # noqa: E402
    YEAR_SCOPE,
    choose_source,
    copy_content,
    latex_richness,
    load_bank,
    paper_year_for_qid,
    save_bank,
)

ROOT = Path(__file__).resolve().parents[1]
REPORT_DIR = ROOT / "seed" / "reports"
IDS_PATH = ROOT / "seed" / "physics-repair-ids.json"


def main():
    bank = load_bank()
    paper_by_id, by_date, _ = audit.build_paper_indexes(bank)

    existing = []
    if IDS_PATH.exists():
        existing = json.loads(IDS_PATH.read_text(encoding="utf-8"))

    chapter_writes = []
    paper_writes = []

    for ch in bank.get("chapters") or []:
        if not (
            str(ch.get("id", "")).startswith("physics:")
            or (ch.get("subject") or "").lower() == "physics"
        ):
            continue
        for cq in ch.get("questions") or []:
            match, score, stem_r, opt_r = audit.find_paper_match(
                cq, by_date, bank, paper_by_id
            )
            if not match:
                continue
            bucket = audit.confidence_bucket(score, stem_r, opt_r)
            if bucket not in ("exact", "high"):
                continue
            if audit.content_hash(cq) == audit.content_hash(match):
                continue

            prefer = choose_source(cq, match)
            if prefer == "tie":
                rc, rp = latex_richness(cq), latex_richness(match)
                if abs(rc - rp) >= 2:
                    prefer = "chapter" if rc > rp else "paper"
                else:
                    fc, fp = set(audit.defect_flags(cq)), set(audit.defect_flags(match))
                    # Prefer side that isn't incomplete matching / missing figure
                    score_c = len(fc)
                    score_p = len(fp)
                    if score_c != score_p:
                        prefer = "paper" if score_c > score_p else "chapter"
                    else:
                        continue

            if prefer == "paper":
                if copy_content(cq, match):
                    chapter_writes.append({"chapter_id": cq["id"], "from": match["id"]})
            elif prefer == "chapter":
                py = paper_year_for_qid(bank, match["id"])
                if py in YEAR_SCOPE and copy_content(match, cq):
                    paper_writes.append(
                        {"paper_id": match["id"], "from": cq["id"], "year": py}
                    )

    save_bank(bank)
    touched = existing[:]
    for row in chapter_writes:
        touched.append(row["chapter_id"])
    for row in paper_writes:
        touched.append(row["paper_id"])
    seen = set()
    uniq = []
    for i in touched:
        if i not in seen:
            seen.add(i)
            uniq.append(i)
    IDS_PATH.write_text(json.dumps(uniq, indent=2), encoding="utf-8")

    report = {
        "finished_at": datetime.now(timezone.utc).isoformat(),
        "chapter_writes": len(chapter_writes),
        "paper_writes": len(paper_writes),
        "samples_chapter": chapter_writes[:30],
        "samples_paper": paper_writes[:30],
        "touched_unique": len(uniq),
    }
    REPORT_DIR.mkdir(parents=True, exist_ok=True)
    (REPORT_DIR / "physics_ties_pass_report.json").write_text(
        json.dumps(report, indent=2), encoding="utf-8"
    )
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
