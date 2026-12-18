#!/usr/bin/env python3
"""Sarthaks-backed follow-up for JEE Main 2025-04-02 Shift 2 figures/stems.

Paper: jee-main-2025-2-apr-shift-2

PR #52 already shipped AcadXL v6 crops. User re-ask requires Sarthaks eConnect
corresponding images where clearer/complete, watermark scrub, stem cleanup.

Sarthaks sources (verified via page text + CDN where Cloudflare allows):
  Q19  https://www.sarthaks.com/3784009/...  (text MeV options — no figures)
  Q22  https://www.sarthaks.com/3784064/...  (wheel figure)
  Q26  https://www.sarthaks.com/3783846/...  (2p_x figure — CloudFront PNG)
  Q27  https://www.sarthaks.com/3783866/...  (no stem figure; text solution)
  Q30  https://www.sarthaks.com/3783925/...  (Haber option graphs)
  Q41  https://www.sarthaks.com/3783910/...  (match list text)
  Q46  https://www.sarthaks.com/3783946/...  (reaction scheme figure-only)
  Q51  https://www.sarthaks.com/3783917/...  (8-box figure)
  Q70  https://www.sarthaks.com/3783884/...  (bags table text)

Assets written as *_v7.png. Q26 uses the Sarthaks CloudFront orbital figure
(scrubbed/upscaled). Other figures: improved AcadXL crops matched to Sarthaks
content (full labels, no UI bleed) because qa=blob downloads are CF-blocked
from this environment.
"""

from __future__ import annotations

import gzip
import json
import shutil
import urllib.request
from copy import deepcopy
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
BANK_PATH = ROOT / "seed" / "bank.json.gz"
OVERLAY_PATH = ROOT / "seed" / "repairs" / "all_subjects_changed_questions.json"
REPAIR_IDS = ROOT / "seed" / "repair-ids.json"
ALL_IDS = ROOT / "seed" / "all-subjects-repair-ids.json"
CRITICAL_DIR = ROOT / "seed" / "assets-critical"
REPORT = ROOT / "seed" / "reports" / "fix_2025_apr2_s2_sarthaks.json"
PUBLIC = ROOT / "public"
ARTIFACTS = Path("/opt/cursor/artifacts/apr2-s2-sarthaks")

PAPER = "jee-main-2025-2-apr-shift-2"
ASSET_DIR = f"assets/full_papers/2025/{PAPER}"
RENDERS = Path(
    "/opt/cursor/artifacts/jee-acadxl/renders/full_papers/2025/jee-main-2025-2-apr-shift-2"
)

import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from scrub_watermarks import scrub_to_white  # noqa: E402

# Sarthaks CloudFront orbital (Q26) — verified downloadable without CF challenge
Q26_SARTHAKS_URL = (
    "https://dk7h1f5gq849l.cloudfront.net/photos/questions/"
    "1-1744892362-b5d1b690-785d-4652-b580-fe04e61360ec.png"
)
Q26_SARTHAKS_CACHE = Path("/tmp/sarthaks-apr2s2/q26_cf.png")

NEEDED_ASSETS = [
    f"{ASSET_DIR}/q22_stem_figure_v7.png",
    f"{ASSET_DIR}/q26_stem_figure_v7.png",
    f"{ASSET_DIR}/q30_option_A_v7.png",
    f"{ASSET_DIR}/q30_option_B_v7.png",
    f"{ASSET_DIR}/q30_option_C_v7.png",
    f"{ASSET_DIR}/q30_option_D_v7.png",
    f"{ASSET_DIR}/q46_stem_figure_v7.png",
    f"{ASSET_DIR}/q51_stem_figure_v7.png",
]

# Improved AcadXL crops (full content; no "No solution…" / stem-bleed)
# page, box (L,T,R,B), scrub kwargs
CROPS: dict[str, tuple[str, tuple[int, int, int, int], dict]] = {
    # Full wheel + ceiling hatches; below "No solution stored…" banner
    "q22_stem_figure_v7.png": (
        "page-08.png",
        (135, 812, 475, 1035),
        {"threshold": 185, "crop_left": 8},
    ),
    # Haber graphs — start after printed (A)/(B)/(C)/(D) option letters (~x+50)
    "q30_option_A_v7.png": ("page-11.png", (145, 95, 595, 370), {"threshold": 185}),
    "q30_option_B_v7.png": ("page-11.png", (700, 95, 1170, 370), {"threshold": 185}),
    "q30_option_C_v7.png": ("page-11.png", (145, 372, 595, 670), {"threshold": 185}),
    "q30_option_D_v7.png": ("page-11.png", (700, 372, 1170, 670), {"threshold": 185}),
    # Reaction scheme only (no "Consider the above…" caption)
    "q46_stem_figure_v7.png": ("page-19.png", (95, 395, 875, 500), {"threshold": 190}),
    # Full 8-box figure (3+3+2)
    "q51_stem_figure_v7.png": ("page-21.png", (120, 95, 400, 260), {"threshold": 185}),
}

