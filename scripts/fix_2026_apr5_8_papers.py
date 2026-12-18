#!/usr/bin/env python3
"""Fix JEE Main 2026 Apr 5 S2 / Apr 6 S1+S2 / Apr 8 S2 display errors."""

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
REPORT = ROOT / "seed" / "reports" / "fix_2026_apr5_8_papers.json"
PUBLIC = ROOT / "public"

PYQ_MASTER_PUBLIC = Path("/agent/repos/pyq-master/public")
ACADXL = Path("/opt/cursor/artifacts/jee-acadxl")
Q43_STEM_SRC = Path("/tmp/vis/q43_stem_final.png")

PAPER_IDS = {
    "jee-main-2026-05-april-shift-2": [1, 9, 31, 35, 62, 63],
    "jee-main-2026-06-april-shift-1": [27, 31, 40, 41, 43, 44, 45, 73],
    "jee-main-2026-06-april-shift-2": [1, 18, 31, 39, 66, 74],
    "jee-main-2026-08-april-shift-2": [20, 26, 27, 41, 42, 59, 60, 64],
}

# chapter peer sync when known from prior overlays / catalog
CHAPTER_PEERS: dict[str, str] = {}

NEEDED_ASSETS = [
    # Apr 6 S1 Q43
    "assets/full_papers/2026/jee-main-2026-06-april-shift-1/q43_stem_figure.png",
    "assets/full_papers/2026/jee-main-2026-06-april-shift-1/q43_option_A.png",
    "assets/full_papers/2026/jee-main-2026-06-april-shift-1/q43_option_B.png",
    "assets/full_papers/2026/jee-main-2026-06-april-shift-1/q43_option_C.png",
    "assets/full_papers/2026/jee-main-2026-06-april-shift-1/q43_option_D.png",
    # Apr 6 S2 Q18
    "assets/full_papers/2026/jee-main-2026-06-april-shift-2/q18_stem_figure.png",
    # Apr 8 S2 Q20
    "assets/full_papers/2026/jee-main-2026-08-april-shift-2/q20_stem_figure.png",
    "assets/full_papers/2026/jee-main-2026-08-april-shift-2/q20_option_A.png",
    "assets/full_papers/2026/jee-main-2026-08-april-shift-2/q20_option_B.png",
    "assets/full_papers/2026/jee-main-2026-08-april-shift-2/q20_option_C.png",
    "assets/full_papers/2026/jee-main-2026-08-april-shift-2/q20_option_D.png",
    # Apr 8 S2 Q41
    "assets/full_papers/2026/jee-main-2026-08-april-shift-2/q41_option_A.png",
    "assets/full_papers/2026/jee-main-2026-08-april-shift-2/q41_option_B.png",
    "assets/full_papers/2026/jee-main-2026-08-april-shift-2/q41_option_C.png",
    "assets/full_papers/2026/jee-main-2026-08-april-shift-2/q41_option_D.png",
    # Apr 8 S2 Q42
    "assets/full_papers/2026/jee-main-2026-08-april-shift-2/q42_stem_figure.png",
    "assets/full_papers/2026/jee-main-2026-08-april-shift-2/q42_option_A.png",
    "assets/full_papers/2026/jee-main-2026-08-april-shift-2/q42_option_B.png",
    "assets/full_papers/2026/jee-main-2026-08-april-shift-2/q42_option_C.png",
    "assets/full_papers/2026/jee-main-2026-08-april-shift-2/q42_option_D.png",
]

ASSET_SOURCES = [
    PUBLIC,
    PYQ_MASTER_PUBLIC,
    ACADXL,
]


def img(path: str, role: str, alt: str) -> dict:
    return {"path": path, "role": role, "alt": alt}


def opt(label: str, latex: str | None = None, image: dict | str | None = None) -> dict:
    return {"label": label, "latex": latex or "", "image": image}


FIXES: dict[str, dict] = {}


def register(qid: str, *, stem: str, options: list | None = None, images: list | None = None,
             answer: dict | None = None, solution: dict | None = None, note: str = "") -> None:
    FIXES[qid] = {
        "stem": stem,
        "images": images,
        "options": options,
        "answer": answer,
        "solution": solution,
        "note": note,
    }


# ---------- 2026-04-05 Shift 2 ----------
register(
    "jee-main-2026-05-april-shift-2:q01",
    stem=(
        "Choose the correct answer from the options given below:\n\n"
        "\\begin{array}{ll}\\textbf{List - I (SI Unit / Physical Quantity)} & "
        "\\textbf{List - II (In terms of }h, G, c\\textbf{)}\\\\"
        "\\mathrm{(A)}\\ \\text{Meter }(L) & "
        "\\mathrm{I.}\\ \\sqrt{\\dfrac{Gh}{c^{3}}}\\\\"
        "\\mathrm{(B)}\\ \\text{Second }(S) & "
        "\\mathrm{II.}\\ \\sqrt{\\dfrac{c^{5}}{Gh}}\\\\"
        "\\mathrm{(C)}\\ \\text{Kilogram }(M) & "
        "\\mathrm{III.}\\ \\sqrt{\\dfrac{Gh}{c^{5}}}\\\\"
        "\\mathrm{(D)}\\ \\text{Kelvin }(K) & "
        "\\mathrm{IV.}\\ \\sqrt{\\dfrac{hc}{G}}"
        "\\end{array}"
    ),
    options=[
        opt("A", "A-II, B-IV, C-I, D-III"),
        opt("B", "A-I, B-III, C-IV, D-III"),
        opt("C", "A-IV, B-I, C-II, D-III"),
        opt("D", "A-III, B-I, C-II, D-IV"),
    ],
    note="Match lists → KaTeX array; keep official option B wording",
)

