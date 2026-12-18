#!/usr/bin/env python3
"""Recrop JEE Main 2025-04-02 S1 Chem Q48/Q49 figures (UI verification follow-up).

Q48 prior crop (~980×175) truncated ring tops and (Q)/(QH2) labels.
Q49 prior crop clipped slope note ')' and bottom of [A]0 axis label.

Source: AcadXL full-paper render page-19. Scrub watermarks; pad margins.
Also fixes Q48 stem spacing (no literal \\quad; E° on its own line).
Does not remount Q33/Q38/Q40/Q42 assets.
"""

from __future__ import annotations

import gzip
import json
import shutil
import sys
from copy import deepcopy
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from scrub_watermarks import scrub_to_white  # noqa: E402

BANK_PATH = ROOT / "seed" / "bank.json.gz"
OVERLAY_PATH = ROOT / "seed" / "repairs" / "all_subjects_changed_questions.json"
REPAIR_IDS = ROOT / "seed" / "repair-ids.json"
ALL_IDS = ROOT / "seed" / "all-subjects-repair-ids.json"
# Plain inspectable tree (replaces assets-critical.tar.gz after guest/security harden).
CRITICAL_DIR = ROOT / "seed" / "assets-critical"
REPORT = ROOT / "seed" / "reports" / "fix_2025_apr2_q48_q49_recrop.json"
PUBLIC = ROOT / "public"

PAPER = "jee-main-2025-2-apr-shift-1"
# Question image paths as stored in bank/overlay (public/ relative).
ASSET_DIR = f"assets/full_papers/2025/{PAPER}"

# Prefer cloud artifact render; fall back to local copy if present.
PAGE_CANDIDATES = [
    Path("/opt/cursor/artifacts/jee-acadxl/renders/full_papers/2025") / PAPER / "page-19.png",
    ROOT / "tmp" / "apr2s1-page-19.png",
]

# Page is 1224×1584. Boxes include full figure ink + room for scrub/pad.
Q48_BOX = (75, 330, 780, 610)  # full Q→QH2 rings, (Q)/(QH2), 2e-/2H+, E°
# Bottom must stay above the stem line (~1243); xlabel ink ends ~1207.
Q49_BOX = (445, 965, 850, 1225)


def img(path: str, alt: str) -> dict:
    return {"path": path, "role": "stem_figure", "alt": alt}


def upsert_ids(path: Path, ids: list[str]) -> None:
    existing = json.loads(path.read_text()) if path.exists() else []
    seen = set(existing)
    for i in ids:
        if i not in seen:
            existing.append(i)
            seen.add(i)
    path.write_text(json.dumps(existing, indent=2) + "\n")


def sync_critical_tree(public_rels: list[str]) -> None:
    """Copy updated public assets into seed/assets-critical/ for publish extract."""
    CRITICAL_DIR.mkdir(parents=True, exist_ok=True)
    for rel in public_rels:
        src = PUBLIC / rel
        if not src.exists():
            print("WARN missing asset for critical tree", rel)
            continue
        # public: assets/full_papers/... → critical: full_papers/...
        crit_rel = rel[len("assets/") :] if rel.startswith("assets/") else rel
        dest = CRITICAL_DIR / crit_rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        if dest.is_symlink() or dest.exists():
            dest.unlink()
        shutil.copy2(src, dest)
        print(f"critical {crit_rel} ({dest.stat().st_size} B)")


def crop_scrub_pad(
    page: Image.Image,
    box: tuple[int, int, int, int],
    *,
    content_pad: int,
    border: tuple[int, int, int, int],
    threshold: int = 175,
) -> Image.Image:
    raw = page.crop(box)
    scrubbed = scrub_to_white(raw, threshold=threshold)
    arr = np.asarray(scrubbed.convert("L"))
    ink = arr < 128
    ys, xs = np.where(ink)
    if len(xs) == 0:
        raise RuntimeError(f"no ink in crop {box}")
    l = max(0, int(xs.min()) - content_pad)
    t = max(0, int(ys.min()) - content_pad)
    r = min(arr.shape[1], int(xs.max()) + 1 + content_pad)
    b = min(arr.shape[0], int(ys.max()) + 1 + content_pad)
    out = scrubbed.crop((l, t, r, b))
    return ImageOps.expand(out, border=border, fill=(255, 255, 255))


def install_pair(im: Image.Image, stem: str) -> list[str]:
    dest_dir = PUBLIC / ASSET_DIR
    dest_dir.mkdir(parents=True, exist_ok=True)
    rels = [f"{ASSET_DIR}/{stem}.png", f"{ASSET_DIR}/{stem}_v5.png"]
    for rel in rels:
        path = PUBLIC / rel
        # Replace symlink or file with a real inspectable PNG.
        if path.is_symlink() or path.exists():
            path.unlink()
        im.save(path, optimize=True)
        print(f"wrote {rel} ({im.size[0]}x{im.size[1]})")
    return rels