SARTHAKS_META = {
    "q19": {
        "url": "https://www.sarthaks.com/3784009/energy-released-when-two-deuterons-1h-2-fuse-to-form-a-helium-nucleus-2he-4-is",
        "status": "sarthaks_text_only_options_match",
    },
    "q22": {
        "url": "https://www.sarthaks.com/3784064/wheel-radius-rotates-freely-about-its-center-when-string-that-wrapped-over-its-pulled-force",
        "status": "sarthaks_verified_improved_acadxl_crop_cf_blocks_blob",
    },
    "q26": {
        "url": "https://www.sarthaks.com/3783846/which-following-statements-subsidiary-quantum-number-describes-orbital-occupied-electron",
        "status": "sarthaks_cloudfront_figure_shipped",
        "cdn": Q26_SARTHAKS_URL,
    },
    "q27": {
        "url": "https://www.sarthaks.com/3783866/electronic-configuration-of-four-elements-a-b-c-and-d-are-given-below-1s-2s-2p-1s-2s-2p-1s-2s-2p",
        "status": "sarthaks_no_stem_figure_solution_text_only",
    },
    "q30": {
        "url": "https://www.sarthaks.com/3783925/following-graphs-correctly-represents-variation-thermodynamic-properties-habers-process",
        "status": "sarthaks_verified_improved_acadxl_option_crops_cf_blocks_blob",
    },
    "q41": {
        "url": "https://www.sarthaks.com/3783910/list-i-reaction-a-2-x-2na-dry-ether-2na-list-ii-name-of-reaction-i-lucas-reaction",
        "status": "sarthaks_text_match_list_user_friendly",
    },
    "q46": {
        "url": "https://www.sarthaks.com/3783946/consider-above-sequence-reactions-bromopentane-made-react-yield-major-product-whereas",
        "status": "sarthaks_verified_figure_only_acadxl_crop_cf_blocks_blob",
    },
    "q51": {
        "url": "https://www.sarthaks.com/3783917/the-number-ways-which-the-letters-can-placed-the-boxes-the-figure-below-that-remains-empty",
        "status": "sarthaks_verified_full_8box_acadxl_crop_cf_blocks_blob",
    },
    "q70": {
        "url": "https://www.sarthaks.com/3783884/person-chooses-bag-random-and-takes-out-ball-the-ball-red-probability-that-from-balls-green",
        "status": "sarthaks_text_table_user_friendly",
    },
}


def img(path: str, alt: str, role: str = "stem_figure") -> dict:
    return {"path": path, "role": role, "alt": alt}


def opt(label: str, latex: str = "", image: dict | None = None) -> dict:
    return {"label": label, "latex": latex or "", "image": image}


def upsert_ids(path: Path, ids: list[str]) -> None:
    existing = json.loads(path.read_text()) if path.exists() else []
    seen = set(existing)
    for i in ids:
        if i not in seen:
            existing.append(i)
            seen.add(i)
    path.write_text(json.dumps(existing, indent=2) + "\n")


def sync_critical_tree(public_rels: list[str]) -> None:
    CRITICAL_DIR.mkdir(parents=True, exist_ok=True)
    for rel in public_rels:
        src = PUBLIC / rel
        if not src.exists():
            print("WARN missing asset for critical tree", rel)
            continue
        crit_rel = rel[len("assets/") :] if rel.startswith("assets/") else rel
        dest = CRITICAL_DIR / crit_rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        if dest.is_symlink() or dest.exists():
            dest.unlink()
        shutil.copy2(src, dest)
        print(f"critical {crit_rel} ({dest.stat().st_size} B)")


