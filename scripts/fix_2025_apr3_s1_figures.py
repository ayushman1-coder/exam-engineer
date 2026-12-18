#!/usr/bin/env python3
"""Fix JEE Main 2025-04-03 Shift 1 (Morning) figure/stem issues.

Paper: jee-main-2025-3-apr-shift-1

- Q13: BOTH dielectric capacitor figures (series + parallel) — prior asset had only one
- Q03: complete four-graph stem figure (Phase/Velocity/Total-distance)
- Q22: full circuit including 20 V battery
- Q23: full ABCDA semicircle loop (not a partial arc crop)
- Q42/Q44/Q45/Q47: scrubbed structure/option figures
- Q06: repair broken option latex (missing \\ on sqrt/dfrac)
- Q01/Q19/Q40: user-friendly match-list stems (List-I layout, ν, spacing)
- Q57/Q71: remove wrongly attached chapter stem images
"""

from __future__ import annotations

import gzip
import json
import shutil
from copy import deepcopy
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
BANK_PATH = ROOT / "seed" / "bank.json.gz"
OVERLAY_PATH = ROOT / "seed" / "repairs" / "all_subjects_changed_questions.json"
REPAIR_IDS = ROOT / "seed" / "repair-ids.json"
ALL_IDS = ROOT / "seed" / "all-subjects-repair-ids.json"
CRITICAL_DIR = ROOT / "seed" / "assets-critical"
REPORT = ROOT / "seed" / "reports" / "fix_2025_apr3_s1_figures.json"
PUBLIC = ROOT / "public"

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

NEEDED_ASSETS = [
    f"{ASSET_DIR}/q03_stem_figure_v6.png",
    f"{ASSET_DIR}/q13_stem_figure_v6.png",
    f"{ASSET_DIR}/q22_stem_figure_v6.png",
    f"{ASSET_DIR}/q23_stem_figure_v6.png",
    f"{ASSET_DIR}/q42_stem_figure_v6.png",
    f"{ASSET_DIR}/q44_stem_figure_v6.png",
    f"{ASSET_DIR}/q44_option_A_v6.png",
    f"{ASSET_DIR}/q44_option_B_v6.png",
    f"{ASSET_DIR}/q44_option_C_v6.png",
    f"{ASSET_DIR}/q44_option_D_v6.png",
    f"{ASSET_DIR}/q45_option_A_v6.png",
    f"{ASSET_DIR}/q45_option_B_v6.png",
    f"{ASSET_DIR}/q45_option_C_v6.png",
    f"{ASSET_DIR}/q45_option_D_v6.png",
    f"{ASSET_DIR}/q47_stem_figure_v6.png",
]

# page crop boxes (L,T,R,B) + scrub kwargs — OCR/landmark verified
PAGE_CROPS: dict[str, tuple[str, tuple[int, int, int, int], dict]] = {
    "q03_stem_figure_v6.png": ("page-02.png", (160, 55, 1080, 940), {"threshold": 192}),
    "q13_stem_figure_v6.png": ("page-07.png", (150, 700, 720, 1245), {"threshold": 188}),
    "q22_stem_figure_v6.png": ("page-11.png", (220, 155, 640, 490), {"threshold": 180}),
    "q23_stem_figure_v6.png": ("page-11.png", (155, 840, 535, 1070), {"threshold": 180}),
    "q47_stem_figure_v6.png": ("page-21.png", (175, 100, 340, 340), {"threshold": 185}),
    "q44_option_C_v6.png": ("page-19.png", (130, 470, 640, 585), {"threshold": 185}),
    "q44_option_D_v6.png": ("page-19.png", (640, 470, 1140, 585), {"threshold": 185}),
}

