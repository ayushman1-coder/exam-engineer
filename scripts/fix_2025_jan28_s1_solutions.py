#!/usr/bin/env python3
"""ExamSIDE text+LaTeX solutions + scrubbed figure refresh for JEE Main 2025-01-28 S1.

Paper: jee-main-2025-28-jan-shift-1

- Solutions: typed text + LaTeX matched to ExamSIDE (Sarthaks blocked by Cloudflare).
- Figures: stem/option crops refreshed to scrubbed white-background v9 AcadXL assets.
"""

from __future__ import annotations

import gzip
import json
from copy import deepcopy
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BANK_PATH = ROOT / "seed" / "bank.json.gz"
OVERLAY_PATH = ROOT / "seed" / "repairs" / "all_subjects_changed_questions.json"
REPAIR_IDS = ROOT / "seed" / "repair-ids.json"
ALL_IDS = ROOT / "seed" / "all-subjects-repair-ids.json"
SOL_DATA = ROOT / "seed" / "reports" / "fix_2025_jan28_s1_solutions_data.json"
REPORT = ROOT / "seed" / "reports" / "fix_2025_jan28_s1_solutions.json"
URL_MAP = ROOT / "seed" / "reports" / "fix_2025_jan28_s1_sarthaks_urls.json"

PAPER = "jee-main-2025-28-jan-shift-1"
ASSET_DIR = f"assets/full_papers/2025/{PAPER}"

FIGURE_REPLACEMENTS: dict[str, str] = {
    "assets/chapters/chemistry/haloalkanes-and-haloarenes/q169_option_A_v5.png": "assets/chapters/chemistry/haloalkanes-and-haloarenes/q169_option_A_v9.png",
    "assets/chapters/chemistry/haloalkanes-and-haloarenes/q169_option_B_v5.png": "assets/chapters/chemistry/haloalkanes-and-haloarenes/q169_option_B_v9.png",
    "assets/chapters/chemistry/haloalkanes-and-haloarenes/q169_option_C_v5.png": "assets/chapters/chemistry/haloalkanes-and-haloarenes/q169_option_C_v9.png",
    "assets/chapters/chemistry/haloalkanes-and-haloarenes/q169_option_D_v5.png": "assets/chapters/chemistry/haloalkanes-and-haloarenes/q169_option_D_v9.png",
    "assets/chapters/mathematics/functions/q182_stem_figure_v5.png": "assets/chapters/mathematics/functions/q182_stem_figure_v9.png",
    "assets/chapters/mathematics/functions/q182_stem_figure.png": "assets/chapters/mathematics/functions/q182_stem_figure_v9.png",
    "assets/chapters/mathematics/continuity-and-differentiability/q138_stem_figure_v5.png": "assets/chapters/mathematics/continuity-and-differentiability/q138_stem_figure_v9.png",
    "assets/chapters/mathematics/continuity-and-differentiability/q138_stem_figure.png": "assets/chapters/mathematics/continuity-and-differentiability/q138_stem_figure_v9.png",
}

for stem in [
    "q01_stem_figure",
    "q03_stem_figure",
    "q09_stem_figure",
    "q11_stem_figure",
    "q12_stem_figure",
    "q16_stem_figure",
    "q20_stem_figure",
    "q34_stem_figure",
    "q40_stem_figure",
    "q41_stem_figure",
    "q42_stem_figure",
    "q44_stem_figure",
    "q49_stem_figure",
    "q50_stem_figure",
]:
    v9 = f"{ASSET_DIR}/{stem}_v9.png"
    FIGURE_REPLACEMENTS[f"{ASSET_DIR}/{stem}_v5.png"] = v9
    FIGURE_REPLACEMENTS[f"{ASSET_DIR}/{stem}.png"] = v9
    FIGURE_REPLACEMENTS[f"{ASSET_DIR}/{stem}.jpg"] = v9

for qn, labs in [
    (7, list("ABCD")),
    (20, list("ABCD")),
    (42, list("ABCD")),
]:
    for lab in labs:
        v9 = f"{ASSET_DIR}/q{qn:02d}_option_{lab}_v9.png"
        FIGURE_REPLACEMENTS[f"{ASSET_DIR}/q{qn:02d}_option_{lab}_v5.png"] = v9
        FIGURE_REPLACEMENTS[f"{ASSET_DIR}/q{qn:02d}_option_{lab}.png"] = v9
        FIGURE_REPLACEMENTS[f"{ASSET_DIR}/q{qn:02d}_option_{lab}.jpg"] = v9
        FIGURE_REPLACEMENTS[f"{ASSET_DIR}/q{qn:02d}_opt_{lab.lower()}_v5.png"] = v9
        FIGURE_REPLACEMENTS[f"{ASSET_DIR}/q{qn:02d}_opt_{lab.lower()}.png"] = v9