register(
    "jee-main-2026-05-april-shift-2:q09",
    stem=(
        "Match List - I with List - II.\n\n"
        "\\begin{array}{ll}\\textbf{List - I} & \\textbf{List - II}\\\\"
        "\\mathrm{A.}\\ \\sin^{2}\\omega t & "
        "\\mathrm{I.}\\ \\text{Periodic with time period }"
        "T=\\dfrac{\\pi}{\\omega}\\text{ and SHM}\\\\"
        "\\mathrm{B.}\\ \\sin^{3}(2\\omega t) & "
        "\\mathrm{II.}\\ \\text{Periodic with time period }"
        "T=\\dfrac{\\pi}{\\omega}\\text{ but not SHM}\\\\"
        "\\mathrm{C.}\\ \\sin(\\omega t)+\\cos(\\pi\\omega t) & "
        "\\mathrm{III.}\\ \\text{Non-periodic}\\\\"
        "\\mathrm{D.}\\ \\cos\\omega t+\\cos 2\\omega t & "
        "\\mathrm{IV.}\\ \\text{Periodic with time period }"
        "T=\\dfrac{2\\pi}{\\omega}\\text{ but not SHM}"
        "\\end{array}"
    ),
    options=[
        opt("A", "A-III, B-I, C-IV, D-II"),
        opt("B", "A-II, B-I, C-III, D-IV"),
        opt("C", "A-III, B-II, C-IV, D-I"),
        opt("D", "A-II, B-I, C-IV, D-III"),
    ],
    note="Match lists → KaTeX array",
)

register(
    "jee-main-2026-05-april-shift-2:q31",
    stem=(
        "Consider the following data for the reaction "
        "$X_{2}(g)+Y_{2}(g)\\rightleftharpoons 2XY(g)$ at $600$ K. "
        "The $\\Delta_{r}G^{\\ominus}$ (in kJ mol$^{-1}$) for the reaction is:\n\n"
        "\\begin{array}{c|c|c}"
        "\\text{Compound} & "
        "\\Delta_{f}H_{600\\,\\mathrm{K}}^{\\ominus}\\ (\\mathrm{kJ\\,mol^{-1}}) & "
        "S_{600\\,\\mathrm{K}}^{\\ominus}\\ (\\mathrm{J\\,mol^{-1}\\,K^{-1}})\\\\\\hline "
        "XY(g) & 42 & 200\\\\"
        "X_{2}(g) & 8 & 140\\\\"
        "Y_{2}(g) & 80 & 250"
        "\\end{array}"
    ),
    options=[
        opt("A", "$-21000$"),
        opt("B", "$-10$"),
        opt("C", "$-1000$"),
        opt("D", "$-9.012$"),
    ],
    note="Unstick stem math; tabular → array",
)

register(
    "jee-main-2026-05-april-shift-2:q35",
    stem=(
        "Match List - I with List - II.\n\n"
        "\\begin{array}{ll}\\textbf{List - I (Purification technique)} & "
        "\\textbf{List - II (Used to separate)}\\\\"
        "\\mathrm{A.}\\ \\text{Simple distillation} & "
        "\\mathrm{I.}\\ \\text{Two liquids with large difference in boiling points}\\\\"
        "\\mathrm{B.}\\ \\text{Fractional distillation} & "
        "\\mathrm{II.}\\ \\text{Two liquids with close boiling points}\\\\"
        "\\mathrm{C.}\\ \\text{Steam distillation} & "
        "\\mathrm{III.}\\ \\text{Steam volatile compound}\\\\"
        "\\mathrm{D.}\\ \\text{Distillation under reduced pressure} & "
        "\\mathrm{IV.}\\ \\text{Liquid decomposing at its boiling point}"
        "\\end{array}"
    ),
    options=[
        opt("A", "A-II, B-III, C-I, D-IV"),
        opt("B", "A-I, B-II, C-III, D-IV"),
        opt("C", "A-II, B-IV, C-III, D-I"),
        opt("D", "A-IV, B-III, C-II, D-I"),
    ],
    note="Match lists → KaTeX array",
)

register(
    "jee-main-2026-05-april-shift-2:q62",
    stem=(
        "Let $M$ be a $3\\times 3$ matrix such that\n\n"
        "$M\\begin{pmatrix}1\\\\0\\\\0\\end{pmatrix}=\\begin{pmatrix}1\\\\2\\\\3\\end{pmatrix}$, "
        "$M\\begin{pmatrix}0\\\\1\\\\0\\end{pmatrix}=\\begin{pmatrix}0\\\\1\\\\2\\end{pmatrix}$ and "
        "$M\\begin{pmatrix}0\\\\0\\\\1\\end{pmatrix}=\\begin{pmatrix}-1\\\\1\\\\1\\end{pmatrix}$.\n\n"
        "If $M\\begin{pmatrix}x\\\\y\\\\z\\end{pmatrix}=\\begin{pmatrix}1\\\\7\\\\11\\end{pmatrix}$, "
        "then $x+y+z$ equals:"
    ),
    options=[opt("A", "$4$"), opt("B", "$5$"), opt("C", "$7$"), opt("D", "$11$")],
    note="Unstick matrix stem spacing",
)