# Prefer AcadXL extracted assets when already complete (then scrub)
ARTIFACT_SCRUB: dict[str, str] = {
    "q42_stem_figure_v6.png": "q42_stem_figure.png",
    "q44_stem_figure_v6.png": "q44_stem_figure.png",
    "q44_option_A_v6.png": "q44_option_A.png",
    "q44_option_B_v6.png": "q44_option_B.png",
    "q45_option_A_v6.png": "q45_option_A.png",
    "q45_option_B_v6.png": "q45_option_B.png",
    "q45_option_C_v6.png": "q45_option_C.png",
    "q45_option_D_v6.png": "q45_option_D.png",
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


def ensure_assets() -> None:
    out_dir = PUBLIC / ASSET_DIR
    out_dir.mkdir(parents=True, exist_ok=True)
    if not RENDERS.exists():
        raise SystemExit(f"missing renders: {RENDERS}")

    for name, (page, box, kw) in PAGE_CROPS.items():
        raw = Image.open(RENDERS / page).crop(box)
        scrubbed = scrub_to_white(raw, **kw)
        scrubbed.save(out_dir / name)
        print("wrote", name, scrubbed.size, "from", page)

    for out_name, src_name in ARTIFACT_SCRUB.items():
        src = ARTIFACT_ASSETS / src_name
        if not src.exists():
            raise SystemExit(f"missing artifact asset: {src}")
        scrubbed = scrub_to_white(Image.open(src), threshold=185)
        scrubbed.save(out_dir / out_name)
        print("wrote", out_name, scrubbed.size, "from artifact", src_name)


def apply_manual_fixes(paper: dict) -> list[dict]:
    by_no = {q["q_no"]: q for q in paper["questions"]}
    out: list[dict] = []

    # ---- Q01: readable match list ----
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
                f"{ASSET_DIR}/q03_stem_figure_v6.png",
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

    # ---- Q06: fix broken option latex ----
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

    # ---- Q13: BOTH dielectric figures ----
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
                f"{ASSET_DIR}/q13_stem_figure_v6.png",
                "First configuration: stacked (series) dielectrics; "
                "Second configuration: side-by-side (parallel) dielectrics",
            )
        ],
    }
    q["options"] = [
        opt("A", r"$\dfrac{\epsilon_{1}\epsilon_{2}^{2}}{(\epsilon_{1}+\epsilon_{2})^{2}}$"),
        opt("B", r"$\dfrac{4\epsilon_{1}\epsilon_{2}}{(\epsilon_{1}+\epsilon_{2})^{2}}$"),
        opt("C", r"$\dfrac{\epsilon_{1}\epsilon_{2}}{\epsilon_{1}+\epsilon_{2}}$"),
        opt("D", r"$\dfrac{\epsilon_{0}(\epsilon_{1}+\epsilon_{2})}{2}$"),
    ]
    out.append(q)

    # ---- Q19: match list + neutrino glyph ----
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
            "{}_{1}^{1}\\mathrm{H}+{}_{1}^{1}\\mathrm{H}"
            "\\rightarrow {}_{1}^{2}\\mathrm{H}+{}_{1}^{0}e^{+}+\\nu"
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
                f"{ASSET_DIR}/q22_stem_figure_v6.png",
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
                f"{ASSET_DIR}/q23_stem_figure_v6.png",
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
                f"{ASSET_DIR}/q42_stem_figure_v6.png",
                "(A) 3-ethoxyphenol; (B) PhSO3H; (C) butanoic acid; (D) EtO2C-C≡CH",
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
                f"{ASSET_DIR}/q44_stem_figure_v6.png",
                "[A] --NaNO2,HCl--> PhN2+Cl- --KI--> [B] --2Na dry ether--> [C]",
            )
        ],
    }
    q["options"] = [
        opt(
            "A",
            "",
            img(
                f"{ASSET_DIR}/q44_option_A_v6.png",
                "aniline; chlorobenzene; iodobenzene",
                role="option_figure",
            ),
        ),
        opt(
            "B",
            "",
            img(
                f"{ASSET_DIR}/q44_option_B_v6.png",
                "aniline; chlorobenzene; benzene",
                role="option_figure",
            ),
        ),
        opt(
            "C",
            "",
            img(
                f"{ASSET_DIR}/q44_option_C_v6.png",
                "aniline; iodobenzene; biphenyl",
                role="option_figure",
            ),
        ),
        opt(
            "D",
            "",
            img(
                f"{ASSET_DIR}/q44_option_D_v6.png",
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
                f"{ASSET_DIR}/q45_option_A_v6.png",
                "Fischer L-fructose candidate A",
                role="option_figure",
            ),
        ),
        opt(
            "B",
            "",
            img(
                f"{ASSET_DIR}/q45_option_B_v6.png",
                "Fischer L-fructose candidate B",
                role="option_figure",
            ),
        ),
        opt(
            "C",
            "",
            img(
                f"{ASSET_DIR}/q45_option_C_v6.png",
                "Fischer L-fructose candidate C",
                role="option_figure",
            ),
        ),
        opt(
            "D",
            "",
            img(
                f"{ASSET_DIR}/q45_option_D_v6.png",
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
                f"{ASSET_DIR}/q47_stem_figure_v6.png",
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
        {"id": q["id"], "kind": "manual_apr3_s1", "note": "figure/stem fix"}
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
    sync_critical_tree(NEEDED_ASSETS)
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
                "notes": {
                    "q13": "both dielectric configurations in one stem figure",
                    "q57_q71": "removed misplaced chapter stem images",
                    "q06": "fixed missing backslashes on sqrt/dfrac options",
                },
            },
            indent=2,
        )
        + "\n"
    )
    print(json.dumps({"manual": len(manual), "assets": len(NEEDED_ASSETS)}, indent=2))


if __name__ == "__main__":
    main()