def upsert_ids(path: Path, ids: list[str]) -> None:
    existing = json.loads(path.read_text()) if path.exists() else []
    seen = set(existing)
    for i in ids:
        if i not in seen:
            existing.append(i)
            seen.add(i)
    path.write_text(json.dumps(existing, indent=2) + "\n")


def qid(n: int) -> str:
    return f"{PAPER}:q{n:02d}"


def rewrite_path(path: str | None) -> tuple[str | None, bool]:
    if not path:
        return path, False
    if path in FIGURE_REPLACEMENTS:
        new = FIGURE_REPLACEMENTS[path]
        if new != path:
            return new, True
    return path, False


def rewrite_images(obj: dict) -> int:
    n = 0
    stem = obj.get("stem") or {}
    images = stem.get("images") or []
    kept = []
    for im in images:
        if isinstance(im, dict):
            new, ch = rewrite_path(im.get("path"))
            if ch:
                n += 1
                if new is None:
                    continue
                im = dict(im)
                im["path"] = new
            kept.append(im)
        else:
            kept.append(im)
    if kept != images:
        stem = dict(stem)
        stem["images"] = kept
        obj["stem"] = stem
    for opt in obj.get("options") or []:
        img = opt.get("image")
        if isinstance(img, dict):
            new, ch = rewrite_path(img.get("path"))
            if ch:
                if new is None:
                    opt["image"] = None
                else:
                    img["path"] = new
                n += 1
        elif isinstance(img, str):
            new, ch = rewrite_path(img)
            if ch:
                opt["image"] = new
                n += 1
    return n


def base_question(paper_q: dict, n: int) -> dict:
    q = deepcopy(paper_q)
    q["id"] = qid(n)
    return q


def main() -> None:
    sols = {int(k): v for k, v in json.loads(SOL_DATA.read_text()).items()}
    urls = {}
    if URL_MAP.exists():
        raw = json.loads(URL_MAP.read_text())
        urls = {int(k): (v.get("url") if isinstance(v, dict) else v) for k, v in raw.items()}

    with gzip.open(BANK_PATH, "rt", encoding="utf-8") as f:
        bank = json.load(f)
    paper = next(p for p in bank["papers"] if p["id"] == PAPER)
    by_no = {q["q_no"]: q for q in paper["questions"]}

    overlay = json.loads(OVERLAY_PATH.read_text()) if OVERLAY_PATH.exists() else {"questions": []}
    by_id = {q["id"]: i for i, q in enumerate(overlay.get("questions") or [])}

    new_solutions = 0
    figure_replacements = 0
    touched: list[str] = []
    items: list[dict] = []

    for n in range(1, 76):
        identity = qid(n)
        if n not in by_no:
            continue
        if identity in by_id:
            q = deepcopy(overlay["questions"][by_id[identity]])
        else:
            q = base_question(by_no[n], n)

        q["id"] = identity
        q["q_no"] = n

        latex = sols.get(n)
        if not latex:
            raise SystemExit(f"missing solution for q{n:02d}")

        prev = ((q.get("solution") or {}).get("latex") or "").strip()
        q["solution"] = {
            "latex": latex.strip(),
            "status": "ready",
            "images": [],
            "source": "examside",
            "sarthaks_url": urls.get(n),
        }
        if prev != latex.strip():
            new_solutions += 1

        figure_replacements += rewrite_images(q)

        if identity in by_id:
            overlay["questions"][by_id[identity]] = q
        else:
            overlay["questions"].append(q)
            by_id[identity] = len(overlay["questions"]) - 1

        touched.append(identity)
        items.append(
            {
                "id": identity,
                "q_no": n,
                "subject": q.get("subject"),
                "answer": q.get("answer"),
                "solution_preview": latex.strip()[:160],
                "figures": [
                    im.get("path")
                    for im in ((q.get("stem") or {}).get("images") or [])
                    if isinstance(im, dict)
                ]
                + [
                    (o.get("image") or {}).get("path")
                    if isinstance(o.get("image"), dict)
                    else o.get("image")
                    for o in (q.get("options") or [])
                    if o.get("image")
                ],
            }
        )

    overlay["count"] = len(overlay["questions"])
    OVERLAY_PATH.write_text(json.dumps(overlay, ensure_ascii=False, indent=2) + "\n")
    upsert_ids(REPAIR_IDS, touched)
    upsert_ids(ALL_IDS, touched)

    report = {
        "paper": PAPER,
        "new_or_changed_solutions": new_solutions,
        "figure_path_rewrites": figure_replacements,
        "touched": len(touched),
        "items": items,
    }
    REPORT.write_text(json.dumps(report, indent=2) + "\n")
    print(
        json.dumps(
            {
                k: report[k]
                for k in (
                    "paper",
                    "new_or_changed_solutions",
                    "figure_path_rewrites",
                    "touched",
                )
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