register(
    "jee-main-2026-05-april-shift-2:q63",
    stem=(
        "If $f:\\mathbf{N}\\to\\mathbf{Z}$ is defined by\n\n"
        "$f(n)=\\begin{vmatrix}"
        "n & -1 & -5\\\\"
        "-2n^{2} & 3(2k+1) & 2k+1\\\\"
        "-3n^{3} & 3k(2k+1) & 3k(k+2)+1"
        "\\end{vmatrix}$, $k\\in\\mathbf{N}$,\n\n"
        "and $\\displaystyle\\sum_{n=1}^{k} f(n)=98$, then $k$ is equal to:"
    ),
    options=[opt("A", "$3$"), opt("B", "$4$"), opt("C", "$5$"), opt("D", "$6$")],
    note="Unstick determinant stem spacing",
)

# ---------- 2026-04-06 Shift 1 ----------
register(
    "jee-main-2026-06-april-shift-1:q27",
    stem=(
        "Match List-I with List-II:\n\n"
        "\\begin{array}{ll}\\textbf{List-I (Orbital)} & "
        "\\textbf{List-II (Radial nodes and nodal plane)}\\\\"
        "\\mathrm{A.}\\ 2s & \\mathrm{I.}\\ 1\\text{ Radial node + No nodal plane}\\\\"
        "\\mathrm{B.}\\ 3s & \\mathrm{II.}\\ 2\\text{ Radial nodes + No nodal plane}\\\\"
        "\\mathrm{C.}\\ 3p & \\mathrm{III.}\\ 1\\text{ Radial node + one nodal plane}\\\\"
        "\\mathrm{D.}\\ 4d & \\mathrm{IV.}\\ 1\\text{ Radial node + two nodal planes}"
        "\\end{array}"
    ),
    options=[
        opt("A", "A-IV, B-I, C-III, D-II"),
        opt("B", "A-IV, B-II, C-III, D-I"),
        opt("C", "A-III, B-I, C-IV, D-II"),
        opt("D", "A-I, B-II, C-III, D-IV"),
    ],
    note="Replace literal \\\\n match OCR with array",
)

register(
    "jee-main-2026-06-april-shift-1:q31",
    stem=(
        "Arrange the following isothermal processes in order of the magnitude of the work "
        "($p$-$V$) involved between states $1$ and $2$.\n\n"
        "A. Expansion in single stage $w_{A}$\n\n"
        "B. Expansion in multi stages $w_{B}$\n\n"
        "C. Compression in single stage $w_{C}$\n\n"
        "D. Compression in multi stages $w_{D}$\n\n"
        "Choose the correct option."
    ),
    options=[
        opt("A", "$|w_{B}| > |w_{A}| > |w_{C}| > |w_{D}|$"),
        opt("B", "$|w_{C}| > |w_{D}| > |w_{A}| > |w_{B}|$"),
        opt("C", "$|w_{C}| > |w_{D}| > |w_{B}| > |w_{A}|$"),
        opt("D", "$|w_{B}| > |w_{A}| > |w_{D}| > |w_{C}|$"),
    ],
    note="Unstick \\n / $ glue in isothermal work ranking stem",
)

register(
    "jee-main-2026-06-april-shift-1:q40",
    stem=(
        "Which of the following are true about the energy of the given $d$-orbitals "
        "of a tetrahedral complex?\n\n"
        "A. $d_{xy}=d_{xz}>d_{x^{2}-y^{2}}$\n\n"
        "B. $d_{xy}=d_{yz}>d_{z^{2}}$\n\n"
        "C. $d_{x^{2}-y^{2}}>d_{z^{2}}>d_{xz}$\n\n"
        "D. $d_{x^{2}-y^{2}}=d_{z^{2}}<d_{xz}$\n\n"
        "Choose the correct answer from the given below:"
    ),
    options=[
        opt("A", "$A$, $B$ and $D$ only"),
        opt("B", "$A$ and $B$ only"),
        opt("C", "$B$ and $D$ only"),
        opt("D", "$B$, $C$ and $D$ only"),
    ],
    note="Unstick d-orbital inequalities; remove literal \\n",
)

register(
    "jee-main-2026-06-april-shift-1:q41",
    stem=(
        "Match List-I with List-II:\n\n"
        "\\begin{array}{ll}"
        "\\textbf{List-I (Electronic configuration of tetrahedral metal ion)} & "
        "\\textbf{List-II (CFSE in }\\Delta_{t}\\textbf{)}\\\\"
        "\\mathrm{A.}\\ d^{2} & \\mathrm{I.}\\ -0.6\\\\"
        "\\mathrm{B.}\\ d^{4} & \\mathrm{II.}\\ -0.8\\\\"
        "\\mathrm{C.}\\ d^{6} & \\mathrm{III.}\\ -1.2\\\\"
        "\\mathrm{D.}\\ d^{8} & \\mathrm{IV.}\\ -0.4"
        "\\end{array}"
    ),
    options=[
        opt("A", "A-III, B-IV, C-II, D-I"),
        opt("B", "A-III, B-I, C-IV, D-II"),
        opt("C", "A-III, B-IV, C-I, D-II"),
        opt("D", "A-II, B-I, C-IV, D-III"),
    ],
    note="Match CFSE lists → array",
)