def q48_stem() -> dict:
    return {
        "latex": (
            "Consider the following electrochemical cell at standard condition:\n"
            "$\\mathrm{Au(s)\\,|\\,QH_{2},\\,Q\\,|\\,NH_{4}X(0.01)\\,||\\,Ag^{+}(1\\,M)\\,|\\,Ag(s)}$\n"
            "$E_{\\mathrm{cell}}=+0.4\\ \\mathrm{V}$\n"
            "The couple $\\mathrm{QH_{2}/Q}$ represents quinhydrone electrode; the half-cell "
            "reaction is given below.\n"
            "$\\mathrm{Q}+2e^{-}+2\\mathrm{H}^{+}\\rightarrow\\mathrm{QH_{2}}$\n"
            "$E^{\\circ}_{\\mathrm{Q/QH_{2}}}=+0.7\\ \\mathrm{V}$\n"
            "[Given: $E^{\\circ}_{\\mathrm{Ag^{+}/Ag}}=+0.8\\ \\mathrm{V}$ and "
            "$\\dfrac{2.303 RT}{F}=0.06\\ \\mathrm{V}$]\n"
            "The $pK_{b}$ value of the ammonium halide salt $(\\mathrm{NH_{4}X})$ used here is "
            "$\\_\\_\\_\\_\\_\\_$(nearest integer)."
        ),
        "images": [
            img(
                f"{ASSET_DIR}/q48_stem_figure_v5.png",
                "Full quinhydrone half-cell reaction: quinone (Q) to hydroquinone (QH2) with E°",
            )
        ],
    }


def q49_stem() -> dict:
    return {
        "latex": (
            "For the reaction $\\mathrm{A\\rightarrow}$ products.\n"
            "The plot of $t_{1/2}/\\mathrm{min}$ versus $[\\mathrm{A}]_{0}/\\mathrm{mol\\,L^{-1}}$ "
            "is a straight line through origin with slope $=76.92$ (appropriate units).\n"
            "The concentration of A at $10$ minutes is "
            "$\\_\\_\\_\\_\\_\\_\\times 10^{-3}\\ \\mathrm{mol\\,L^{-1}}$ (nearest integer). "
            "The reaction was started with $2.5\\ \\mathrm{mol\\,L^{-1}}$ of A."
        ),
        "images": [
            img(
                f"{ASSET_DIR}/q49_stem_figure_v5.png",
                "Linear plot of t1/2 vs [A]0 through origin with slope 76.92 (appropriate units)",
            )
        ],
    }


def main() -> None:
    page_path = next((p for p in PAGE_CANDIDATES if p.exists()), None)
    if not page_path:
        raise SystemExit(f"missing page-19 render; tried {PAGE_CANDIDATES}")

    page = Image.open(page_path).convert("RGB")
    q48 = crop_scrub_pad(
        page,
        Q48_BOX,
        content_pad=20,
        border=(18, 18, 18, 24),
        threshold=175,
    )
    q49 = crop_scrub_pad(
        page,
        Q49_BOX,
        content_pad=30,
        border=(24, 24, 40, 40),
        threshold=175,
    )

    rels: list[str] = []
    rels.extend(install_pair(q48, "q48_stem_figure"))
    rels.extend(install_pair(q49, "q49_stem_figure"))

    with gzip.open(BANK_PATH, "rt", encoding="utf-8") as f:
        bank = json.load(f)
    papers = {p["id"]: p for p in bank["papers"]}
    paper = papers.get(PAPER)
    if not paper:
        raise SystemExit(f"missing paper {PAPER}")

    by_no = {q["q_no"]: i for i, q in enumerate(paper["questions"])}
    payload: list[dict] = []
    for q_no, stem in ((48, q48_stem()), (49, q49_stem())):
        q = deepcopy(paper["questions"][by_no[q_no]])
        q["id"] = f"{PAPER}:q{q_no}"
        q["stem"] = stem
        paper["questions"][by_no[q_no]] = q
        payload.append(q)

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

    ids = [q["id"] for q in payload]
    upsert_ids(REPAIR_IDS, ids)
    upsert_ids(ALL_IDS, ids)
    sync_critical_tree(rels)
    # Clean leftover partial tar rebuilds from older scripts.
    leftover = ROOT / "seed" / "_critical_rebuild"
    if leftover.exists():
        shutil.rmtree(leftover)

    # Keep the primary fix script's Q48 latex in sync for future re-runs.
    primary = ROOT / "scripts" / "fix_2025_apr2_chem_figures.py"
    if primary.exists():
        text = primary.read_text()
        old = (
            '"$\\\\mathrm{Q}+2e^{-}+2\\\\mathrm{H}^{+}\\\\rightarrow\\\\mathrm{QH_{2}}$,\\\\quad "\n'
            '            "$E^{\\\\circ}_{Q/QH_{2}}=+0.7\\\\ \\\\mathrm{V}$\\n"'
        )
        new = (
            '"$\\\\mathrm{Q}+2e^{-}+2\\\\mathrm{H}^{+}\\\\rightarrow\\\\mathrm{QH_{2}}$\\n"\n'
            '            "$E^{\\\\circ}_{\\\\mathrm{Q/QH_{2}}}=+0.7\\\\ \\\\mathrm{V}$\\n"'
        )
        if old in text:
            primary.write_text(text.replace(old, new, 1))
            print("updated primary fix script Q48 latex spacing")
        else:
            print("primary Q48 latex already updated or pattern mismatch")

    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(
        json.dumps(
            {
                "page": str(page_path),
                "q48_box": Q48_BOX,
                "q49_box": Q49_BOX,
                "q48_size": list(q48.size),
                "q49_size": list(q49.size),
                "assets": rels,
                "ids": ids,
            },
            indent=2,
        )
        + "\n"
    )
    print(json.dumps({"q48": list(q48.size), "q49": list(q49.size), "assets": len(rels)}, indent=2))


if __name__ == "__main__":
    main()
