#!/usr/bin/env python3
"""Sarthaks-verified follow-up for JEE Main 2025-04-02 S1 Chemistry figures.

Sarthaks eConnect pages used for stem/option text verification (CF blocks direct
image scrape from this environment):
  Q33  https://www.sarthaks.com/3783626/...
  Q38  https://www.sarthaks.com/3783629/...
  Q40  https://www.sarthaks.com/3783651/...
  Q42  https://www.sarthaks.com/3783741/...
  Q48  https://www.sarthaks.com/3780468/... (related cell) + paper stem
  Q49  https://www.sarthaks.com/3783802/...

Figure bitmaps: scrubbed full crops from AcadXL official page renders (same paper
figures Sarthaks mirrors via coaching PDFs). Aakash Morning PDF (Sarthaks blob
source) was also downloaded for cross-check; NTA slope is 76.92 (not memory 79.62).

Fixes:
  Q33 — full apparatus (Thermometer/Stirrer/A/B/stopcock), scrubbed
  Q38 — clean A/B option labels; no bare mathrm
  Q40 — structure-only vanillin in image section
  Q42 — remove wrong stem photo; latex structures only
  Q48 — couple QH2/Q text in stem; image = FULL reaction only (no Given/stem bleed)
  Q49 — full graph with axis labels + slope note
  Also re-sync public/ vs assets-critical (public still had pre-#51 Q48/Q49).
"""

from __future__ import annotations

import gzip
import json
import shutil
from copy import deepcopy
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
import sys

sys.path.insert(0, str(ROOT / "scripts"))
from scrub_watermarks import scrub_to_white  # noqa: E402

BANK_PATH = ROOT / "seed" / "bank.json.gz"
OVERLAY_PATH = ROOT / "seed" / "repairs" / "all_subjects_changed_questions.json"
REPAIR_IDS = ROOT / "seed" / "repair-ids.json"
ALL_IDS = ROOT / "seed" / "all-subjects-repair-ids.json"
CRITICAL_DIR = ROOT / "seed" / "assets-critical"
REPORT = ROOT / "seed" / "reports" / "fix_2025_apr2_s1_sarthaks.json"
PUBLIC = ROOT / "public"
ARTIFACT_DIR = Path("/opt/cursor/artifacts/apr2s1-sarthaks")

PAPER = "jee-main-2025-2-apr-shift-1"
ASSET_DIR = f"assets/full_papers/2025/{PAPER}"
PAGE_DIR = Path("/opt/cursor/artifacts/jee-acadxl/renders/full_papers/2025") / PAPER

# Official AcadXL page boxes (1224×1584). Tuned for full ink + scrub pad.
Q33_BOX = (100, 390, 1020, 605)
Q48_BOX = (80, 340, 780, 620)
Q49_BOX = (430, 990, 860, 1235)

MANUAL_IDS = [
    f"{PAPER}:q33",
    f"{PAPER}:q38",
    f"{PAPER}:q40",
    f"{PAPER}:q42",
    f"{PAPER}:q48",
    f"{PAPER}:q49",
]


def img(path: str, alt: str) -> dict:
    return {"path": path, "role": "stem_figure", "alt": alt}


def opt(label: str, latex: str) -> dict:
    return {"label": label, "latex": latex, "image": None}


def upsert_ids(path: Path, ids: list[str]) -> None:
    existing = json.loads(path.read_text()) if path.exists() else []
    seen = set(existing)
    for i in ids:
        if i not in seen:
            existing.append(i)
            seen.add(i)
    path.write_text(json.dumps(existing, indent=2) + "\n")