register(
    "jee-main-2026-06-april-shift-1:q43",
    stem="Consider the following sequence of reactions. The major product $P$ is:",
    images=[
        img(
            "assets/full_papers/2026/jee-main-2026-06-april-shift-1/q43_stem_figure.png",
            "stem_figure",
            "tert-Butanol --(i) Cu/573 K (ii) H+, PhCOOH--> P",
        )
    ],
    options=[
        opt(
            "A",
            "",
            img(
                "assets/full_papers/2026/jee-main-2026-06-april-shift-1/q43_option_A.png",
                "option_figure",
                "para-tert-butylbenzoic acid",
            ),
        ),
        opt(
            "B",
            "",
            img(
                "assets/full_papers/2026/jee-main-2026-06-april-shift-1/q43_option_B.png",
                "option_figure",
                "meta-tert-butylbenzoic acid",
            ),
        ),
        opt(
            "C",
            "",
            img(
                "assets/full_papers/2026/jee-main-2026-06-april-shift-1/q43_option_C.png",
                "option_figure",
                "tert-butyl benzoate",
            ),
        ),
        opt(
            "D",
            "",
            img(
                "assets/full_papers/2026/jee-main-2026-06-april-shift-1/q43_option_D.png",
                "option_figure",
                "2-methylallyl benzoate",
            ),
        ),
    ],
    note="Recrop stem figure; ship PNG option/stem assets (replace jpg-only pack)",
)

register(
    "jee-main-2026-06-april-shift-1:q44",
    stem=(
        "Match List-I with List-II:\n\n"
        "\\begin{array}{ll}\\textbf{List-I (Amino acid)} & "
        "\\textbf{List-II (Positive reaction / Test for functional group)}\\\\"
        "\\mathrm{A.}\\ \\text{Glutamine} & \\mathrm{I.}\\ \\text{Hinsberg's test}\\\\"
        "\\mathrm{B.}\\ \\text{Lysine} & \\mathrm{II.}\\ \\text{Ceric ammonium nitrate test}\\\\"
        "\\mathrm{C.}\\ \\text{Tyrosine} & \\mathrm{III.}\\ \\text{Neutral }\\mathrm{FeCl}_{3}\\text{ test}\\\\"
        "\\mathrm{D.}\\ \\text{Serine} & \\mathrm{IV.}\\ \\text{Hoffmann bromamide degradation}"
        "\\end{array}"
    ),
    options=[
        opt("A", "A-IV, B-II, C-I, D-III"),
        opt("B", "A-IV, B-I, C-II, D-III"),
        opt("C", "A-III, B-II, C-I, D-IV"),
        opt("D", "A-IV, B-I, C-III, D-II"),
    ],
    note="Match amino-acid tests → array; fix FeCl3 spacing",
)

register(
    "jee-main-2026-06-april-shift-1:q45",
    stem=(
        "Match List-I with List-II:\n\n"
        "\\begin{array}{ll}\\textbf{List-I (Deficiency Disease)} & "
        "\\textbf{List-II (Vitamin)}\\\\"
        "\\mathrm{A.}\\ \\text{Scurvy} & \\mathrm{I.}\\ \\text{Ascorbic Acid}\\\\"
        "\\mathrm{B.}\\ \\text{Convulsions} & \\mathrm{II.}\\ \\text{Pyridoxine}\\\\"
        "\\mathrm{C.}\\ \\text{Cheilosis} & \\mathrm{III.}\\ \\text{Riboflavin}\\\\"
        "\\mathrm{D.}\\ \\text{Xerophthalmia} & \\mathrm{IV.}\\ \\text{Vitamin A}"
        "\\end{array}"
    ),
    options=[
        opt("A", "A-I, B-III, C-II, D-IV"),
        opt("B", "A-I, B-III, C-IV, D-II"),
        opt("C", "A-III, B-I, C-IV, D-II"),
        opt("D", "A-I, B-II, C-III, D-IV"),
    ],
    answer={"correct_option": "D", "correct_value": None, "tolerance": None},
    solution={
        "latex": (
            "Scurvy $\\leftrightarrow$ Ascorbic acid (Vitamin C); "
            "Convulsions $\\leftrightarrow$ Pyridoxine (Vitamin B$_6$); "
            "Cheilosis $\\leftrightarrow$ Riboflavin (Vitamin B$_2$); "
            "Xerophthalmia $\\leftrightarrow$ Vitamin A. "
            "Matching: A-I, B-II, C-III, D-IV."
        ),
        "status": "ready",
        "images": [],
    },
    note="Restore OCR-garbled vitamin deficiency match from extracted source",
)

