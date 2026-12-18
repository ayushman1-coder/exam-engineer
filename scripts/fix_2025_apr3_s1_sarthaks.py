#!/usr/bin/env python3
"""Sarthaks-verified follow-up for JEE Main 2025-04-03 Shift 1 figures/math.

Paper: jee-main-2025-3-apr-shift-1

PR #55 shipped AcadXL v6; PR #58 shipped Sarthaks v7 (dual Q13). This pass (v8):
  - Retighten Q23 (drop marks chrome) + Q44 stem (drop option-letter bleed)
  - Keep Q13 BOTH dielectric figures as separate stem images (series + parallel)
  - Scrubbed figure assets; latex cross-checked to Sarthaks / AcadXL NTA text

Sarthaks sources (CF often blocks qa=blob; text + AcadXL/ExamSIDE figures):
  Q01  https://www.sarthaks.com/3784522/...
  Q03  https://www.sarthaks.com/3784494/...  (+ CloudFront graphs PNG)
  Q06  https://www.sarthaks.com/3780633/...
  Q13  https://www.sarthaks.com/3784509/...  (dual figures; option D = NTA sum form)
  Q19  https://www.sarthaks.com/3784548/...  (List-D = H + He-3 → 2D)
  Q22  https://www.sarthaks.com/3784594/...
  Q23  https://www.sarthaks.com/3784588/...
  Q40  https://www.sarthaks.com/3784061/...
  Q42  https://www.sarthaks.com/3784067/...
  Q44  https://www.sarthaks.com/3784028/...
  Q45  https://www.sarthaks.com/3782521/...
  Q57  https://www.sarthaks.com/3784081/...
  Q71  https://www.sarthaks.com/3784297/...

Assets written as *_v8.png from AcadXL page renders (NTA style), scrubbed.
Q13 uses two stem images (First Configuration + Second Configuration).
"""

from __future__ import annotations

import gzip
import json
import shutil
import urllib.request
from copy import deepcopy
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
BANK_PATH = ROOT / "seed" / "bank.json.gz"
OVERLAY_PATH = ROOT / "seed" / "repairs" / "all_subjects_changed_questions.json"
REPAIR_IDS = ROOT / "seed" / "repair-ids.json"
ALL_IDS = ROOT / "seed" / "all-subjects-repair-ids.json"
CRITICAL_DIR = ROOT / "seed" / "assets-critical"
REPORT = ROOT / "seed" / "reports" / "fix_2025_apr3_s1_sarthaks.json"
PUBLIC = ROOT / "public"
ARTIFACTS = Path("/opt/cursor/artifacts/apr3-s1-sarthaks")

PAPER = "jee-main-2025-3-apr-shift-1"
ASSET_DIR = f"assets/full_papers/2025/{PAPER}"
RENDERS = Path(
    "/opt/cursor/artifacts/jee-acadxl/renders/full_papers/2025/jee-main-2025-3-apr-shift-1"
)
ARTIFACT_ASSETS = Path(
    "/opt/cursor/artifacts/jee-acadxl/assets/full_papers/2025/jee-main-2025-3-apr-shift-1"
)

import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from scrub_watermarks import scrub_to_white  # noqa: E402

# Sarthaks CloudFront Q03 graphs (optional cross-check; we ship AcadXL for NTA fidelity)
Q03_SARTHAKS_URL = (
    "https://dk7h1f5gq849l.cloudfront.net/photos/questions/"
    "1-1745216073-960bb530-a453-48d9-ae9d-7a63431400cd.png"
)