def fetch_q26_sarthaks() -> Image.Image:
    """Download / reuse Sarthaks 2p_x figure; strip option label; upscale; white bg."""
    if Q26_SARTHAKS_CACHE.exists() and Q26_SARTHAKS_CACHE.stat().st_size > 500:
        raw = Image.open(Q26_SARTHAKS_CACHE).convert("RGB")
    else:
        Q26_SARTHAKS_CACHE.parent.mkdir(parents=True, exist_ok=True)
        req = urllib.request.Request(
            Q26_SARTHAKS_URL,
            headers={"User-Agent": "Mozilla/5.0", "Referer": "https://www.sarthaks.com/"},
        )
        data = urllib.request.urlopen(req, timeout=30).read()
        Q26_SARTHAKS_CACHE.write_bytes(data)
        raw = Image.open(Q26_SARTHAKS_CACHE).convert("RGB")

    # Crop left ~18% to drop "(B) –" label that sits in the Sarthaks option crop
    w, h = raw.size
    cropped = raw.crop((int(w * 0.18), 0, w, h))
    # Upscale for readability in the attempt UI
    scale = 4
    up = cropped.resize((cropped.width * scale, cropped.height * scale), Image.Resampling.LANCZOS)
    # Soft scrub to pure white bg / black ink (already nearly clean)
    scrubbed = scrub_to_white(up, threshold=200)
    # Extra: drop any residual mid-gray
    arr = np.asarray(scrubbed).copy()
    gray = arr.mean(axis=2)
    arr[gray > 210] = 255
    arr[gray < 140] = 0
    mid = (gray >= 140) & (gray <= 210)
    arr[mid] = 255
    out = Image.fromarray(arr)
    # Thin median to smooth upscale jaggies on lines
    out = out.filter(ImageFilter.MedianFilter(size=3))
    return out


def ensure_assets() -> None:
    out_dir = PUBLIC / ASSET_DIR
    out_dir.mkdir(parents=True, exist_ok=True)
    ARTIFACTS.mkdir(parents=True, exist_ok=True)
    if not RENDERS.exists():
        raise SystemExit(f"missing renders: {RENDERS}")

    for name, (page, box, kw) in CROPS.items():
        raw = Image.open(RENDERS / page).crop(box)
        scrubbed = scrub_to_white(raw, **kw)
        scrubbed.save(out_dir / name)
        scrubbed.save(ARTIFACTS / name)
        print("wrote", name, scrubbed.size, "from", page, box)

    # Q26 — Sarthaks CloudFront primary
    q26 = fetch_q26_sarthaks()
    q26.save(out_dir / "q26_stem_figure_v7.png")
    q26.save(ARTIFACTS / "q26_stem_figure_v7.png")
    # Keep raw + processed for audit
    shutil.copy2(Q26_SARTHAKS_CACHE, ARTIFACTS / "q26_sarthaks_raw.png")
    print("wrote q26_stem_figure_v7.png", q26.size, "from Sarthaks CDN")

    # Also keep an AcadXL-labeled reference crop in artifacts (not shipped to bank)
    ref = scrub_to_white(
        Image.open(RENDERS / "page-09.png").crop((168, 1048, 470, 1228)),
        threshold=185,
        crop_left=2,
    )
    ref.save(ARTIFACTS / "q26_acadxl_labeled_ref.png")


