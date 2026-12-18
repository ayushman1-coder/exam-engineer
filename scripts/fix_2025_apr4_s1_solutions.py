#!/usr/bin/env python3
"""Sarthaks/ExamSIDE text+LaTeX solutions + scrubbed figure refresh for JEE Main 2025-04-04 S1.

Paper: jee-main-2025-4-apr-shift-1

- Solutions: typed text + LaTeX matched to Sarthaks eConnect / ExamSIDE (not OCR dumps).
- Figures: stem/option crops refreshed to scrubbed white-background v9 AcadXL extracts.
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
SOL_DATA = ROOT / "seed" / "reports" / "fix_2025_apr4_s1_solutions_data.json"
REPORT = ROOT / "seed" / "reports" / "fix_2025_apr4_s1_solutions.json"
URL_MAP = ROOT / "seed" / "reports" / "fix_2025_apr4_s1_sarthaks_urls.json"

PAPER = "jee-main-2025-4-apr-shift-1"
ASSET_DIR = f"assets/full_papers/2025/{PAPER}"

FIGURE_REPLACEMENTS: dict[str, str] = {
    f"{ASSET_DIR}/q11_stem_figure_v6.png": f"{ASSET_DIR}/q11_stem_figure_v9.png",
    f"{ASSET_DIR}/q11_stem_figure_v5.png": f"{ASSET_DIR}/q11_stem_figure_v9.png",
    f"{ASSET_DIR}/q11_stem_figure.png": f"{ASSET_DIR}/q11_stem_figure_v9.png",
    f"{ASSET_DIR}/q23_stem_figure_v6.png": f"{ASSET_DIR}/q23_stem_figure_v9.png",
    f"{ASSET_DIR}/q23_stem_figure_v5.png": f"{ASSET_DIR}/q23_stem_figure_v9.png",
    f"{ASSET_DIR}/q23_stem_figure.png": f"{ASSET_DIR}/q23_stem_figure_v9.png",
    f"{ASSET_DIR}/q24_stem_figure_v5.png": f"{ASSET_DIR}/q24_stem_figure_v9.png",
    f"{ASSET_DIR}/q24_stem_figure.png": f"{ASSET_DIR}/q24_stem_figure_v9.png",
    f"{ASSET_DIR}/q32_option_A_v6.png": f"{ASSET_DIR}/q32_option_A_v9.png",
    f"{ASSET_DIR}/q32_option_B_v6.png": f"{ASSET_DIR}/q32_option_B_v9.png",
    f"{ASSET_DIR}/q32_option_C_v6.png": f"{ASSET_DIR}/q32_option_C_v9.png",
    f"{ASSET_DIR}/q32_option_D_v6.png": f"{ASSET_DIR}/q32_option_D_v9.png",
    f"{ASSET_DIR}/q32_option_A_v5.png": f"{ASSET_DIR}/q32_option_A_v9.png",
    f"{ASSET_DIR}/q32_option_B_v5.png": f"{ASSET_DIR}/q32_option_B_v9.png",
    f"{ASSET_DIR}/q32_option_C_v5.png": f"{ASSET_DIR}/q32_option_C_v9.png",
    f"{ASSET_DIR}/q32_option_D_v5.png": f"{ASSET_DIR}/q32_option_D_v9.png",
    f"{ASSET_DIR}/q32_option_A.png": f"{ASSET_DIR}/q32_option_A_v9.png",
    f"{ASSET_DIR}/q32_option_B.png": f"{ASSET_DIR}/q32_option_B_v9.png",
    f"{ASSET_DIR}/q32_option_C.png": f"{ASSET_DIR}/q32_option_C_v9.png",
    f"{ASSET_DIR}/q32_option_D.png": f"{ASSET_DIR}/q32_option_D_v9.png",
    f"{ASSET_DIR}/q32_opt_a_v5.png": f"{ASSET_DIR}/q32_option_A_v9.png",
    f"{ASSET_DIR}/q32_opt_b_v5.png": f"{ASSET_DIR}/q32_option_B_v9.png",
    f"{ASSET_DIR}/q32_opt_c_v5.png": f"{ASSET_DIR}/q32_option_C_v9.png",
    f"{ASSET_DIR}/q32_opt_d_v5.png": f"{ASSET_DIR}/q32_option_D_v9.png",
    f"{ASSET_DIR}/q33_stem_figure_v5.png": f"{ASSET_DIR}/q33_stem_figure_v9.png",
    f"{ASSET_DIR}/q33_stem_figure.png": f"{ASSET_DIR}/q33_stem_figure_v9.png",
    f"{ASSET_DIR}/q41_stem_figure_v6.png": f"{ASSET_DIR}/q41_stem_figure_v9.png",
    f"{ASSET_DIR}/q41_stem_figure_v5.png": f"{ASSET_DIR}/q41_stem_figure_v9.png",
    f"{ASSET_DIR}/q41_stem_figure.png": f"{ASSET_DIR}/q41_stem_figure_v9.png",
    f"{ASSET_DIR}/q41_option_A_v6.png": f"{ASSET_DIR}/q41_option_A_v9.png",
    f"{ASSET_DIR}/q41_option_B_v6.png": f"{ASSET_DIR}/q41_option_B_v9.png",
    f"{ASSET_DIR}/q41_option_C_v6.png": f"{ASSET_DIR}/q41_option_C_v9.png",
    f"{ASSET_DIR}/q41_option_D_v6.png": f"{ASSET_DIR}/q41_option_D_v9.png",
    f"{ASSET_DIR}/q41_option_A_v5.png": f"{ASSET_DIR}/q41_option_A_v9.png",
    f"{ASSET_DIR}/q41_option_B_v5.png": f"{ASSET_DIR}/q41_option_B_v9.png",
    f"{ASSET_DIR}/q41_option_C_v5.png": f"{ASSET_DIR}/q41_option_C_v9.png",
    f"{ASSET_DIR}/q41_option_D_v5.png": f"{ASSET_DIR}/q41_option_D_v9.png",
    f"{ASSET_DIR}/q41_option_A.png": f"{ASSET_DIR}/q41_option_A_v9.png",
    f"{ASSET_DIR}/q41_option_B.png": f"{ASSET_DIR}/q41_option_B_v9.png",
    f"{ASSET_DIR}/q41_option_C.png": f"{ASSET_DIR}/q41_option_C_v9.png",
    f"{ASSET_DIR}/q41_option_D.png": f"{ASSET_DIR}/q41_option_D_v9.png",
    f"{ASSET_DIR}/q41_opt_a_v5.png": f"{ASSET_DIR}/q41_option_A_v9.png",
    f"{ASSET_DIR}/q41_opt_b_v5.png": f"{ASSET_DIR}/q41_option_B_v9.png",
    f"{ASSET_DIR}/q41_opt_c_v5.png": f"{ASSET_DIR}/q41_option_C_v9.png",
    f"{ASSET_DIR}/q41_opt_d_v5.png": f"{ASSET_DIR}/q41_option_D_v9.png",
    f"{ASSET_DIR}/q43_option_A_v5.png": f"{ASSET_DIR}/q43_option_A_v9.png",
    f"{ASSET_DIR}/q43_option_B_v5.png": f"{ASSET_DIR}/q43_option_B_v9.png",
    f"{ASSET_DIR}/q43_option_C_v5.png": f"{ASSET_DIR}/q43_option_C_v9.png",
    f"{ASSET_DIR}/q43_option_D_v5.png": f"{ASSET_DIR}/q43_option_D_v9.png",
    f"{ASSET_DIR}/q43_option_A.png": f"{ASSET_DIR}/q43_option_A_v9.png",
    f"{ASSET_DIR}/q43_option_B.png": f"{ASSET_DIR}/q43_option_B_v9.png",
    f"{ASSET_DIR}/q43_option_C.png": f"{ASSET_DIR}/q43_option_C_v9.png",
    f"{ASSET_DIR}/q43_option_D.png": f"{ASSET_DIR}/q43_option_D_v9.png",
    f"{ASSET_DIR}/q43_opt_a_v5.png": f"{ASSET_DIR}/q43_option_A_v9.png",
    f"{ASSET_DIR}/q43_opt_b_v5.png": f"{ASSET_DIR}/q43_option_B_v9.png",
    f"{ASSET_DIR}/q43_opt_c_v5.png": f"{ASSET_DIR}/q43_option_C_v9.png",
    f"{ASSET_DIR}/q43_opt_d_v5.png": f"{ASSET_DIR}/q43_option_D_v9.png",
    f"{ASSET_DIR}/q44_stem_figure_v5.png": f"{ASSET_DIR}/q44_stem_figure_v9.png",
    f"{ASSET_DIR}/q44_stem_figure.png": f"{ASSET_DIR}/q44_stem_figure_v9.png",
    f"{ASSET_DIR}/q44_stem_figure.jpg": f"{ASSET_DIR}/q44_stem_figure_v9.png",
    f"{ASSET_DIR}/q44_option_A_v5.png": f"{ASSET_DIR}/q44_option_A_v9.png",
    f"{ASSET_DIR}/q44_option_B_v5.png": f"{ASSET_DIR}/q44_option_B_v9.png",
    f"{ASSET_DIR}/q44_option_C_v5.png": f"{ASSET_DIR}/q44_option_C_v9.png",
    f"{ASSET_DIR}/q44_option_D_v5.png": f"{ASSET_DIR}/q44_option_D_v9.png",
    f"{ASSET_DIR}/q44_option_A.png": f"{ASSET_DIR}/q44_option_A_v9.png",
    f"{ASSET_DIR}/q44_option_B.png": f"{ASSET_DIR}/q44_option_B_v9.png",
    f"{ASSET_DIR}/q44_option_C.png": f"{ASSET_DIR}/q44_option_C_v9.png",
    f"{ASSET_DIR}/q44_option_D.png": f"{ASSET_DIR}/q44_option_D_v9.png",
    f"{ASSET_DIR}/q44_opt_a_v5.png": f"{ASSET_DIR}/q44_option_A_v9.png",
    f"{ASSET_DIR}/q44_opt_b_v5.png": f"{ASSET_DIR}/q44_option_B_v9.png",
    f"{ASSET_DIR}/q44_opt_c_v5.png": f"{ASSET_DIR}/q44_option_C_v9.png",
    f"{ASSET_DIR}/q44_opt_d_v5.png": f"{ASSET_DIR}/q44_option_D_v9.png",
}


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
    new = FIGURE_REPLACEMENTS.get(path)
    if new and new != path:
        return new, True
    return path, False


def rewrite_images(obj: dict) -> int:
    n = 0
    stem = obj.get("stem") or {}
    for im in stem.get("images") or []:
        if isinstance(im, dict):
            new, ch = rewrite_path(im.get("path"))
            if ch:
                im["path"] = new
                n += 1
    for opt in obj.get("options") or []:
        img = opt.get("image")
        if isinstance(img, dict):
            new, ch = rewrite_path(img.get("path"))
            if ch:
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
    # Only rewrite this paper's IDs; preserve unrelated overlay entries from other open PRs.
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
            "source": "sarthaks",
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
                "kind": "manual_apr4_s1_solutions",
                "note": "sarthaks/examside text+latex solution; figure scrub refresh where applicable",
                "sarthaks_url": urls.get(n),
            }
        )

    for q in overlay["questions"]:
        if not str(q.get("id", "")).startswith(f"{PAPER}:"):
            continue
        if q["id"] in touched:
            continue
        figure_replacements += rewrite_images(q)

    overlay["count"] = len(overlay["questions"])
    OVERLAY_PATH.write_text(json.dumps(overlay, ensure_ascii=False, separators=(",", ":")))

    upsert_ids(REPAIR_IDS, touched)
    upsert_ids(ALL_IDS, touched)

    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(
        json.dumps(
            {
                "paper": PAPER,
                "solutions_written": new_solutions,
                "figure_path_replacements": figure_replacements,
                "manual_ids": touched,
                "items": items,
                "notes": {
                    "solutions": "Sarthaks eConnect / ExamSIDE text+LaTeX (CF often blocks Sarthaks blob CDN)",
                    "figures": "v5/v6→v9 scrubbed AcadXL extracts on white page background",
                    "publish": "try publish-app; if blocked Merge then Republish",
                },
            },
            indent=2,
        )
        + "\n"
    )
    print(
        json.dumps(
            {
                "solutions_written": new_solutions,
                "figure_path_replacements": figure_replacements,
                "ids": len(touched),
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