register(
    "jee-main-2026-06-april-shift-1:q73",
    stem=(
        "Let $A=\\begin{bmatrix}-1 & 1 & -1\\\\ 1 & 0 & 1\\\\ 0 & 0 & 1\\end{bmatrix}$ satisfy\n\n"
        "$A^{2}+\\alpha(\\mathrm{adj}(\\mathrm{adj}(A)))"
        "+\\beta(\\mathrm{adj}(A)(\\mathrm{adj}(\\mathrm{adj}(A))))"
        "=\\begin{bmatrix}2 & -2 & 2\\\\ -2 & 0 & -1\\\\ 0 & 0 & -1\\end{bmatrix}$ "
        "for some $\\alpha,\\beta\\in\\mathbb{R}$. "
        "Then $(\\alpha-\\beta)^{2}$ is equal to ________."
    ),
    options=[],
    note="Unstick adj/matrix latex for numerical",
)

# ---------- 2026-04-06 Shift 2 ----------
register(
    "jee-main-2026-06-april-shift-2:q01",
    stem=(
        "Match List - I with List - II.\n\n"
        "\\begin{array}{ll}\\textbf{List - I} & \\textbf{List - II (Dimensional Formula)}\\\\"
        "\\mathrm{A.}\\ \\text{Boltzmann constant} & \\mathrm{I.}\\ [ML^{2}T^{-2}K^{-1}]\\\\"
        "\\mathrm{B.}\\ \\text{Stefan's constant} & \\mathrm{II.}\\ [ML^{0}T^{-3}K^{-4}]\\\\"
        "\\mathrm{C.}\\ \\text{Planck's constant} & \\mathrm{III.}\\ [ML^{2}T^{-1}]\\\\"
        "\\mathrm{D.}\\ \\text{Gravitational constant} & \\mathrm{IV.}\\ [M^{-1}L^{3}T^{-2}]"
        "\\end{array}\n\n"
        "Choose the correct answer from the options given below:"
    ),
    options=[
        opt("A", "A-I, B-II, C-III, D-IV"),
        opt("B", "A-IV, B-III, C-II, D-I"),
        opt("C", "A-III, B-IV, C-II, D-I"),
        opt("D", "A-II, B-I, C-IV, D-III"),
    ],
    note="tabular → array for constants match",
)

register(
    "jee-main-2026-06-april-shift-2:q18",
    stem=(
        "In a Young double slit experiment, the wavelength of incident light is $6000$ Å, "
        "the separation between slits $S_{1}$ and $S_{2}$ is $5$ cm and the distance between "
        "slits plane and screen is $50$ cm, as shown in the figure below. "
        "If the resultant intensity at $P$ is equal to the intensity due to individual slits, "
        "the path difference between interfering waves is ________ Å."
    ),
    images=[
        img(
            "assets/full_papers/2026/jee-main-2026-06-april-shift-2/q18_stem_figure.png",
            "stem_figure",
            "YDSE: source S (λ=6000 Å), slits S1 S2, screen at 50 cm with points O' and P",
        )
    ],
    options=[
        opt("A", "$4000$"),
        opt("B", "$3000$"),
        opt("C", "$2000$"),
        opt("D", "$1000$"),
    ],
    note="Unstick stem; ship missing YDSE figure",
)

register(
    "jee-main-2026-06-april-shift-2:q31",
    stem=(
        "Match List - I with List - II.\n\n"
        "\\begin{array}{ll}\\textbf{List - I (Isothermal process)} & "
        "\\textbf{List - II (Expression)}\\\\"
        "\\mathrm{A.}\\ \\text{Reversible expansion} & "
        "\\mathrm{I.}\\ q=nRT\\ln\\dfrac{V_{2}}{V_{1}}\\\\"
        "\\mathrm{B.}\\ \\text{Free expansion} & \\mathrm{II.}\\ q=0\\\\"
        "\\mathrm{C.}\\ \\text{Irreversible Compression} & "
        "\\mathrm{III.}\\ w=-P_{\\mathrm{ext}}(V_{2}-V_{1})\\\\"
        "\\mathrm{D.}\\ \\text{Cyclic reversible} & "
        "\\mathrm{IV.}\\ \\oint\\dfrac{dq_{\\mathrm{rev}}}{T}=0"
        "\\end{array}\n\n"
        "Choose the correct answer from the options given below:"
    ),
    options=[
        opt("A", "A-II, B-III, C-I, D-IV"),
        opt("B", "A-II, B-I, C-IV, D-III"),
        opt("C", "A-II, B-I, C-III, D-IV"),
        opt("D", "A-I, B-II, C-III, D-IV"),
    ],
    note="tabular → array for isothermal process match",
)

register(
    "jee-main-2026-06-april-shift-2:q39",
    stem=(
        "The correct order of first ($\\Delta_{i}H_{1}$) and second ($\\Delta_{i}H_{2}$) "
        "ionisation enthalpy values of Cr and Mn are:\n\n"
        "A. $\\Delta_{i}H_{1}:\\mathrm{Cr}>\\mathrm{Mn}$\n\n"
        "B. $\\Delta_{i}H_{2}:\\mathrm{Cr}>\\mathrm{Mn}$\n\n"
        "C. $\\Delta_{i}H_{1}:\\mathrm{Mn}>\\mathrm{Cr}$\n\n"
        "D. $\\Delta_{i}H_{2}:\\mathrm{Mn}>\\mathrm{Cr}$\n\n"
        "Choose the correct answer from the options given below:"
    ),
    options=[
        opt("A", "A and B only"),
        opt("B", "B and C only"),
        opt("C", "A and D only"),
        opt("D", "C and D only"),
    ],
    note="Remove literal \\n; tidy Delta_i H statements",
)