def apply_manual_fixes(paper: dict) -> list[dict]:
    by_no = {q["q_no"]: q for q in paper["questions"]}
    out: list[dict] = []

    # ---- Q19: Sarthaks text MeV options (no figures on Sarthaks) ----
    q = deepcopy(by_no[19])
    q["id"] = f"{PAPER}:q19"
    q["stem"] = {
        "latex": (
            "Energy released when two deuterons (${}_{1}\\mathrm{H}^{2}$) fuse to form a "
            "helium nucleus (${}_{2}\\mathrm{He}^{4}$) is:\n"
            "(Given: Binding energy per nucleon of ${}_{1}\\mathrm{H}^{2}=1.1\\,\\mathrm{MeV}$ "
            "and binding energy per nucleon of ${}_{2}\\mathrm{He}^{4}=7.0\\,\\mathrm{MeV}$)"
        ),
        "images": [],
    }
    q["options"] = [
        opt("A", r"$8.1\,\mathrm{MeV}$"),
        opt("B", r"$5.9\,\mathrm{MeV}$"),
        opt("C", r"$23.6\,\mathrm{MeV}$"),
        opt("D", r"$26.8\,\mathrm{MeV}$"),
    ]
    out.append(q)

    # ---- Q22: wheel figure, no UI bleed ----
    q = deepcopy(by_no[22])
    q["id"] = f"{PAPER}:q22"
    q["stem"] = {
        "latex": (
            "A wheel of radius $0.2\\,\\mathrm{m}$ rotates freely about its center when a string "
            "that is wrapped over its rim is pulled by a force of $10\\,\\mathrm{N}$ as shown in "
            "the figure. The established torque produces an angular acceleration of "
            "$2\\,\\mathrm{rad/s}^{2}$. Moment of inertia of the wheel is "
            "$\\_\\_\\_\\_\\_\\_\\ \\mathrm{kg\\,m}^{2}$. "
            "(Acceleration due to gravity $=10\\,\\mathrm{m/s}^{2}$)"
        ),
        "images": [
            img(
                f"{ASSET_DIR}/q22_stem_figure_v7.png",
                "Wheel suspended from ceiling with string pulled by 10 N tangentially",
            )
        ],
    }
    out.append(q)

    # ---- Q26: Sarthaks 2p_x figure + cleaned statements ----
    q = deepcopy(by_no[26])
    q["id"] = f"{PAPER}:q26"
    q["stem"] = {
        "latex": (
            "Which of the following statements are true?\n"
            "(A) The subsidiary quantum number $l$ describes the shape of the orbital occupied "
            "by the electron.\n"
            "(B) The figure shows the boundary surface diagram of the $2p_{x}$ orbital.\n"
            "(C) The $+$ and $-$ signs in the wave function of the $2p_{x}$ orbital refer to charge.\n"
            "(D) The wave function of the $2p_{x}$ orbital is zero everywhere in the $xy$ plane."
        ),
        "images": [
            img(
                f"{ASSET_DIR}/q26_stem_figure_v7.png",
                "Boundary surface diagram of the 2p_x orbital (Sarthaks)",
            )
        ],
    }
    q["options"] = [
        opt("A", "(B) and (D) only"),
        opt("B", "(A), (B) and (C) only"),
        opt("C", "(C) and (D) only"),
        opt("D", "(A) and (B) only"),
    ]
    out.append(q)

    # ---- Q27: no stem image (Sarthaks has none); clean text solution ----
    q = deepcopy(by_no[27])
    q["id"] = f"{PAPER}:q27"
    q["stem"] = {
        "latex": (
            "Electronic configuration of four elements A, B, C and D are given below:\n"
            "(A) $1s^{2}\\,2s^{2}\\,2p^{3}$\n"
            "(B) $1s^{2}\\,2s^{2}\\,2p^{4}$\n"
            "(C) $1s^{2}\\,2s^{2}\\,2p^{5}$\n"
            "(D) $1s^{2}\\,2s^{2}\\,2p^{2}$\n\n"
            "Which of the following is the correct order of increasing electronegativity "
            "(Pauling's scale)?"
        ),
        "images": [],
    }
    q["options"] = [
        opt("A", r"$A < D < B < C$"),
        opt("B", r"$A < C < B < D$"),
        opt("C", r"$A < B < C < D$"),
        opt("D", r"$D < A < B < C$"),
    ]
    # Sarthaks solution is text-only (A=N, B=O, C=F, D=C). Drop prior misplaced
    # chapter solution screenshot that carried watermark bleed into the solution pane.
    q["solution"] = {
        "latex": (
            "(A) $1s^{2}2s^{2}2p^{3}\\Rightarrow \\mathrm{N}$;\n"
            "(B) $1s^{2}2s^{2}2p^{4}\\Rightarrow \\mathrm{O}$;\n"
            "(C) $1s^{2}2s^{2}2p^{5}\\Rightarrow \\mathrm{F}$;\n"
            "(D) $1s^{2}2s^{2}2p^{2}\\Rightarrow \\mathrm{C}$.\n"
            "Electronegativity order: $\\mathrm{F}>\\mathrm{O}>\\mathrm{N}>\\mathrm{C}$, "
            "so increasing order is $D < A < B < C$."
        ),
        "status": "ready",
        "images": [],
    }
    out.append(q)

    # ---- Q30: full Haber option graphs ----
    q = deepcopy(by_no[30])
    q["id"] = f"{PAPER}:q30"
    q["stem"] = {
        "latex": (
            "Which of the following graphs correctly represents the variation of thermodynamic "
            "properties of Haber's process?"
        ),
        "images": [],
    }
    q["options"] = [
        opt(
            "A",
            "",
            img(
                f"{ASSET_DIR}/q30_option_A_v7.png",
                "Haber process thermodynamic plots option A",
                role="option_figure",
            ),
        ),
        opt(
            "B",
            "",
            img(
                f"{ASSET_DIR}/q30_option_B_v7.png",
                "Haber process thermodynamic plots option B",
                role="option_figure",
            ),
        ),
        opt(
            "C",
            "",
            img(
                f"{ASSET_DIR}/q30_option_C_v7.png",
                "Haber process thermodynamic plots option C",
                role="option_figure",
            ),
        ),
        opt(
            "D",
            "",
            img(
                f"{ASSET_DIR}/q30_option_D_v7.png",
                "Haber process thermodynamic plots option D",
                role="option_figure",
            ),
        ),
    ]
    out.append(q)

    # ---- Q41: user-friendly match list (Sarthaks wording) ----
    q = deepcopy(by_no[41])
    q["id"] = f"{PAPER}:q41"
    q["stem"] = {
        "latex": (
            "Match List-I with List-II.\n\n"
            "\\begin{array}{ll}"
            "\\textbf{List-I (Reaction)} & \\textbf{List-II (Name of reaction)}\\\\"
            "\\mathrm{A.}\\ "
            "2\\,\\mathrm{Ar{-}X}+2\\mathrm{Na}"
            "\\xrightarrow{\\text{Dry Ether}}"
            "\\mathrm{Ar{-}Ar}+2\\mathrm{NaX}"
            " & \\mathrm{I.}\\ \\text{Lucas reaction}\\\\"
            "\\mathrm{B.}\\ "
            "\\mathrm{ArN}_{2}^{+}X^{-}"
            "\\xrightarrow[\\mathrm{HCl}]{\\mathrm{Cu}}"
            "\\mathrm{ArCl}+\\mathrm{N}_{2}\\uparrow+\\mathrm{CuX}"
            " & \\mathrm{II.}\\ \\text{Finkelstein reaction}\\\\"
            "\\mathrm{C.}\\ "
            "\\mathrm{C}_{2}\\mathrm{H}_{5}\\mathrm{Br}+\\mathrm{NaI}"
            "\\xrightarrow[\\text{Acetone}]{\\text{Dry}}"
            "\\mathrm{C}_{2}\\mathrm{H}_{5}\\mathrm{I}+\\mathrm{NaBr}"
            " & \\mathrm{III.}\\ \\text{Fittig reaction}\\\\"
            "\\mathrm{D.}\\ "
            "\\mathrm{CH}_{3}\\mathrm{C(OH)(CH}_{3}\\mathrm{)CH}_{3}"
            "\\xrightarrow[\\mathrm{ZnCl}_{2}]{\\mathrm{HCl}}"
            "\\mathrm{CH}_{3}\\mathrm{C(Cl)(CH}_{3}\\mathrm{)CH}_{3}"
            " & \\mathrm{IV.}\\ \\text{Gatterman reaction}"
            "\\end{array}\n\n"
            "Choose the correct answer from the options given below:"
        ),
        "images": [],
    }
    q["options"] = [
        opt("A", "(A)-(III), (B)-(II), (C)-(IV), (D)-(I)"),
        opt("B", "(A)-(III), (B)-(IV), (C)-(II), (D)-(I)"),
        opt("C", "(A)-(IV), (B)-(III), (C)-(I), (D)-(II)"),
        opt("D", "(A)-(IV), (B)-(I), (C)-(II), (D)-(III)"),
    ]
    out.append(q)

    # ---- Q46: figure-only scheme + stem text (Sarthaks) ----
    q = deepcopy(by_no[46])
    q["id"] = f"{PAPER}:q46"
    q["stem"] = {
        "latex": (
            "Consider the above sequence of reactions. $151\\,\\mathrm{g}$ of 2-bromopentane is "
            "made to react. Yield of major product $P$ is $80\\%$ whereas $Q$ is $100\\%$. "
            "Mass of product $Q$ obtained is $\\_\\_\\_\\_\\_\\_$ g. "
            "(Given molar mass in $\\mathrm{g\\,mol^{-1}}$: H:$1$, C:$12$, O:$16$, Br:$80$)"
        ),
        "images": [
            img(
                f"{ASSET_DIR}/q46_stem_figure_v7.png",
                "2-bromopentane --alcoholic KOH--> P (major) --Br2--> Q",
            )
        ],
    }
    out.append(q)

    # ---- Q51: full 8-box figure ----
    q = deepcopy(by_no[51])
    q["id"] = f"{PAPER}:q51"
    q["stem"] = {
        "latex": (
            "The number of ways in which the letters A, B, C, D, E can be placed in the $8$ boxes "
            "of the figure below so that no row remains empty and at most one letter can be placed "
            "in a box, is:"
        ),
        "images": [
            img(
                f"{ASSET_DIR}/q51_stem_figure_v7.png",
                "Eight boxes in three rows for placing letters A–E",
            )
        ],
    }
    q["options"] = [
        opt("A", "$5880$"),
        opt("B", "$960$"),
        opt("C", "$840$"),
        opt("D", "$5760$"),
    ]
    out.append(q)

    # ---- Q70: user-friendly bags table (Sarthaks) ----
    q = deepcopy(by_no[70])
    q["id"] = f"{PAPER}:q70"
    q["stem"] = {
        "latex": (
            "Given three identical bags each containing $10$ balls, whose colours are as follows:\n\n"
            "\\begin{array}{c|ccc}"
            " & \\text{Red} & \\text{Blue} & \\text{Green}\\\\"
            "\\hline"
            "\\text{Bag I} & 3 & 2 & 5\\\\"
            "\\text{Bag II} & 4 & 3 & 3\\\\"
            "\\text{Bag III} & 5 & 1 & 4"
            "\\end{array}\n\n"
            "A person chooses a bag at random and takes out a ball. If the ball is Red, the "
            "probability that it is from bag I is $p$, and if the ball is Green, the probability "
            "that it is from bag III is $q$. Then the value of "
            "$\\left(\\dfrac{1}{p}+\\dfrac{1}{q}\\right)$ is:"
        ),
        "images": [],
    }
    q["options"] = [
        opt("A", "$6$"),
        opt("B", "$9$"),
        opt("C", "$7$"),
        opt("D", "$8$"),
    ]
    out.append(q)

    index = {q["q_no"]: i for i, q in enumerate(paper["questions"])}
    for q in out:
        paper["questions"][index[q["q_no"]]] = q
    return out