def crop_scrub_pad(
    page: Image.Image,
    box: tuple[int, int, int, int],
    *,
    content_pad: int,
    border: tuple[int, int, int, int],
    threshold: int = 172,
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
    rels = [f"{ASSET_DIR}/{stem}.png", f"{ASSET_DIR}/{stem}_v5.png"]
    for rel in rels:
        for root in (PUBLIC, CRITICAL_DIR):
            # public: assets/... ; critical: full_papers/...
            if root is CRITICAL_DIR:
                dest = root / rel[len("assets/") :]
            else:
                dest = root / rel
            dest.parent.mkdir(parents=True, exist_ok=True)
            if dest.is_symlink() or dest.exists():
                dest.unlink()
            im.save(dest, optimize=True)
        print(f"wrote {stem} {im.size[0]}x{im.size[1]} ({dest.stat().st_size} B)")
    return rels


def remove_orphan_q42() -> list[str]:
    removed: list[str] = []
    for name in ("q42_stem_figure.png", "q42_stem_figure_v5.png"):
        for root, rel_prefix in (
            (PUBLIC, f"assets/full_papers/2025/{PAPER}"),
            (CRITICAL_DIR, f"full_papers/2025/{PAPER}"),
        ):
            path = root / rel_prefix / name
            if path.exists() or path.is_symlink():
                path.unlink()
                removed.append(str(path.relative_to(ROOT)))
                print("removed orphan", path.relative_to(ROOT))
    return removed


def apply_question_fixes(paper: dict) -> list[dict]:
    by_no = {q["q_no"]: q for q in paper["questions"]}
    out: list[dict] = []

    q = deepcopy(by_no[33])
    q["id"] = f"{PAPER}:q33"
    q["stem"] = {
        "latex": q["stem"]["latex"],
        "images": [
            img(
                f"{ASSET_DIR}/q33_stem_figure_v5.png",
                "Water bath with thermometer, vessels A and B connected by stopcock, and stirrer",
            )
        ],
    }
    q["options"] = [
        opt("A", r"$dw\neq 0$"),
        opt("B", r"$dq\neq 0$"),
        opt("C", r"$dU\neq 0$"),
        opt("D", r"The pressure in the vessel $B$ before opening the stopcock is zero."),
    ]
    out.append(q)

    q = deepcopy(by_no[38])
    q["id"] = f"{PAPER}:q38"
    q["stem"] = {
        "latex": (
            "A solution is made by mixing one mole of volatile liquid A with $3$ moles of "
            "volatile liquid B. The vapour pressure of pure A is $200\\ \\mathrm{mm\\,Hg}$ and "
            "that of the solution is $500\\ \\mathrm{mm\\,Hg}$. The vapour pressure of pure B "
            "and the least volatile component of the solution, respectively, are:"
        ),
        "images": [],
    }
    # Plain A/B — avoid literal "mathrm{A}" in UI (Sarthaks options use A/B labels).
    q["options"] = [
        opt("A", r"$1400\ \mathrm{mm\,Hg},\ A$"),
        opt("B", r"$1400\ \mathrm{mm\,Hg},\ B$"),
        opt("C", r"$600\ \mathrm{mm\,Hg},\ B$"),
        opt("D", r"$600\ \mathrm{mm\,Hg},\ A$"),
    ]
    out.append(q)

    q = deepcopy(by_no[40])
    q["id"] = f"{PAPER}:q40"
    q["stem"] = {
        "latex": (
            "Given below are two statements:\n\n"
            "Statement (I): Vanillin will react with $\\mathrm{NaOH}$ and also with Tollen's reagent.\n\n"
            "Statement (II): Vanillin will undergo self aldol condensation very easily.\n\n"
            "In the light of the above statements, choose the most appropriate answer from the "
            "options given below:"
        ),
        "images": [
            img(
                f"{ASSET_DIR}/q40_stem_figure_v5.png",
                "Vanillin structure: 4-hydroxy-3-methoxybenzaldehyde",
            )
        ],
    }
    out.append(q)

    q = deepcopy(by_no[42])
    q["id"] = f"{PAPER}:q42"
    q["stem"] = {
        "latex": (
            "Consider the following molecules:\n"
            "(p) $\\mathrm{CH_{3}{-}CH_{2}{-}C(=O){-}Cl}$\n"
            "(q) $\\mathrm{CH_{3}{-}CH_{2}{-}C(=O){-}O{-}C(=O){-}CH_{3}}$\n"
            "(r) $\\mathrm{CH_{3}{-}CH_{2}{-}C(=O){-}O{-}CH_{2}{-}CH_{3}}$\n"
            "(s) $\\mathrm{CH_{3}{-}CH_{2}{-}C(=O){-}NH_{2}}$\n"
            "The correct order of rate of hydrolysis is:"
        ),
        "images": [],
    }
    out.append(q)

    # Couple text in stem; FULL reaction lives only in the image section.
    q = deepcopy(by_no[48])
    q["id"] = f"{PAPER}:q48"
    q["stem"] = {
        "latex": (
            "Consider the following electrochemical cell at standard condition:\n"
            "$\\mathrm{Au(s)\\,|\\,QH_{2},\\,Q\\,|\\,NH_{4}X(0.01)\\,||\\,Ag^{+}(1\\,M)\\,|\\,Ag(s)}$\n"
            "$E_{\\mathrm{cell}}=+0.4\\ \\mathrm{V}$\n"
            "The couple $\\mathrm{QH_{2}/Q}$ represents quinhydrone electrode; the half-cell "
            "reaction is given below.\n"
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
    out.append(q)

    q = deepcopy(by_no[49])
    q["id"] = f"{PAPER}:q49"
    q["stem"] = {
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
    out.append(q)

    index = {q["q_no"]: i for i, q in enumerate(paper["questions"])}
    for q in out:
        paper["questions"][index[q["q_no"]]] = q
    return out


def upsert_overlay(questions: list[dict]) -> None:
    payload = {"questions": []}
    if OVERLAY_PATH.exists():
        payload = json.loads(OVERLAY_PATH.read_text())
    by_id = {q["id"]: i for i, q in enumerate(payload.get("questions") or [])}
    for q in questions:
        if q["id"] in by_id:
            payload["questions"][by_id[q["id"]]] = q
        else:
            payload["questions"].append(q)
            by_id[q["id"]] = len(payload["questions"]) - 1
    OVERLAY_PATH.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")))


def main() -> None:
    for need in ("page-12.png", "page-19.png"):
        if not (PAGE_DIR / need).exists():
            raise SystemExit(f"missing AcadXL render {PAGE_DIR / need}")

    page12 = Image.open(PAGE_DIR / "page-12.png").convert("RGB")
    page19 = Image.open(PAGE_DIR / "page-19.png").convert("RGB")

    q33 = crop_scrub_pad(
        page12, Q33_BOX, content_pad=10, border=(12, 12, 12, 12), threshold=170
    )
    q48 = crop_scrub_pad(
        page19, Q48_BOX, content_pad=18, border=(16, 16, 16, 20), threshold=175
    )
    q49 = crop_scrub_pad(
        page19, Q49_BOX, content_pad=28, border=(22, 22, 36, 36), threshold=175
    )

    # Keep existing clean structure-only vanillin (already scrubbed / drawn).
    q40_path = PUBLIC / ASSET_DIR / "q40_stem_figure_v5.png"
    if not q40_path.exists():
        q40_path = CRITICAL_DIR / f"full_papers/2025/{PAPER}/q40_stem_figure_v5.png"
    if not q40_path.exists():
        raise SystemExit("missing existing q40 vanillin figure")
    q40 = Image.open(q40_path).convert("RGB")

    rels: list[str] = []
    rels.extend(install_pair(q33, "q33_stem_figure"))
    rels.extend(install_pair(q40, "q40_stem_figure"))
    rels.extend(install_pair(q48, "q48_stem_figure"))
    rels.extend(install_pair(q49, "q49_stem_figure"))
    removed = remove_orphan_q42()

    with gzip.open(BANK_PATH, "rt", encoding="utf-8") as f:
        bank = json.load(f)
    papers = {p["id"]: p for p in bank["papers"]}
    paper = papers.get(PAPER)
    if not paper:
        raise SystemExit(f"missing paper {PAPER}")

    updated = apply_question_fixes(paper)
    with gzip.open(BANK_PATH, "wt", encoding="utf-8") as f:
        json.dump(bank, f, ensure_ascii=False, separators=(",", ":"))

    upsert_overlay(updated)
    upsert_ids(REPAIR_IDS, MANUAL_IDS)
    upsert_ids(ALL_IDS, MANUAL_IDS)

    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
    for name, im in (("q33", q33), ("q40", q40), ("q48", q48), ("q49", q49)):
        dest = ARTIFACT_DIR / f"{name}_final.png"
        im.save(dest, optimize=True)
        # also top-level convenience copies
        shutil.copy2(dest, Path("/opt/cursor/artifacts") / f"apr2s1-sarthaks-{name}.png")

    report = {
        "paper": PAPER,
        "sarthaks_pages": {
            "q33": "https://www.sarthaks.com/3783626/two-vessels-and-are-connected-via-stopcock-the-vessel-is-filled-with-gas-certain-pressure",
            "q38": "https://www.sarthaks.com/3783629/solution-made-mixing-mole-volatile-liquid-with-moles-volatile-liquid-vapour-pressure-pure",
            "q40": "https://www.sarthaks.com/3783651/given-below-statements-statement-vanillin-will-react-with-naoh-also-with-tollens-reagent",
            "q42": "https://www.sarthaks.com/3783741/consider-the-following-molecules-p-ch3-ch2-c-o-cl-q-ch3-ch2-c-o",
            "q49": "https://www.sarthaks.com/3783802/for-the-reaction-products-the-concentration-of-at-10-minutes-mol-nearest-integer",
        },
        "aakash_morning_pdf": "https://dcx0p3on5z8dw.cloudfront.net/Aakash/s3fs-public/pdf_management_files/target_solutions/Ans-and-Sol_JEE_Main_2025_Ph-2_02-04-2025_Morning.pdf",
        "note": "Sarthaks CF blocked direct blob download; figures cropped from AcadXL official renders after Sarthaks text cross-check. Synced public+critical (public had stale pre-#51 Q48/Q49).",
        "boxes": {"q33": Q33_BOX, "q48": Q48_BOX, "q49": Q49_BOX},
        "sizes": {
            "q33": list(q33.size),
            "q40": list(q40.size),
            "q48": list(q48.size),
            "q49": list(q49.size),
        },
        "assets": rels,
        "removed_orphans": removed,
        "ids": MANUAL_IDS,
        "q48_stem": "couple QH2/Q text only; reaction structures only in image",
        "q42": "latex-only; wrong stem photo removed",
    }
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