register(
    "jee-main-2026-06-april-shift-2:q66",
    stem=(
        "Let $A=\\begin{bmatrix}1 & 3 & -1\\\\ 2 & 1 & \\alpha\\\\ 0 & 1 & -1\\end{bmatrix}$ "
        "be a singular matrix. Let "
        "$f(x)=\\displaystyle\\int_{0}^{x}(t^{2}+2t+3)\\,dt$, $x\\in[1,\\alpha]$. "
        "If $M$ and $m$ are respectively the maximum and the minimum values of $f$ in "
        "$[1,\\alpha]$, then $3(M-m)$ is equal to:"
    ),
    options=[
        opt("A", "$64$"),
        opt("B", "$68$"),
        opt("C", "$72$"),
        opt("D", "$76$"),
    ],
    note="Unstick singular-matrix / integral stem",
)

register(
    "jee-main-2026-06-april-shift-2:q74",
    stem=(
        "Let "
        "$f(x)=\\begin{cases}x^{3}+8, & x<0\\\\ x^{2}-4, & x\\ge 0\\end{cases}$ "
        "and "
        "$g(x)=\\begin{cases}(x-8)^{1/3}, & x<0\\\\ (x+4)^{1/2}, & x\\ge 0\\end{cases}$. "
        "Then the number of points, where the function $g\\circ f$ is discontinuous, is ________."
    ),
    options=[],
    note="Unstick piecewise cases; use commas in case rows",
)

# ---------- 2026-04-08 Shift 2 ----------
register(
    "jee-main-2026-08-april-shift-2:q20",
    stem="The output $Y$ for the given inputs $A$ and $B$ to the circuit is:",
    images=[
        img(
            "assets/full_papers/2026/jee-main-2026-08-april-shift-2/q20_stem_figure.png",
            "stem_figure",
            "Input waveforms A,B vs t(s) and logic circuit feeding OR of AND(A,B) and AND(NOT A,B)",
        )
    ],
    options=[
        opt(
            "A",
            "",
            img(
                "assets/full_papers/2026/jee-main-2026-08-april-shift-2/q20_option_A.png",
                "option_figure",
                "Option A waveform",
            ),
        ),
        opt(
            "B",
            "",
            img(
                "assets/full_papers/2026/jee-main-2026-08-april-shift-2/q20_option_B.png",
                "option_figure",
                "Option B waveform",
            ),
        ),
        opt(
            "C",
            "",
            img(
                "assets/full_papers/2026/jee-main-2026-08-april-shift-2/q20_option_C.png",
                "option_figure",
                "Option C waveform",
            ),
        ),
        opt(
            "D",
            "",
            img(
                "assets/full_papers/2026/jee-main-2026-08-april-shift-2/q20_option_D.png",
                "option_figure",
                "Option D waveform",
            ),
        ),
    ],
    note="Normalize option image objects; ship missing logic waveform assets",
)

register(
    "jee-main-2026-08-april-shift-2:q26",
    stem=(
        "Match List-I with List-II.\n\n"
        "\\begin{array}{ll}\\textbf{List-I (Mass of substance)} & "
        "\\textbf{List-II (Number of atoms)}\\\\"
        "\\mathrm{A.}\\ 1.8\\,\\mathrm{mg}\\text{ water} & "
        "\\mathrm{I.}\\ 3\\times 10^{-4}\\times N_{A}\\\\"
        "\\mathrm{B.}\\ 9.8\\,\\mathrm{mg}\\text{ sulphuric acid} & "
        "\\mathrm{II.}\\ 7\\times 10^{-4}\\times N_{A}\\\\"
        "\\mathrm{C.}\\ 1.8\\,\\mathrm{mg}\\text{ carbon} & "
        "\\mathrm{III.}\\ 1.5\\times 10^{-4}\\times N_{A}\\\\"
        "\\mathrm{D.}\\ 5.85\\,\\mathrm{mg}\\text{ salt (NaCl)} & "
        "\\mathrm{IV.}\\ 2\\times 10^{-4}\\times N_{A}"
        "\\end{array}\n\n"
        "Choose the correct answer from the options given below:"
    ),
    options=[
        opt("A", "A-IV, B-III, C-I, D-II"),
        opt("B", "A-III, B-II, C-IV, D-I"),
        opt("C", "A-I, B-II, C-III, D-IV"),
        opt("D", "A-III, B-IV, C-I, D-II"),
    ],
    note="Match atom-count lists → array; fix NaCl spacing",
)

register(
    "jee-main-2026-08-april-shift-2:q27",
    stem=(
        "Match List-I with List-II.\n\n"
        "\\begin{array}{ll}\\textbf{List-I (Electronic configuration, }n=2\\textbf{)} & "
        "\\textbf{List-II (}1^{\\mathrm{st}}\\textbf{ Ionization Energy in }\\mathrm{kJ\\,mol^{-1}}\\textbf{)}\\\\"
        "\\mathrm{A.}\\ ns^{2}\\ (\\mathrm{Be}) & \\mathrm{I.}\\ 899\\\\"
        "\\mathrm{B.}\\ ns^{2}np^{1}\\ (\\mathrm{B}) & \\mathrm{II.}\\ 800\\\\"
        "\\mathrm{C.}\\ ns^{2}np^{3}\\ (\\mathrm{N}) & \\mathrm{III.}\\ 1402\\\\"
        "\\mathrm{D.}\\ ns^{2}np^{6}\\ (\\mathrm{Ne}) & \\mathrm{IV.}\\ 2080"
        "\\end{array}\n\n"
        "Choose the correct answer from the options given below:"
    ),
    options=[
        opt("A", "A-I, B-II, C-III, D-IV"),
        opt("B", "A-IV, B-III, C-II, D-I"),
        opt("C", "A-III, B-II, C-IV, D-I"),
        opt("D", "A-III, B-II, C-I, D-IV"),
    ],
    note="Match IE lists → array",
)

