#!/usr/bin/env python3
"""Sync already-fixed 2026 Apr paper questions into publish overlay + assets."""

from __future__ import annotations

import gzip
import json
import shutil
import tarfile
from copy import deepcopy
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BANK_PATH = ROOT / "seed" / "bank.json.gz"
OVERLAY_PATH = ROOT / "seed" / "repairs" / "all_subjects_changed_questions.json"
REPAIR_IDS = ROOT / "seed" / "repair-ids.json"
ALL_IDS = ROOT / "seed" / "all-subjects-repair-ids.json"
CRITICAL_TAR = ROOT / "seed" / "assets-critical.tar.gz"
REPORT = ROOT / "seed" / "reports" / "fix_2026_apr_papers.json"
PUBLIC = ROOT / "public"

PAPER_IDS = {
    "jee-main-2026-02-april-shift-2": [44, 57, 73],
    "jee-main-2026-04-april-shift-1": [34, 61, 60],
    "jee-main-2026-04-april-shift-2": [
        11, 14, 16, 18, 20, 27, 28, 29, 30, 31, 37, 38, 39, 40, 41, 42, 44, 50,
        54, 60, 55, 56, 68, 70, 73, 74, 64,
    ],
}

CHAPTER_PEERS = {
    "jee-main-2026-02-april-shift-2:q44": "chemistry:biomolecules:q207",
    "jee-main-2026-02-april-shift-2:q57": "mathematics:trigonometric-ratios-identities:q065",
    "jee-main-2026-02-april-shift-2:q73": "mathematics:matrices:q173",
    "jee-main-2026-04-april-shift-1:q34": "chemistry:hydrocarbons:q231",
    "jee-main-2026-04-april-shift-1:q60": "mathematics:determinants:q237",
    "jee-main-2026-04-april-shift-1:q61": "mathematics:matrices:q174",
    "jee-main-2026-04-april-shift-2:q11": "physics:electrostatics:q295",
    "jee-main-2026-04-april-shift-2:q16": "physics:wave-optics:q185",
    "jee-main-2026-04-april-shift-2:q20": "physics:semiconductors:q246",
    "jee-main-2026-04-april-shift-2:q27": "chemistry:structure-of-atom:q215",
    "jee-main-2026-04-april-shift-2:q28": "chemistry:classification-of-elements-and-periodicity-in-properties:q187",
    "jee-main-2026-04-april-shift-2:q30": "chemistry:chemical-bonding-and-molecular-structure:q308",
    "jee-main-2026-04-april-shift-2:q31": "chemistry:ionic-equilibrium:q156",
    "jee-main-2026-04-april-shift-2:q37": "chemistry:d-and-f-block-elements:q259",
    "jee-main-2026-04-april-shift-2:q38": "chemistry:d-and-f-block-elements:q260",
    "jee-main-2026-04-april-shift-2:q40": "chemistry:haloalkanes-and-haloarenes:q189",
    "jee-main-2026-04-april-shift-2:q41": "chemistry:alcohols-phenols-and-ethers:q183",
    "jee-main-2026-04-april-shift-2:q42": "chemistry:carboxylic-acid-derivatives:q076",
    "jee-main-2026-04-april-shift-2:q44": "chemistry:biomolecules:q210",
    "jee-main-2026-04-april-shift-2:q50": "chemistry:chemical-kinetics:q229",
    "jee-main-2026-04-april-shift-2:q54": "mathematics:permutation-combination:q215",
    "jee-main-2026-04-april-shift-2:q56": "mathematics:binomial-theorem:q255",
    "jee-main-2026-04-april-shift-2:q60": "mathematics:matrices:q175",
    "jee-main-2026-04-april-shift-2:q73": "mathematics:continuity-and-differentiability:q154",
}

NEEDED_ASSETS = [
    "assets/full_papers/2026/jee-main-2026-04-april-shift-1/q34_opt_a.png",
    "assets/full_papers/2026/jee-main-2026-04-april-shift-1/q34_opt_b.png",
    "assets/full_papers/2026/jee-main-2026-04-april-shift-1/q34_opt_c.png",
    "assets/full_papers/2026/jee-main-2026-04-april-shift-1/q34_opt_d.png",
    "assets/full_papers/2026/jee-main-2026-04-april-shift-2/q30_option_A.png",
    "assets/full_papers/2026/jee-main-2026-04-april-shift-2/q30_option_B.png",
    "assets/full_papers/2026/jee-main-2026-04-april-shift-2/q30_option_C.png",
    "assets/full_papers/2026/jee-main-2026-04-april-shift-2/q30_option_D.png",
    "assets/full_papers/2026/jee-main-2026-04-april-shift-2/q42_stem_figure.png",
    "assets/full_papers/2026/jee-main-2026-04-april-shift-2/q44_option_A.jpg",
    "assets/full_papers/2026/jee-main-2026-04-april-shift-2/q44_option_B.jpg",
    "assets/full_papers/2026/jee-main-2026-04-april-shift-2/q44_option_C.jpg",
    "assets/full_papers/2026/jee-main-2026-04-april-shift-2/q44_option_D.jpg",
]

ASSET_SOURCES = [
    PUBLIC,
    Path("/agent/repos/pyq-master/public"),
    Path("/opt/cursor/artifacts/jee-acadxl"),
]


