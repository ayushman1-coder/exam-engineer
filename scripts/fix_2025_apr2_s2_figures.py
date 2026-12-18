#!/usr/bin/env python3
"""Fix JEE Main 2025-04-02 Shift 2 (Afternoon) figure/stem issues.

Paper: jee-main-2025-2-apr-shift-2

- Q19: clean OCR spacing + MeV option latex
- Q22: recrop wheel figure without \"No solution stored…\" UI bleed; scrub watermark
- Q26: replace wrong stem crop with full 2p_x orbital figure; clean stem latex
- Q27: move misplaced chapter solution image from stem → solution
- Q30: full recrop of Haber-process option graphs A–D; scrub
- Q41: user-friendly match-list stem/options
- Q46: figure-only reaction scheme (no \"Consider the above…\" text)
- Q51: full 8-box figure recrop; scrub
- Q70: user-friendly bags table stem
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
# Plain inspectable tree (replaces assets-critical.tar.gz after guest/security harden).
CRITICAL_DIR = ROOT / "seed" / "assets-critical"
REPORT = ROOT / "seed" / "reports" / "fix_2025_apr2_s2_figures.json"
PUBLIC = ROOT / "public"

PAPER = "jee-main-2025-2-apr-shift-2"
ASSET_DIR = f"assets/full_papers/2025/{PAPER}"
RENDERS = Path(
    "/opt/cursor/artifacts/jee-acadxl/renders/full_papers/2025/jee-main-2025-2-apr-shift-2"
)

# Import scrub helper next to this script
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from scrub_watermarks import scrub_to_white  # noqa: E402

NEEDED_ASSETS = [
    f"{ASSET_DIR}/q22_stem_figure_v6.png",
    f"{ASSET_DIR}/q26_stem_figure_v6.png",
    f"{ASSET_DIR}/q27_solution_figure_v6.png",
    f"{ASSET_DIR}/q30_option_A_v6.png",
    f"{ASSET_DIR}/q30_option_B_v6.png",
    f"{ASSET_DIR}/q30_option_C_v6.png",
    f"{ASSET_DIR}/q30_option_D_v6.png",
    f"{ASSET_DIR}/q46_stem_figure_v6.png",
    f"{ASSET_DIR}/q51_stem_figure_v6.png",
]

# page, box (L,T,R,B), scrub kwargs
CROPS: dict[str, tuple[str, tuple[int, int, int, int], dict]] = {
    "q22_stem_figure_v6.png": ("page-08.png", (130, 815, 470, 1035), {"threshold": 185}),
    "q26_stem_figure_v6.png": ("page-09.png", (152, 1045, 490, 1235), {"threshold": 185}),
    "q30_option_A_v6.png": ("page-11.png", (55, 100, 590, 365), {"threshold": 185}),
    "q30_option_B_v6.png": ("page-11.png", (610, 100, 1160, 365), {"threshold": 185}),
    "q30_option_C_v6.png": ("page-11.png", (55, 380, 590, 665), {"threshold": 185}),
    "q30_option_D_v6.png": ("page-11.png", (610, 380, 1160, 665), {"threshold": 185}),
    "q46_stem_figure_v6.png": ("page-19.png", (100, 392, 870, 502), {"threshold": 190}),
    "q51_stem_figure_v6.png": ("page-21.png", (125, 100, 395, 255), {"threshold": 185}),
}

CH_SOL_SRC = (
    ROOT
    / "public/assets/chapters/chemistry/classification-of-elements-and-periodicity-in-properties"
    / "q163_stem_figure_v5.png"
)
CH_SOL_SRC_FALLBACK = CH_SOL_SRC.with_name("q163_stem_figure.png")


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
    """Copy updated public assets into seed/assets-critical/ for publish extract."""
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

    for name, (page, box, kw) in CROPS.items():
        raw = Image.open(RENDERS / page).crop(box)
        scrubbed = scrub_to_white(raw, **kw)
        if name.startswith("q26_"):
            # Drop any residual bottom stem-bleed pixels
            import numpy as np

            arr = np.asarray(scrubbed).copy()
            arr[-6:, :, :] = 255
            scrubbed = Image.fromarray(arr)
        scrubbed.save(out_dir / name)
        print("wrote", name, scrubbed.size)

    # Q27 solution figure from previously misplaced chapter asset
    src = CH_SOL_SRC if CH_SOL_SRC.exists() else CH_SOL_SRC_FALLBACK
    if not src.exists():
        raise SystemExit(f"missing Q27 solution source: {src}")
    sol = scrub_to_white(Image.open(src), threshold=168)
    sol.save(out_dir / "q27_solution_figure_v6.png")
    print("wrote q27_solution_figure_v6.png", sol.size)


def apply_manual_fixes(paper: dict) -> list[dict]:
    by_no = {q["q_no"]: q for q in paper["questions"]}
    out: list[dict] = []

    # ---- Q19: clean stem + options (text MeV; no figures on paper) ----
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

    # ---- Q22: clean wheel figure (no UI bleed) ----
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
                f"{ASSET_DIR}/q22_stem_figure_v6.png",
                "Wheel suspended from ceiling with string pulled by 10 N tangentially",
            )
        ],
    }
    out.append(q)

    # ---- Q26: correct 2p_x orbital figure + cleaned statements ----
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
                f"{ASSET_DIR}/q26_stem_figure_v6.png",
                "Boundary surface diagram of the 2p_x orbital on cartesian axes",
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

    # ---- Q27: drop wrong stem image; attach as solution figure ----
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
    sol_latex = (q.get("solution") or {}).get("latex") or (
        "A = N ($1s^{2}2s^{2}2p^{3}$, EN ≈ 3.0); "
        "B = O ($1s^{2}2s^{2}2p^{4}$, EN ≈ 3.5); "
        "C = F ($1s^{2}2s^{2}2p^{5}$, EN ≈ 4.0); "
        "D = C ($1s^{2}2s^{2}2p^{2}$, EN ≈ 2.5). "
        "Increasing electronegativity: $D < A < B < C$."
    )
    q["solution"] = {
        "latex": sol_latex,
        "status": "ready",
        "images": [
            img(
                f"{ASSET_DIR}/q27_solution_figure_v6.png",
                "Solution figure previously attached to stem (moved out of stem)",
                role="solution_figure",
            )
        ],
    }
    out.append(q)

    # ---- Q30: full option graph crops ----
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
                f"{ASSET_DIR}/q30_option_A_v6.png",
                "Haber process thermodynamic plots option A",
                role="option_figure",
            ),
        ),
        opt(
            "B",
            "",
            img(
                f"{ASSET_DIR}/q30_option_B_v6.png",
                "Haber process thermodynamic plots option B",
                role="option_figure",
            ),
        ),
        opt(
            "C",
            "",
            img(
                f"{ASSET_DIR}/q30_option_C_v6.png",
                "Haber process thermodynamic plots option C",
                role="option_figure",
            ),
        ),
        opt(
            "D",
            "",
            img(
                f"{ASSET_DIR}/q30_option_D_v6.png",
                "Haber process thermodynamic plots option D",
                role="option_figure",
            ),
        ),
    ]
    out.append(q)

    # ---- Q41: readable match list ----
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
            "\\xrightarrow{\\mathrm{Cu/HCl}}"
            "\\mathrm{ArCl}+\\mathrm{N}_{2}\\uparrow+\\mathrm{CuX}"
            " & \\mathrm{II.}\\ \\text{Finkelstein reaction}\\\\"
            "\\mathrm{C.}\\ "
            "\\mathrm{C}_{2}\\mathrm{H}_{5}\\mathrm{Br}+\\mathrm{NaI}"
            "\\xrightarrow{\\text{Dry acetone}}"
            "\\mathrm{C}_{2}\\mathrm{H}_{5}\\mathrm{I}+\\mathrm{NaBr}"
            " & \\mathrm{III.}\\ \\text{Fittig reaction}\\\\"
            "\\mathrm{D.}\\ "
            "\\mathrm{CH}_{3}\\mathrm{C(OH)(CH}_{3}\\mathrm{)CH}_{3}"
            "\\xrightarrow{\\mathrm{HCl/ZnCl}_{2}}"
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

    # ---- Q46: figure-only scheme + cleaned stem text ----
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
                f"{ASSET_DIR}/q46_stem_figure_v6.png",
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
                f"{ASSET_DIR}/q51_stem_figure_v6.png",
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

    # ---- Q70: readable bags table ----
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
    items = [{"id": q["id"], "kind": "manual_apr2_s2", "note": "figure/stem fix"} for q in manual]

    # Also patch matching chapter copies by id suffix when present
    for ch in bank.get("chapters") or []:
        for idx, target in enumerate(ch.get("questions") or []):
            qid = target.get("id") or ""
            # Keep chapter bank in sync only for exact same paper-derived ids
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
    # Drop leftover tar rebuild scratch from older scripts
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
            },
            indent=2,
        )
        + "\n"
    )
    print(json.dumps({"manual": len(manual), "assets": len(NEEDED_ASSETS)}, indent=2))


if __name__ == "__main__":
    main()