register(
    "jee-main-2026-08-april-shift-2:q41",
    stem="The major product of which of the following reaction is not obtained by rearrangement reaction?",
    options=[
        opt(
            "A",
            "",
            img(
                "assets/full_papers/2026/jee-main-2026-08-april-shift-2/q41_option_A.png",
                "option_figure",
                "Option A reaction",
            ),
        ),
        opt(
            "B",
            "",
            img(
                "assets/full_papers/2026/jee-main-2026-08-april-shift-2/q41_option_B.png",
                "option_figure",
                "Option B reaction",
            ),
        ),
        opt(
            "C",
            "",
            img(
                "assets/full_papers/2026/jee-main-2026-08-april-shift-2/q41_option_C.png",
                "option_figure",
                "Option C reaction",
            ),
        ),
        opt(
            "D",
            "",
            img(
                "assets/full_papers/2026/jee-main-2026-08-april-shift-2/q41_option_D.png",
                "option_figure",
                "Option D reaction",
            ),
        ),
    ],
    note="Ship missing rearrangement option figures; normalize image objects",
)

register(
    "jee-main-2026-08-april-shift-2:q42",
    stem="Consider the following reaction. The major product $(P)$ formed is:",
    images=[
        img(
            "assets/full_papers/2026/jee-main-2026-08-april-shift-2/q42_stem_figure.png",
            "stem_figure",
            "N-substituted 2-piperidinone with side-chain CHO; reagents (i) NaBH4/MeOH (ii) NaOH(aq), Delta (iii) H3O+",
        )
    ],
    options=[
        opt(
            "A",
            "",
            img(
                "assets/full_papers/2026/jee-main-2026-08-april-shift-2/q42_option_A.png",
                "option_figure",
                "Option A product",
            ),
        ),
        opt(
            "B",
            "",
            img(
                "assets/full_papers/2026/jee-main-2026-08-april-shift-2/q42_option_B.png",
                "option_figure",
                "Option B product",
            ),
        ),
        opt(
            "C",
            "",
            img(
                "assets/full_papers/2026/jee-main-2026-08-april-shift-2/q42_option_C.png",
                "option_figure",
                "Option C product",
            ),
        ),
        opt(
            "D",
            "",
            img(
                "assets/full_papers/2026/jee-main-2026-08-april-shift-2/q42_option_D.png",
                "option_figure",
                "Option D product",
            ),
        ),
    ],
    note="Ship PNG stem/options (replace jpg-only stem); normalize image objects",
)

register(
    "jee-main-2026-08-april-shift-2:q59",
    stem=(
        "Consider the relation $R$ on the set $\\{-2,-1,0,1,2\\}$ defined by "
        "$(a,b)\\in R$ if and only if $1+ab>0$. Then, among the statements:\n\n"
        "I. The number of elements in $R$ is $17$\n\n"
        "II. $R$ is an equivalence relation"
    ),
    options=[
        opt("A", "Only I is true"),
        opt("B", "Only II is true"),
        opt("C", "Both I and II are true"),
        opt("D", "Neither I nor II is true"),
    ],
    note="Unstick relation stem; restore statement II formatting",
)

register(
    "jee-main-2026-08-april-shift-2:q60",
    stem=(
        "Let $A=\\begin{bmatrix}\\alpha & 1 & 2\\\\ 2 & 3 & 0\\\\ 0 & 4 & 5\\end{bmatrix}$ and "
        "$B=\\begin{bmatrix}1 & 0 & 0\\\\ 0 & -5\\alpha & 0\\\\ 0 & 4\\alpha & -2\\alpha\\end{bmatrix}"
        "+\\mathrm{adj}(A)$. "
        "If $\\det(B)=66$, then $\\det(\\mathrm{adj}(A))$ equals:"
    ),
    options=[
        opt("A", "$289$"),
        opt("B", "$361$"),
        opt("C", "$441$"),
        opt("D", "$529$"),
    ],
    note="Unstick adj/det matrix stem",
)