NEEDED_ASSETS = [
    f"{ASSET_DIR}/q03_stem_figure_v8.png",
    f"{ASSET_DIR}/q13_stem_figure_first_v8.png",
    f"{ASSET_DIR}/q13_stem_figure_second_v8.png",
    f"{ASSET_DIR}/q22_stem_figure_v8.png",
    f"{ASSET_DIR}/q23_stem_figure_v8.png",
    f"{ASSET_DIR}/q42_stem_figure_v8.png",
    f"{ASSET_DIR}/q44_stem_figure_v8.png",
    f"{ASSET_DIR}/q44_option_A_v8.png",
    f"{ASSET_DIR}/q44_option_B_v8.png",
    f"{ASSET_DIR}/q44_option_C_v8.png",
    f"{ASSET_DIR}/q44_option_D_v8.png",
    f"{ASSET_DIR}/q45_option_A_v8.png",
    f"{ASSET_DIR}/q45_option_B_v8.png",
    f"{ASSET_DIR}/q45_option_C_v8.png",
    f"{ASSET_DIR}/q45_option_D_v8.png",
    f"{ASSET_DIR}/q47_stem_figure_v8.png",
]

# page, box (L,T,R,B), scrub kwargs — tuned for full labels + pad
PAGE_CROPS: dict[str, tuple[str, tuple[int, int, int, int], dict]] = {
    "q03_stem_figure_v8.png": ("page-02.png", (150, 40, 1090, 950), {"threshold": 188}),
    # BOTH dielectric configs as separate images (user ask)
    "q13_stem_figure_first_v8.png": (
        "page-07.png",
        (120, 605, 750, 935),
        {"threshold": 175},
    ),
    "q13_stem_figure_second_v8.png": (
        "page-07.png",
        (130, 950, 740, 1270),
        {"threshold": 175},
    ),
    "q22_stem_figure_v8.png": ("page-11.png", (200, 140, 660, 505), {"threshold": 178}),
    # v8: tighter bottom so "[4 marks, -1 …]" chrome is excluded
    "q23_stem_figure_v8.png": ("page-11.png", (145, 815, 560, 1055), {"threshold": 178}),
    "q47_stem_figure_v8.png": ("page-21.png", (165, 90, 355, 350), {"threshold": 182}),
    # v8: stem-only (no option (A)/(B) bleed under reaction)
    "q44_stem_figure_v8.png": ("page-19.png", (80, 40, 1150, 230), {"threshold": 185}),
    "q44_option_C_v8.png": ("page-19.png", (100, 440, 640, 595), {"threshold": 182}),
    "q44_option_D_v8.png": ("page-19.png", (620, 440, 1150, 595), {"threshold": 182}),
}

# Prefer AcadXL extracted assets when already complete (then scrub + tight pad)
ARTIFACT_SCRUB: dict[str, str] = {
    "q42_stem_figure_v8.png": "q42_stem_figure.png",
    "q44_option_A_v8.png": "q44_option_A.png",
    "q44_option_B_v8.png": "q44_option_B.png",
    "q45_option_A_v8.png": "q45_option_A.png",
    "q45_option_B_v8.png": "q45_option_B.png",
    "q45_option_C_v8.png": "q45_option_C.png",
    "q45_option_D_v8.png": "q45_option_D.png",
}