def main() -> None:
    ensure_assets()
    for rel in NEEDED_ASSETS:
        if not (PUBLIC / rel).exists():
            raise SystemExit(f"missing required asset: {rel}")

    with gzip.open(BANK_PATH, "rt", encoding="utf-8") as f:
        bank = json.load(f)

    papers = {p["id"]: p for p in bank["papers"]}
    paper = papers.get(PAPER)
    if not paper:
        raise SystemExit(f"missing paper {PAPER}")

    manual = apply_manual_fixes(paper)
    payload = manual
    touched = {q["id"] for q in manual}
    items = []
    for q in manual:
        meta = SARTHAKS_META.get(f"q{q['q_no']}", {})
        items.append(
            {
                "id": q["id"],
                "kind": "manual_apr2_s2_sarthaks",
                "note": meta.get("status", "figure/stem fix"),
                "sarthaks": meta or None,
            }
        )

    for ch in bank.get("chapters") or []:
        for idx, target in enumerate(ch.get("questions") or []):
            qid = target.get("id") or ""
            if qid in touched:
                fixed = next(q for q in manual if q["id"] == qid)
                ch["questions"][idx] = deepcopy(fixed)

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

    ids = sorted(touched)
    upsert_ids(REPAIR_IDS, ids)
    upsert_ids(ALL_IDS, ids)
    sync_critical_tree(NEEDED_ASSETS)

    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(
        json.dumps(
            {
                "paper": PAPER,
                "manual_ids": ids,
                "assets": NEEDED_ASSETS,
                "sarthaks": SARTHAKS_META,
                "items": items,
                "notes": (
                    "Q26 shipped from Sarthaks CloudFront CDN. "
                    "Other figure blobs blocked by Cloudflare from this VM; "
                    "AcadXL crops improved to match Sarthaks page content "
                    "(full labels, no UI bleed, figure-only Q46)."
                ),
            },
            indent=2,
        )
        + "\n"
    )
    print(json.dumps({"manual": len(manual), "assets": len(NEEDED_ASSETS)}, indent=2))


if __name__ == "__main__":
    main()