def find_asset(rel: str) -> Path | None:
    for root in ASSET_SOURCES:
        p = root / rel
        if p.exists():
            return p
        alt_ext = ".jpg" if rel.endswith(".png") else ".png"
        alt = root / str(Path(rel).with_suffix(alt_ext))
        if alt.exists():
            return alt
    return None


def upsert_ids(path: Path, ids: list[str]) -> None:
    existing = json.loads(path.read_text()) if path.exists() else []
    seen = set(existing)
    for i in ids:
        if i not in seen:
            existing.append(i)
            seen.add(i)
    path.write_text(json.dumps(existing, indent=2) + "\n")


def stage_assets() -> list[str]:
    staged = []
    for rel in NEEDED_ASSETS:
        src = find_asset(rel)
        if not src:
            print("WARN missing", rel)
            continue
        dest = PUBLIC / rel
        if src.suffix.lower() != Path(rel).suffix.lower():
            dest = PUBLIC / str(Path(rel).with_suffix(src.suffix))
        dest.parent.mkdir(parents=True, exist_ok=True)
        if src.resolve() != dest.resolve():
            shutil.copy2(src, dest)
        staged.append(str(dest.relative_to(PUBLIC)))
    return staged


def rebuild_critical_tar(extra_rels: list[str]) -> None:
    tmp_dir = ROOT / "seed" / "_critical_rebuild"
    if tmp_dir.exists():
        shutil.rmtree(tmp_dir)
    tmp_dir.mkdir(parents=True)
    with tarfile.open(CRITICAL_TAR, "r:gz") as tf:
        tf.extractall(tmp_dir)
    for rel in extra_rels:
        src = PUBLIC / rel
        if not src.exists():
            continue
        dest = tmp_dir / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        if src.resolve() != dest.resolve():
            shutil.copy2(src, dest)
    out = CRITICAL_TAR.with_suffix(".gz.tmp")
    with tarfile.open(out, "w:gz") as tf:
        assets_root = tmp_dir / "assets"
        for path in sorted(assets_root.rglob("*")):
            if path.is_file():
                tf.add(path, arcname=str(path.relative_to(tmp_dir)))
    out.replace(CRITICAL_TAR)
    shutil.rmtree(tmp_dir)
    print(f"critical tar {CRITICAL_TAR.stat().st_size/1e6:.1f} MB")


def main() -> None:
    with gzip.open(BANK_PATH, "rt", encoding="utf-8") as f:
        bank = json.load(f)
    papers = {p["id"]: p for p in bank["papers"]}
    chapters = {}
    for ch in bank["chapters"]:
        for q in ch.get("questions") or []:
            chapters[q["id"]] = q

    payload = []
    items = []
    for pid, nos in PAPER_IDS.items():
        paper = papers[pid]
        by_no = {q["q_no"]: q for q in paper["questions"]}
        for n in nos:
            q = by_no[n]
            qid = f"{pid}:q{n}"
            q = deepcopy(q)
            q["id"] = qid
            stem = (q.get("stem") or {}).get("latex") or ""
            if "\u200b" in stem or "[table:" in stem or "1 ​ =" in stem:
                raise SystemExit(f"bank still broken for {qid}: {stem[:120]!r}")
            payload.append(q)
            peer = CHAPTER_PEERS.get(qid)
            if peer and peer in chapters:
                cq = deepcopy(chapters[peer])
                cq["stem"] = deepcopy(q["stem"])
                cq["options"] = deepcopy(q["options"])
                cq["answer"] = deepcopy(q["answer"])
                cq["id"] = peer
                chapters[peer]["stem"] = deepcopy(q["stem"])
                chapters[peer]["options"] = deepcopy(q["options"])
                chapters[peer]["answer"] = deepcopy(q["answer"])
                payload.append(cq)
            items.append({"id": qid, "peer": peer, "stem": stem[:100]})

    tmp = BANK_PATH.with_suffix(".gz.tmp")
    with gzip.open(tmp, "wt", encoding="utf-8") as f:
        json.dump(bank, f, ensure_ascii=False, separators=(",", ":"))
    tmp.replace(BANK_PATH)

    overlay = json.loads(OVERLAY_PATH.read_text())
    by_id = {q["id"]: i for i, q in enumerate(overlay.get("questions") or [])}
    for q in payload:
        if q["id"] in by_id:
            overlay["questions"][by_id[q["id"]]] = q
        else:
            overlay["questions"].append(q)
            by_id[q["id"]] = len(overlay["questions"]) - 1
    overlay["count"] = len(overlay["questions"])
    OVERLAY_PATH.write_text(json.dumps(overlay, ensure_ascii=False, separators=(",", ":")))

    ids = sorted({q["id"] for q in payload})
    upsert_ids(REPAIR_IDS, ids)
    upsert_ids(ALL_IDS, ids)

    staged = stage_assets()
    rebuild_critical_tar(staged)

    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(
        json.dumps(
            {
                "papers": list(PAPER_IDS),
                "fixed_count": sum(len(v) for v in PAPER_IDS.values()),
                "overlay_upserts": len(payload),
                "assets_added": staged,
                "items": items,
            },
            indent=2,
        )
        + "\n"
    )
    print(json.dumps({"fixed": sum(len(v) for v in PAPER_IDS.values()), "overlay": len(payload), "assets": len(staged)}))


if __name__ == "__main__":
    main()