register(
    "jee-main-2026-08-april-shift-2:q64",
    stem=(
        "Let "
        "$f(x)=\\begin{cases}"
        "\\dfrac{1}{3}, & x\\le \\pi/2\\\\"
        "\\dfrac{b(1-\\sin x)}{(\\pi-2x)^{2}}, & x>\\pi/2"
        "\\end{cases}$. "
        "If $f$ is continuous at $x=\\pi/2$, then the value of "
        "$\\displaystyle\\int_{0}^{3b-6}|x^{2}+2x-3|\\,dx$ is:"
    ),
    options=[
        opt("A", "$5$"),
        opt("B", "$2$"),
        opt("C", "$3$"),
        opt("D", "$4$"),
    ],
    note="Unstick piecewise continuity/integral stem",
)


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
    staged: list[str] = []
    # Prefer recropped Q43 stem
    if Q43_STEM_SRC.exists():
        dest = PUBLIC / "assets/full_papers/2026/jee-main-2026-06-april-shift-1/q43_stem_figure.png"
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(Q43_STEM_SRC, dest)
        staged.append(str(dest.relative_to(PUBLIC)))
        # keep pyq-master in sync when present
        if PYQ_MASTER_PUBLIC.exists():
            mdest = PYQ_MASTER_PUBLIC / dest.relative_to(PUBLIC)
            mdest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(Q43_STEM_SRC, mdest)

    for rel in NEEDED_ASSETS:
        if rel.endswith("q43_stem_figure.png") and Q43_STEM_SRC.exists():
            continue
        src = find_asset(rel)
        if not src:
            print("WARN missing", rel)
            continue
        dest = PUBLIC / rel
        # Always prefer requested extension when source matches; if only jpg exists for png
        # request, convert by copying bytes under the png path only when source is already png.
        if src.suffix.lower() != Path(rel).suffix.lower():
            # Keep canonical png path in bank; copy source as-is only if we can use same bytes.
            # For jpg→png naming mismatch, still publish under the bank's png path by copying
            # the jpg bytes with a png name only when Image can re-encode.
            try:
                from PIL import Image

                dest.parent.mkdir(parents=True, exist_ok=True)
                Image.open(src).convert("RGBA").save(dest, format="PNG")
            except Exception as exc:  # noqa: BLE001
                print("WARN convert failed", rel, exc)
                dest = PUBLIC / str(Path(rel).with_suffix(src.suffix))
                dest.parent.mkdir(parents=True, exist_ok=True)
                if src.resolve() != dest.resolve():
                    shutil.copy2(src, dest)
        else:
            dest.parent.mkdir(parents=True, exist_ok=True)
            if src.resolve() != dest.resolve():
                shutil.copy2(src, dest)
        staged.append(str(dest.relative_to(PUBLIC)))
        if PYQ_MASTER_PUBLIC.exists():
            mdest = PYQ_MASTER_PUBLIC / dest.relative_to(PUBLIC)
            mdest.parent.mkdir(parents=True, exist_ok=True)
            if dest.exists() and dest.resolve() != mdest.resolve():
                shutil.copy2(dest, mdest)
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
    print(f"critical tar {CRITICAL_TAR.stat().st_size / 1e6:.1f} MB")


def apply_fix(q: dict, fix: dict) -> dict:
    out = deepcopy(q)
    out["stem"] = {
        "latex": fix["stem"],
        "images": fix["images"] if fix["images"] is not None else deepcopy(q.get("stem", {}).get("images") or []),
    }
    if fix["options"] is not None:
        out["options"] = deepcopy(fix["options"])
    if fix["answer"] is not None:
        out["answer"] = deepcopy(fix["answer"])
    if fix["solution"] is not None:
        out["solution"] = deepcopy(fix["solution"])
    return out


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
            qid = f"{pid}:q{n:02d}"
            # bank ids use zero-padded qNN
            fix = FIXES.get(qid)
            if not fix:
                # also try unpadded for safety
                fix = FIXES.get(f"{pid}:q{n}")
            if not fix:
                raise SystemExit(f"missing fix for {qid}")
            q = apply_fix(by_no[n], fix)
            q["id"] = qid
            # write back into bank paper
            for i, old in enumerate(paper["questions"]):
                if old["q_no"] == n:
                    paper["questions"][i] = deepcopy(q)
                    break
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
            items.append({"id": qid, "peer": peer, "note": fix["note"], "stem": fix["stem"][:120]})

    tmp = BANK_PATH.with_suffix(".gz.tmp")
    with gzip.open(tmp, "wt", encoding="utf-8") as f:
        json.dump(bank, f, ensure_ascii=False, separators=(",", ":"))
    tmp.replace(BANK_PATH)

    # pyq-master bank sync for the same paper questions when present
    master_bank = Path("/agent/repos/pyq-master/seed/bank.json.gz")
    if master_bank.exists():
        with gzip.open(master_bank, "rt", encoding="utf-8") as f:
            mb = json.load(f)
        mp = {p["id"]: p for p in mb["papers"]}
        changed = False
        for q in payload:
            if ":" not in q["id"] or q["id"].count(":") != 1:
                continue
            pid, qpart = q["id"].split(":")
            if pid not in mp:
                continue
            n = int(qpart[1:])
            for i, old in enumerate(mp[pid]["questions"]):
                if old.get("q_no") == n:
                    mp[pid]["questions"][i] = deepcopy(q)
                    changed = True
                    break
        if changed:
            mtmp = master_bank.with_suffix(".gz.tmp")
            with gzip.open(mtmp, "wt", encoding="utf-8") as f:
                json.dump(mb, f, ensure_ascii=False, separators=(",", ":"))
            mtmp.replace(master_bank)
            print("synced pyq-master bank.json.gz")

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
    print(
        json.dumps(
            {
                "fixed": sum(len(v) for v in PAPER_IDS.values()),
                "overlay": len(payload),
                "assets": len(staged),
            }
        )
    )


if __name__ == "__main__":
    main()