SARTHAKS_META = {
    "q01": {
        "url": "https://www.sarthaks.com/3784522/list-i-list-ii-a-gravitational-constant-i-lt-2-b-gravitational-potential-energy-ii-l-2-t-2",
        "status": "sarthaks_text_match_list_latex",
    },
    "q03": {
        "url": "https://www.sarthaks.com/3784494/which-of-the-following-curves-possibly-represent-one-dimensional-motion-of-a-particle",
        "status": "sarthaks_verified_acadxl_four_graphs_v8",
        "cdn": Q03_SARTHAKS_URL,
    },
    "q06": {
        "url": "https://www.sarthaks.com/3780633/object-dropped-from-height-at-point-its-kinetic-energy-is-three-times-its-potential-energy",
        "status": "sarthaks_option_latex_sqrt_dfrac",
    },
    "q13": {
        "url": "https://www.sarthaks.com/3784509/parallel-plate-capacitor-filled-equally-half-with-two-dielectrics-dielectric-constant",
        "status": "two_separate_stem_images_first_and_second_configuration",
    },
    "q19": {
        "url": "https://www.sarthaks.com/3784548/list-i-list-ii-a-0-1n-92-235-u-54-140-xe-38-94-sr-2-0-1-n-i-chemical-reaction",
        "status": "list_d_fixed_to_H_plus_He3_to_2D_endothermic",
    },
    "q22": {
        "url": "https://www.sarthaks.com/3784594/in-the-figure-shown-below-resistance-of-150-is-connected-in-series-ammeter-resistance-240",
        "status": "full_circuit_20V_scrubbed_v8",
    },
    "q23": {
        "url": "https://www.sarthaks.com/3784588/loop-abcda-carrying-current-placed-plane-consists-two-semi-circular-segments-radius-and",
        "status": "full_ABCDA_loop_scrubbed_v8",
    },
    "q40": {
        "url": "https://www.sarthaks.com/3784061/list-i-molecules-ion-a-pf5-b-sf6-list-ii-hybridisation-of-central-atom-i-dsp-2-ii-sp-3-d",
        "status": "sarthaks_match_list_latex",
    },
    "q42": {
        "url": "https://www.sarthaks.com/3784067/the-least-acidic-compound-among-the-following-is-a-eto-oh-b-so3h",
        "status": "scrubbed_structure_row_v8",
    },
    "q44": {
        "url": "https://www.sarthaks.com/3784028/identify-a-b-and-respectively-in-the-following-reaction-sequence-nano2-hcl-273-278-cl-ki-na",
        "status": "scrubbed_stem_and_option_figures_v8",
    },
    "q45": {
        "url": "https://www.sarthaks.com/3782521/identify-structure-of-l-fructose",
        "status": "scrubbed_fischer_option_figures_v8",
    },
    "q47": {
        "url": "https://www.sarthaks.com/?qa=blob&qa_blobid=9765327761676287630",
        "status": "piperazine_both_NH_scrubbed_v8",
    },
    "q57": {
        "url": "https://www.sarthaks.com/3784081/the-number-of-solutions-of-the-equation-2x-3tanx-x-2-2-2-3-2-is",
        "status": "text_only_no_chapter_image",
    },
    "q71": {
        "url": "https://www.sarthaks.com/3784297/if-the-number-of-seven-digit-numbers-such-that-the-sum-of-their-digits-is-even-is-m-n-10-n-m-n-1-2",
        "status": "text_only_no_chapter_image",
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


def crop_scrub_pad(
    page: Image.Image,
    box: tuple[int, int, int, int],
    *,
    threshold: int = 180,
    content_pad: int = 10,
    border: tuple[int, int, int, int] = (14, 14, 14, 14),
) -> Image.Image:
    raw = page.crop(box)
    scrubbed = scrub_to_white(raw, threshold=threshold)
    arr = np.asarray(scrubbed.convert("L"))
    ink = arr < 140
    ys, xs = np.where(ink)
    if len(xs) == 0:
        return ImageOps.expand(scrubbed, border=border, fill=(255, 255, 255))
    l = max(0, int(xs.min()) - content_pad)
    t = max(0, int(ys.min()) - content_pad)
    r = min(arr.shape[1], int(xs.max()) + 1 + content_pad)
    b = min(arr.shape[0], int(ys.max()) + 1 + content_pad)
    out = scrubbed.crop((l, t, r, b))
    return ImageOps.expand(out, border=border, fill=(255, 255, 255))


def install_asset(im: Image.Image, rel: str) -> None:
    for root in (PUBLIC, CRITICAL_DIR):
        if root is CRITICAL_DIR:
            dest = root / (rel[len("assets/") :] if rel.startswith("assets/") else rel)
        else:
            dest = root / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        if dest.is_symlink() or dest.exists():
            dest.unlink()
        im.save(dest, optimize=True)
    print(f"wrote {rel} {im.size[0]}x{im.size[1]}")


def ensure_assets() -> None:
    if not RENDERS.exists():
        raise SystemExit(f"missing renders: {RENDERS}")
    ARTIFACTS.mkdir(parents=True, exist_ok=True)
    (ARTIFACTS / "after").mkdir(parents=True, exist_ok=True)

    for name, (page_name, box, kw) in PAGE_CROPS.items():
        page = Image.open(RENDERS / page_name)
        im = crop_scrub_pad(page, box, threshold=kw.get("threshold", 180))
        rel = f"{ASSET_DIR}/{name}"
        install_asset(im, rel)
        im.save(ARTIFACTS / "after" / name)

    for out_name, src_name in ARTIFACT_SCRUB.items():
        src = ARTIFACT_ASSETS / src_name
        if not src.exists():
            raise SystemExit(f"missing artifact asset: {src}")
        scrubbed = scrub_to_white(Image.open(src), threshold=182)
        arr = np.asarray(scrubbed.convert("L"))
        ink = arr < 140
        ys, xs = np.where(ink)
        if len(xs):
            pad = 8
            l = max(0, int(xs.min()) - pad)
            t = max(0, int(ys.min()) - pad)
            r = min(arr.shape[1], int(xs.max()) + 1 + pad)
            b = min(arr.shape[0], int(ys.max()) + 1 + pad)
            scrubbed = ImageOps.expand(
                scrubbed.crop((l, t, r, b)), border=12, fill=(255, 255, 255)
            )
        rel = f"{ASSET_DIR}/{out_name}"
        install_asset(scrubbed, rel)
        scrubbed.save(ARTIFACTS / "after" / out_name)

    # Cache Sarthaks Q03 CDN for artifacts / cross-check (do not ship as primary)
    try:
        cache = ARTIFACTS / "sarthaks" / "q03_cloudfront.png"
        cache.parent.mkdir(parents=True, exist_ok=True)
        if not cache.exists() or cache.stat().st_size < 1000:
            urllib.request.urlretrieve(Q03_SARTHAKS_URL, cache)
            print("cached sarthaks q03", cache.stat().st_size)
    except Exception as exc:  # noqa: BLE001
        print("WARN sarthaks q03 CDN:", exc)


def apply_manual_fixes(paper: dict) -> list[dict]:
    by_no = {q["q_no"]: q for q in paper["questions"]}
    out: list[dict] = []

    # ---- Q01: readable match list (Sarthaks 3784522) ----
    q = deepcopy(by_no[1])
    q["id"] = f"{PAPER}:q01"
    q["stem"] = {
        "latex": (
            "Match List-I with List-II.\n\n"
            "\\begin{array}{ll}"
            "\\textbf{List-I} & \\textbf{List-II}\\\\"
            "\\mathrm{A.}\\ \\text{Gravitational constant} & "
            "\\mathrm{I.}\\ [LT^{-2}]\\\\"
            "\\mathrm{B.}\\ \\text{Gravitational potential energy} & "
            "\\mathrm{II.}\\ [L^{2}T^{-2}]\\\\"
            "\\mathrm{C.}\\ \\text{Gravitational potential} & "
            "\\mathrm{III.}\\ [ML^{2}T^{-2}]\\\\"
            "\\mathrm{D.}\\ \\text{Acceleration due to gravity} & "
            "\\mathrm{IV.}\\ [M^{-1}L^{3}T^{-2}]"
            "\\end{array}\n\n"
            "Choose the correct answer from the options given below:"
        ),
        "images": [],
    }
    q["options"] = [
        opt("A", "(A)-(IV), (B)-(III), (C)-(II), (D)-(I)"),
        opt("B", "(A)-(III), (B)-(II), (C)-(I), (D)-(IV)"),
        opt("C", "(A)-(II), (B)-(IV), (C)-(III), (D)-(I)"),
        opt("D", "(A)-(I), (B)-(III), (C)-(IV), (D)-(II)"),
    ]
    out.append(q)

    # ---- Q03: complete four-graph figure ----
    q = deepcopy(by_no[3])
    q["id"] = f"{PAPER}:q03"
    q["stem"] = {
        "latex": (
            "Which of the following curves possibly represent one-dimensional motion "
            "of a particle?\n\n"
            "Choose the correct answer from the options given below:"
        ),
        "images": [
            img(
                f"{ASSET_DIR}/q03_stem_figure_v8.png",
                "Four graphs (A)-(D): Phase-Time line; Velocity-displacement circle; "
                "Velocity-Time circle; Total distance-Time nondecreasing",
            )
        ],
    }
    q["options"] = [
        opt("A", "A, B and D only"),
        opt("B", "A, B and C only"),
        opt("C", "A and B only"),
        opt("D", "A, C and D only"),
    ]
    out.append(q)

    # ---- Q06: fix broken option latex (Sarthaks: S/4, sqrt(3gS/2)) ----
    q = deepcopy(by_no[6])
    q["id"] = f"{PAPER}:q06"
    q["stem"] = {
        "latex": (
            "A particle is released from height $S$ above the surface of the earth. "
            "At certain height its kinetic energy is three times its potential energy. "
            "The height from the surface of the earth and the speed of the particle at "
            "that instant are respectively:"
        ),
        "images": [],
    }
    q["options"] = [
        opt("A", r"$\dfrac{S}{2},\ \sqrt{\dfrac{3 g S}{2}}$"),
        opt("B", r"$\dfrac{S}{2},\ \dfrac{3 g S}{2}$"),
        opt("C", r"$\dfrac{S}{4},\ \dfrac{3 g S}{2}$"),
        opt("D", r"$\dfrac{S}{4},\ \sqrt{\dfrac{3 g S}{2}}$"),
    ]
    out.append(q)

    # ---- Q13: BOTH dielectric figures as separate stem images ----
    q = deepcopy(by_no[13])
    q["id"] = f"{PAPER}:q13"
    q["stem"] = {
        "latex": (
            "A parallel plate capacitor is filled equally (half) with two dielectrics of "
            "dielectric constant $\\epsilon_{1}$ and $\\epsilon_{2}$, as shown in figures. "
            "The distance between the plates is $d$ and area of each plate is $A$. "
            "If capacitance in first configuration and second configuration are $C_{1}$ "
            "and $C_{2}$ respectively, then $\\dfrac{C_{1}}{C_{2}}$ is:"
        ),
        "images": [
            img(
                f"{ASSET_DIR}/q13_stem_figure_first_v8.png",
                "First Configuration: stacked (series) dielectrics ε2 over ε1",
            ),
            img(
                f"{ASSET_DIR}/q13_stem_figure_second_v8.png",
                "Second Configuration: side-by-side (parallel) dielectrics ε2 | ε1",
            ),
        ],
    }
    # Option order matches Sarthaks (1)-(4); distractor D uses sum form (NTA/Dronacharya)
    q["options"] = [
        opt("A", r"$\dfrac{\epsilon_{1}\epsilon_{2}^{2}}{(\epsilon_{1}+\epsilon_{2})^{2}}$"),
        opt("B", r"$\dfrac{4\epsilon_{1}\epsilon_{2}}{(\epsilon_{1}+\epsilon_{2})^{2}}$"),
        opt("C", r"$\dfrac{\epsilon_{1}\epsilon_{2}}{\epsilon_{1}+\epsilon_{2}}$"),
        opt("D", r"$\dfrac{\epsilon_{0}(\epsilon_{1}+\epsilon_{2})}{2}$"),
    ]
    out.append(q)

    # ---- Q19: match list; List-D = H + He-3 → 2D (−ve Q) per Sarthaks ----
    q = deepcopy(by_no[19])
    q["id"] = f"{PAPER}:q19"
    q["stem"] = {
        "latex": (
            "Match List-I with List-II.\n\n"
            "\\begin{array}{ll}"
            "\\textbf{List-I} & \\textbf{List-II}\\\\"
            "\\mathrm{A.}\\ "
            "{}_{0}^{1}\\mathrm{n}+{}_{92}^{235}\\mathrm{U}"
            "\\rightarrow {}_{54}^{140}\\mathrm{Xe}+{}_{38}^{94}\\mathrm{Sr}"
            "+2\\,{}_{0}^{1}\\mathrm{n}"
            " & \\mathrm{I.}\\ \\text{Chemical reaction}\\\\"
            "\\mathrm{B.}\\ "
            "2\\mathrm{H}_{2}+\\mathrm{O}_{2}\\rightarrow 2\\mathrm{H}_{2}\\mathrm{O}"
            " & \\mathrm{II.}\\ \\text{Fusion with +ve Q value}\\\\"
            "\\mathrm{C.}\\ "
            "{}_{1}^{2}\\mathrm{H}+{}_{1}^{2}\\mathrm{H}"
            "\\rightarrow {}_{2}^{3}\\mathrm{He}+{}_{0}^{1}\\mathrm{n}"
            " & \\mathrm{III.}\\ \\text{Fission}\\\\"
            "\\mathrm{D.}\\ "
            "{}_{1}^{1}\\mathrm{H}+{}_{2}^{3}\\mathrm{He}"
            "\\rightarrow {}_{1}^{2}\\mathrm{H}+{}_{1}^{2}\\mathrm{H}"
            " & \\mathrm{IV.}\\ \\text{Fusion with -ve Q value}"
            "\\end{array}\n\n"
            "Choose the correct answer from the options given below:"
        ),
        "images": [],
    }
    q["options"] = [
        opt("A", "(A)-(II), (B)-(I), (C)-(III), (D)-(IV)"),
        opt("B", "(A)-(III), (B)-(I), (C)-(II), (D)-(IV)"),
        opt("C", "(A)-(II), (B)-(I), (C)-(IV), (D)-(III)"),
        opt("D", "(A)-(III), (B)-(I), (C)-(IV), (D)-(II)"),
    ]
    out.append(q)

    # ---- Q22: full circuit figure ----
    q = deepcopy(by_no[22])
    q["id"] = f"{PAPER}:q22"
    q["stem"] = {
        "latex": (
            "In the figure shown below, a resistance of $150.4\\,\\Omega$ is connected in "
            "series to an ammeter A of resistance $240\\,\\Omega$. A shunt resistance of "
            "$10\\,\\Omega$ is connected in parallel with the ammeter. The reading of the "
            "ammeter is $\\_\\_\\_\\_$ mA."
        ),
        "images": [
            img(
                f"{ASSET_DIR}/q22_stem_figure_v8.png",
                "20 V battery with 150.4 ohm series resistor; ammeter A shunted by 10 ohm",
            )
        ],
    }
    out.append(q)

    # ---- Q23: full loop figure ----
    q = deepcopy(by_no[23])
    q["id"] = f"{PAPER}:q23"
    q["stem"] = {
        "latex": (
            "A loop ABCDA, carrying current $I=12\\,\\mathrm{A}$, is placed in a plane, "
            "consists of two semi-circular segments of radius $R_{1}=6\\pi\\,\\mathrm{m}$ "
            "and $R_{2}=4\\pi\\,\\mathrm{m}$. The magnitude of the resultant magnetic field "
            "at center O is $k\\times 10^{-7}\\,\\mathrm{T}$. The value of $k$ is "
            "$\\_\\_\\_\\_$ "
            "(Given $\\mu_{0}=4\\pi\\times 10^{-7}\\,\\mathrm{T\\,m\\,A^{-1}}$)."
        ),
        "images": [
            img(
                f"{ASSET_DIR}/q23_stem_figure_v8.png",
                "Loop ABCDA with concentric semicircles R1 and R2 about center O",
            )
        ],
    }
    out.append(q)

    # ---- Q40: match list hybridisation ----
    q = deepcopy(by_no[40])
    q["id"] = f"{PAPER}:q40"
    q["stem"] = {
        "latex": (
            "Match List-I with List-II.\n\n"
            "\\begin{array}{ll}"
            "\\textbf{List-I (Molecules/ion)} & "
            "\\textbf{List-II (Hybridisation of central atom)}\\\\"
            "\\mathrm{A.}\\ \\mathrm{PF_{5}} & \\mathrm{I.}\\ \\mathrm{dsp^{2}}\\\\"
            "\\mathrm{B.}\\ \\mathrm{SF_{6}} & \\mathrm{II.}\\ \\mathrm{sp^{3}d}\\\\"
            "\\mathrm{C.}\\ \\mathrm{Ni(CO)_{4}} & \\mathrm{III.}\\ \\mathrm{sp^{3}d^{2}}\\\\"
            "\\mathrm{D.}\\ [\\mathrm{PtCl_{4}}]^{2-} & \\mathrm{IV.}\\ \\mathrm{sp^{3}}"
            "\\end{array}\n\n"
            "Choose the correct answer from the options given below:"
        ),
        "images": [],
    }
    q["options"] = [
        opt("A", "(A)-(II), (B)-(III), (C)-(IV), (D)-(I)"),
        opt("B", "(A)-(IV), (B)-(I), (C)-(II), (D)-(III)"),
        opt("C", "(A)-(I), (B)-(II), (C)-(III), (D)-(IV)"),
        opt("D", "(A)-(III), (B)-(I), (C)-(IV), (D)-(II)"),
    ]
    out.append(q)

    # ---- Q42: scrubbed acidity structures ----
    q = deepcopy(by_no[42])
    q["id"] = f"{PAPER}:q42"
    q["stem"] = {
        "latex": "The least acidic compound, among the following is:",
        "images": [
            img(
                f"{ASSET_DIR}/q42_stem_figure_v8.png",
                "(A) 3-ethoxyphenol; (B) PhSO3H; (C) carboxylic acid; (D) EtO2C-C≡CH",
            )
        ],
    }
    q["options"] = [
        opt("A", "D"),
        opt("B", "A"),
        opt("C", "B"),
        opt("D", "C"),
    ]
    out.append(q)

    # ---- Q44: reaction stem + option figures ----
    q = deepcopy(by_no[44])
    q["id"] = f"{PAPER}:q44"
    q["stem"] = {
        "latex": (
            "Identify [A], [B], and [C], respectively in the following reaction sequence:"
        ),
        "images": [
            img(
                f"{ASSET_DIR}/q44_stem_figure_v8.png",
                "[A] --NaNO2,HCl--> PhN2+Cl- --KI--> [B] --2Na dry ether--> [C]",
            )
        ],
    }
    q["options"] = [
        opt(
            "A",
            "",
            img(
                f"{ASSET_DIR}/q44_option_A_v8.png",
                "aniline; chlorobenzene; iodobenzene",
                role="option_figure",
            ),
        ),
        opt(
            "B",
            "",
            img(
                f"{ASSET_DIR}/q44_option_B_v8.png",
                "aniline; chlorobenzene; benzene",
                role="option_figure",
            ),
        ),
        opt(
            "C",
            "",
            img(
                f"{ASSET_DIR}/q44_option_C_v8.png",
                "aniline; iodobenzene; biphenyl",
                role="option_figure",
            ),
        ),
        opt(
            "D",
            "",
            img(
                f"{ASSET_DIR}/q44_option_D_v8.png",
                "nitrobenzene; iodobenzene; biphenyl",
                role="option_figure",
            ),
        ),
    ]
    out.append(q)

    # ---- Q45: L-fructose Fischer options ----
    q = deepcopy(by_no[45])
    q["id"] = f"{PAPER}:q45"
    q["stem"] = {
        "latex": "Which of the following is the correct structure of L-fructose?",
        "images": [],
    }
    q["options"] = [
        opt(
            "A",
            "",
            img(
                f"{ASSET_DIR}/q45_option_A_v8.png",
                "Fischer L-fructose candidate A",
                role="option_figure",
            ),
        ),
        opt(
            "B",
            "",
            img(
                f"{ASSET_DIR}/q45_option_B_v8.png",
                "Fischer L-fructose candidate B",
                role="option_figure",
            ),
        ),
        opt(
            "C",
            "",
            img(
                f"{ASSET_DIR}/q45_option_C_v8.png",
                "Fischer L-fructose candidate C",
                role="option_figure",
            ),
        ),
        opt(
            "D",
            "",
            img(
                f"{ASSET_DIR}/q45_option_D_v8.png",
                "Fischer L-fructose candidate D",
                role="option_figure",
            ),
        ),
    ]
    out.append(q)

    # ---- Q47: piperazine with both N–H ----
    q = deepcopy(by_no[47])
    q["id"] = f"{PAPER}:q47"
    q["stem"] = {
        "latex": (
            "During estimation of nitrogen by Dumas' method of compound X "
            "($0.42\\,\\mathrm{g}$): $\\_\\_\\_\\_$ mL of $\\mathrm{N_{2}}$ gas will be "
            "liberated at STP. (nearest integer)\n\n"
            "(Given molar mass in $\\mathrm{g\\,mol^{-1}}$: C:$12$, H:$1$, N:$14$)"
        ),
        "images": [
            img(
                f"{ASSET_DIR}/q47_stem_figure_v8.png",
                "Piperazine structure X (both N–H shown)",
            )
        ],
    }
    out.append(q)

    # ---- Q57: text-only; drop wrong chapter figure ----
    q = deepcopy(by_no[57])
    q["id"] = f"{PAPER}:q57"
    q["stem"] = {
        "latex": (
            "The number of solutions of the equation "
            "$2x+3\\tan x=\\pi,\\quad "
            "x\\in[-2\\pi,2\\pi]\\setminus"
            "\\left\\{\\pm\\dfrac{\\pi}{2},\\pm\\dfrac{3\\pi}{2}\\right\\}$ is"
        ),
        "images": [],
    }
    q["options"] = [
        opt("A", "$6$"),
        opt("B", "$5$"),
        opt("C", "$4$"),
        opt("D", "$3$"),
    ]
    out.append(q)

    # ---- Q71: text-only; drop wrong chapter figure ----
    q = deepcopy(by_no[71])
    q["id"] = f"{PAPER}:q71"
    q["stem"] = {
        "latex": (
            "If the number of seven-digit numbers, such that the sum of their digits is "
            "even, is $m\\cdot n\\cdot 10^{n}$; $m,n\\in\\{1,2,3,\\dots,9\\}$, then "
            "$m+n$ is equal to $\\_\\_\\_\\_$"
        ),
        "images": [],
    }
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
    items = [
        {"id": q["id"], "kind": "manual_apr3_s1_sarthaks", "note": "sarthaks figure/stem fix"}
        for q in manual
    ]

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

    scratch = ROOT / "seed" / "_critical_rebuild"
    if scratch.exists():
        shutil.rmtree(scratch)

    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(
        json.dumps(
            {
                "paper": PAPER,
                "manual_ids": ids,
                "assets": NEEDED_ASSETS,
                "items": items,
                "sarthaks": SARTHAKS_META,
                "notes": {
                    "q13": "two separate stem images: First + Second Configuration",
                    "q19": "List-D corrected to H + He-3 → 2D (−ve Q) per Sarthaks",
                    "q57_q71": "text-only; no misplaced chapter images",
                },
            },
            indent=2,
        )
        + "\n"
    )
    print(json.dumps({"manual": len(manual), "assets": len(NEEDED_ASSETS)}, indent=2))


if __name__ == "__main__":
    main()
