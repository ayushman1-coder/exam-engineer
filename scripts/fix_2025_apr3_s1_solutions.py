#!/usr/bin/env python3
"""Sarthaks text+LaTeX solutions + scrubbed figure refresh for JEE Main 2025-04-03 S1.

Paper: jee-main-2025-3-apr-shift-1

- Solutions: typed text + LaTeX from Sarthaks eConnect (not OCR/screenshots).
- Figures: remaining v5 stem/option crops refreshed to scrubbed v9 AcadXL extracts
  on white page background (CF often blocks Sarthaks blob CDN).

Data: seed/reports/fix_2025_apr3_s1_solutions_data.json
"""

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
SOL_DATA = ROOT / "seed" / "reports" / "fix_2025_apr3_s1_solutions_data.json"
REPORT = ROOT / "seed" / "reports" / "fix_2025_apr3_s1_solutions.json"
URL_MAP = Path("/tmp/apr3s1-sols/url_map.json")

PAPER = "jee-main-2025-3-apr-shift-1"
ASSET_DIR = f"assets/full_papers/2025/{PAPER}"

# Bump remaining v5 figure refs to scrubbed v9 assets.
FIGURE_REPLACEMENTS: dict[str, str] = {
    f"{ASSET_DIR}/q04_option_A_v5.png": f"{ASSET_DIR}/q04_option_A_v9.png",
    f"{ASSET_DIR}/q04_option_B_v5.png": f"{ASSET_DIR}/q04_option_B_v9.png",
    f"{ASSET_DIR}/q04_option_C_v5.png": f"{ASSET_DIR}/q04_option_C_v9.png",
    f"{ASSET_DIR}/q04_option_D_v5.png": f"{ASSET_DIR}/q04_option_D_v9.png",
    f"{ASSET_DIR}/q05_stem_figure_v5.png": f"{ASSET_DIR}/q05_stem_figure_v9.png",
    f"{ASSET_DIR}/q07_stem_figure_v5.png": f"{ASSET_DIR}/q07_stem_figure_v9.png",
    f"{ASSET_DIR}/q11_stem_figure_v5.png": f"{ASSET_DIR}/q11_stem_figure_v9.png",
    f"{ASSET_DIR}/q20_option_A_v5.png": f"{ASSET_DIR}/q20_option_A_v9.png",
    f"{ASSET_DIR}/q20_option_B_v5.png": f"{ASSET_DIR}/q20_option_B_v9.png",
    f"{ASSET_DIR}/q20_option_C_v5.png": f"{ASSET_DIR}/q20_option_C_v9.png",
    f"{ASSET_DIR}/q20_option_D_v5.png": f"{ASSET_DIR}/q20_option_D_v9.png",
    f"{ASSET_DIR}/q29_stem_figure_v5.png": f"{ASSET_DIR}/q29_stem_figure_v9.png",
    f"{ASSET_DIR}/q32_stem_figure_v5.png": f"{ASSET_DIR}/q32_stem_figure_v9.png",
    f"{ASSET_DIR}/q33_option_A_v5.png": f"{ASSET_DIR}/q33_option_A_v9.png",
    f"{ASSET_DIR}/q33_option_B_v5.png": f"{ASSET_DIR}/q33_option_B_v9.png",
    f"{ASSET_DIR}/q33_option_C_v5.png": f"{ASSET_DIR}/q33_option_C_v9.png",
    f"{ASSET_DIR}/q33_option_D_v5.png": f"{ASSET_DIR}/q33_option_D_v9.png",
    f"{ASSET_DIR}/q43_option_A_v5.png": f"{ASSET_DIR}/q43_option_A_v9.png",
    f"{ASSET_DIR}/q43_option_B_v5.png": f"{ASSET_DIR}/q43_option_B_v9.png",
    f"{ASSET_DIR}/q43_option_C_v5.png": f"{ASSET_DIR}/q43_option_C_v9.png",
    f"{ASSET_DIR}/q43_option_D_v5.png": f"{ASSET_DIR}/q43_option_D_v9.png",
}

# Also rewrite short names used in some overlays
FIGURE_REPLACEMENTS.update(
    {
        f"{ASSET_DIR}/q04_opt_a_v5.png": f"{ASSET_DIR}/q04_option_A_v9.png",
        f"{ASSET_DIR}/q04_opt_b_v5.png": f"{ASSET_DIR}/q04_option_B_v9.png",
        f"{ASSET_DIR}/q04_opt_c_v5.png": f"{ASSET_DIR}/q04_option_C_v9.png",
        f"{ASSET_DIR}/q04_opt_d_v5.png": f"{ASSET_DIR}/q04_option_D_v9.png",
        f"{ASSET_DIR}/q20_opt_a_v5.png": f"{ASSET_DIR}/q20_option_A_v9.png",
        f"{ASSET_DIR}/q20_opt_b_v5.png": f"{ASSET_DIR}/q20_option_B_v9.png",
        f"{ASSET_DIR}/q20_opt_c_v5.png": f"{ASSET_DIR}/q20_option_C_v9.png",
        f"{ASSET_DIR}/q20_opt_d_v5.png": f"{ASSET_DIR}/q20_option_D_v9.png",
    }
)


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
    # generic v5 -> v9 for this paper when v9 exists in map values
    m = re.match(rf"({re.escape(ASSET_DIR)}/.+)_v5\.png$", path)
    if m:
        cand = f"{m.group(1)}_v9.png"
        if cand in FIGURE_REPLACEMENTS.values() or cand in FIGURE_REPLACEMENTS:
            return cand, True
        # accept if listed as a destination
        if any(v == cand for v in FIGURE_REPLACEMENTS.values()):
            return cand, True
        # direct replace when we shipped that v9
        if cand in FIGURE_REPLACEMENTS.values() or Path(
            ROOT / "seed" / "assets-critical" / cand[len("assets/") :]
        ).exists():
            return cand, True
    return path, False


def rewrite_images(obj: dict) -> int:
    """Rewrite stem/option image paths; return count of replacements."""
    n = 0
    stem = obj.get("stem") or {}
    images = stem.get("images") or []
    for im in images:
        if not isinstance(im, dict):
            continue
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

        # Ensure id / q_no
        q["id"] = identity
        q["q_no"] = n

        latex = sols.get(n)
        if not latex:
            raise SystemExit(f"missing solution for q{n:02d}")

        prev = ((q.get("solution") or {}).get("latex") or "").strip()
        # Replace OCR garbage / pending with Sarthaks typed solution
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
                "kind": "manual_apr3_s1_solutions",
                "note": "sarthaks text+latex solution; figure scrub refresh where applicable",
                "sarthaks_url": urls.get(n),
            }
        )

    # Also rewrite any other overlay entries for this paper that might hold figures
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
                    "solutions": "Sarthaks eConnect text+LaTeX (no OCR/screenshot dumps)",
                    "figures": "v5→v9 scrubbed AcadXL extracts on white page background",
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
