#!/usr/bin/env python3
"""Fix JEE Main 2026 Jan 21–23 + Apr 6/8 display issues (match lists, stems, figures)."""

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
REPORT = ROOT / "seed" / "reports" / "fix_2026_jan_apr_more.json"
PUBLIC = ROOT / "public"

FIXES: dict[str, dict] = {}


def img(path: str, role: str, alt: str) -> dict:
    return {"path": path, "role": role, "alt": alt}


def opt(label: str, latex: str | None = None, image: dict | None = None) -> dict:
    return {"label": label, "latex": latex or "", "image": image}


def register(
    qid: str,
    *,
    stem: str,
    options: list | None = None,
    images: list | None = None,
    note: str = "",
) -> None:
    FIXES[qid] = {
        "stem": stem,
        "images": images,
        "options": options,
        "note": note,
    }


def truth(rows: list[tuple[int, int, int]]) -> str:
    body = "\\\\".join(f"{n} & {m} & {z}" for n, m, z in rows)
    return (
        "\\begin{array}{c|c|c} n & m & z\\\\\\hline "
        + body
        + "\\end{array}"
    )


# ---------- 2026-01-21 Shift 2 ----------
register(
    "jee-main-2026-21-january-shift-2:q29",
    stem=(
        "The correct increasing order of "
        "$\\mathrm{C}-\\mathrm{H}$ (A), "
        "$\\mathrm{C}-\\mathrm{O}$ (B), "
        "$\\mathrm{C}=\\mathrm{O}$ (C) and "
        "$\\mathrm{C}\\equiv\\mathrm{N}$ (D) "
        "bonds in terms of covalent bond length is:"
    ),
    options=[
        opt("A", "$D < C < A < B$"),
        opt("B", "$A < D < C < B$"),
        opt("C", "$D < C < B < A$"),
        opt("D", "$A < B < C < D$"),
    ],
    note="Unstick A/B/C/D bond labels onto one readable line",
)

register(
    "jee-main-2026-21-january-shift-2:q34",
    stem=(
        "Match List-I with List-II.\n\n"
        "List-I (Pair of Compounds)\n"
        "A. 2-Methylpropene and but-1-ene\n"
        "B. Cis-but-2-ene and trans-but-2-ene\n"
        "C. 2-Butanol and diethyl ether\n"
        "D. But-1-ene and but-2-ene\n\n"
        "List-II (Type of Isomers)\n"
        "I. Stereoisomers\n"
        "II. Position isomers\n"
        "III. Chain isomers\n"
        "IV. Functional group isomers\n\n"
        "Choose the correct answer from the options given below:"
    ),
    options=[
        opt("A", "A-II, B-I, C-IV, D-III"),
        opt("B", "A-III, B-I, C-II, D-IV"),
        opt("C", "A-I, B-IV, C-III, D-II"),
        opt("D", "A-III, B-I, C-IV, D-II"),
    ],
    note="Match-list stem → vertical List-I / List-II rows",
)

register(
    "jee-main-2026-21-january-shift-2:q35",
    stem="For a closed circuit Daniell cell, which of the following plots is the accurate one at a given temperature?",
    images=[],
    options=[
        opt("A", "", img("assets/full_papers/2026/jee-main-2026-21-january-shift-2/q35_opt_a_v3.png", "option_figure", "q35 option A")),
        opt("B", "", img("assets/full_papers/2026/jee-main-2026-21-january-shift-2/q35_opt_b_v3.png", "option_figure", "q35 option B")),
        opt("C", "", img("assets/full_papers/2026/jee-main-2026-21-january-shift-2/q35_opt_c_v3.png", "option_figure", "q35 option C")),
        opt("D", "", img("assets/full_papers/2026/jee-main-2026-21-january-shift-2/q35_opt_d_v3.png", "option_figure", "q35 option D")),
    ],
    note="Option plots → scrubbed v3 figures",
)

register(
    "jee-main-2026-21-january-shift-2:q40",
    stem="The correct order of reactivity of the following benzyl halides towards reaction with $\\mathrm{KCN}$ is:",
    images=[
        img(
            "assets/full_papers/2026/jee-main-2026-21-january-shift-2/q40_stem_v3.png",
            "stem_figure",
            "Four benzyl bromides: a p-OH, b p-NH2, c p-NO2, d m-NO2",
        )
    ],
    options=[
        opt("A", "$b > a > c > d$"),
        opt("B", "$b > a > d > c$"),
        opt("C", "$a > b > d > c$"),
        opt("D", "$a > b > c > d$"),
    ],
    note="Stem figure → scrubbed v3",
)

register(
    "jee-main-2026-21-january-shift-2:q42",
    stem=(
        "Match List-I with List-II.\n\n"
        "List-I (Reagents)\n"
        "A. $\\mathrm{H}_{2}$, Pd–BaSO$_{4}$\n"
        "B. SnCl$_{2}$, $\\mathrm{HCl}$\n"
        "C. CrO$_{2}$Cl$_{2}$, CS$_{2}$\n"
        "D. CO, $\\mathrm{HCl}$, anhyd. AlCl$_{3}$\n\n"
        "List-II (Reaction Name involving aldehydes)\n"
        "I. Etard reaction\n"
        "II. Rosenmund reduction\n"
        "III. Gattermann–Koch reaction\n"
        "IV. Stephen reaction\n\n"
        "Choose the correct answer from the options given below:"
    ),
    options=[
        opt("A", "A-IV, B-III, C-I, D-II"),
        opt("B", "A-II, B-IV, C-I, D-III"),
        opt("C", "A-IV, B-I, C-II, D-III"),
        opt("D", "A-II, B-III, C-IV, D-I"),
    ],
    note="Match-list reagents → vertical rows",
)

register(
    "jee-main-2026-21-january-shift-2:q47",
    stem=(
        "The osmotic pressure of a living cell is $12$ atm at $300$ K. "
        "The strength of sodium chloride solution that is isotonic with the living cell "
        "at this temperature is ____ g L$^{-1}$. (Nearest integer)\n\n"
        "Given: $R = 0.08$ L atm K$^{-1}$ mol$^{-1}$. "
        "Assume complete dissociation of NaCl. "
        "Molar masses of Na and Cl are $23$ and $35.5$ g mol$^{-1}$ respectively."
    ),
    options=None,
    note="Numerical stem spacing / given data on separate readable lines",
)

# ---------- 2026-01-22 Shift 1 ----------
register(
    "jee-main-2026-22-january-shift-1:q01",
    stem=(
        "Match List-I with List-II.\n\n"
        "List-I\n"
        "A. Spring constant\n"
        "B. Thermal conductivity\n"
        "C. Boltzmann constant\n"
        "D. Inductive reactance\n\n"
        "List-II\n"
        "I. $\\mathrm{ML^{2}T^{-2}K^{-1}}$\n"
        "II. $\\mathrm{ML^{0}T^{-2}}$\n"
        "III. $\\mathrm{ML^{2}T^{-3}A^{-2}}$\n"
        "IV. $\\mathrm{MLT^{-3}K^{-1}}$\n\n"
        "Choose the correct answer from the options given below:"
    ),
    options=[
        opt("A", "A-II, B-IV, C-I, D-III"),
        opt("B", "A-I, B-IV, C-II, D-III"),
        opt("C", "A-II, B-I, C-IV, D-III"),
        opt("D", "A-III, B-II, C-IV, D-I"),
    ],
    note="Physics match-list → vertical rows",
)

register(
    "jee-main-2026-22-january-shift-1:q20",
    stem=(
        "Find the correct combination of $A$, $B$, $C$ and $D$ inputs "
        "which can cause the LED to glow."
    ),
    images=[
        img(
            "assets/full_papers/2026/jee-main-2026-22-january-shift-1/q20_stem_v3.png",
            "stem_figure",
            "Logic circuit with NAND/NOT on A,B into NAND; OR on C,D; LED between outputs",
        )
    ],
    options=[
        opt("A", "$A B C D = 1101$"),
        opt("B", "$A B C D = 0011$"),
        opt("C", "$A B C D = 1000$"),
        opt("D", "$A B C D = 0100$"),
    ],
    note="Mention A,B,C,D explicitly in stem/options; scrubbed circuit figure",
)

register(
    "jee-main-2026-22-january-shift-1:q31",
    stem=(
        "Match List-I with List-II.\n\n"
        "List-I (Thermodynamic Process)\n"
        "A. Work done in reversible isothermal expansion of $2\\,\\mathrm{mol}$ ideal gas "
        "from $2\\,\\mathrm{dm^{3}}$ to $20\\,\\mathrm{dm^{3}}$ at $300\\,\\mathrm{K}$\n"
        "B. Work done in irreversible isothermal expansion of $1\\,\\mathrm{mol}$ ideal gas "
        "from $1\\,\\mathrm{m^{3}}$ to $3\\,\\mathrm{m^{3}}$ at $300\\,\\mathrm{K}$ "
        "against constant pressure $3\\,\\mathrm{kPa}$\n"
        "C. Change in internal energy for adiabatic expansion of $1\\,\\mathrm{mol}$ ideal gas, "
        "$\\Delta T = 320\\,\\mathrm{K}$, $\\bar{C}_{V} = \\dfrac{3}{2}R$\n"
        "D. Change in enthalpy at constant pressure of $1\\,\\mathrm{mol}$ ideal gas, "
        "$\\Delta T = 337\\,\\mathrm{K}$, $\\bar{C}_{p} = \\dfrac{5}{2}R$\n\n"
        "List-II (Magnitude in kJ)\n"
        "I. $4$\n"
        "II. $11.5$\n"
        "III. $6$\n"
        "IV. $7$\n\n"
        "Choose the correct answer from the options given below:"
    ),
    options=[
        opt("A", "A-II, B-III, C-I, D-IV"),
        opt("B", "A-III, B-II, C-IV, D-I"),
        opt("C", "A-II, B-I, C-III, D-IV"),
        opt("D", "A-I, B-II, C-III, D-IV"),
    ],
    note="Long match rows on separate lines",
)

register(
    "jee-main-2026-22-january-shift-1:q34",
    stem=(
        "Consider a solution of $\\mathrm{CO_{2}}(g)$ dissolved in water in a closed container. "
        "Which one of the following plots correctly represents variation of "
        "$\\log$(partial pressure of $\\mathrm{CO_{2}}$ in vapour phase above water) [$y$-axis] "
        "with $\\log$(mole fraction of $\\mathrm{CO_{2}}$ in water) [$x$-axis] at $25^{\\circ}\\mathrm{C}$?"
    ),
    images=[],
    options=[
        opt("A", "", img("assets/full_papers/2026/jee-main-2026-22-january-shift-1/q34_opt_a_v3.png", "option_figure", "q34 option A")),
        opt("B", "", img("assets/full_papers/2026/jee-main-2026-22-january-shift-1/q34_opt_b_v3.png", "option_figure", "q34 option B")),
        opt("C", "", img("assets/full_papers/2026/jee-main-2026-22-january-shift-1/q34_opt_c_v3.png", "option_figure", "q34 option C")),
        opt("D", "", img("assets/full_papers/2026/jee-main-2026-22-january-shift-1/q34_opt_d_v3.png", "option_figure", "q34 option D")),
    ],
    note="Option plots → scrubbed v3",
)

register(
    "jee-main-2026-22-january-shift-1:q43",
    stem=(
        "Match List-I with List-II.\n\n"
        "List-I (Reagents)\n"
        "A. $\\mathrm{NH_{2}NH_{2}}$, $\\mathrm{KOH}$\n"
        "B. $\\mathrm{Ag(NH_{3})_{2}OH}$\n"
        "C. Aq. $\\mathrm{CuSO_{4}}$, sodium potassium tartrate, $\\mathrm{KOH}$\n"
        "D. $\\mathrm{Zn}$–$\\mathrm{Hg}$, $\\mathrm{HCl}$\n\n"
        "List-II (Name of reaction involving carbonyl compounds)\n"
        "I. Tollen's test\n"
        "II. Clemmensen reduction\n"
        "III. Wolff–Kishner reduction\n"
        "IV. Fehling's test\n\n"
        "Choose the correct answer from the options given below:"
    ),
    options=[
        opt("A", "A-II, B-I, C-IV, D-III"),
        opt("B", "A-III, B-IV, C-I, D-II"),
        opt("C", "A-III, B-I, C-IV, D-II"),
        opt("D", "A-IV, B-III, C-II, D-I"),
    ],
    note="Match-list reagents → vertical rows",
)

# ---------- 2026-01-22 Shift 2 ----------
register(
    "jee-main-2026-22-january-shift-2:q08",
    stem=(
        "Using a simple pendulum experiment, $g$ is determined by measuring its time period $T$. "
        "Which of the following plots represents the correct relation between the pendulum length $L$ "
        "and time period $T$?"
    ),
    images=[],
    options=[
        opt("A", "", img("assets/full_papers/2026/jee-main-2026-22-january-shift-2/q08_opt_a_v3.png", "option_figure", "q08 option A")),
        opt("B", "", img("assets/full_papers/2026/jee-main-2026-22-january-shift-2/q08_opt_b_v3.png", "option_figure", "q08 option B")),
        opt("C", "", img("assets/full_papers/2026/jee-main-2026-22-january-shift-2/q08_opt_c_v3.png", "option_figure", "q08 option C")),
        opt("D", "", img("assets/full_papers/2026/jee-main-2026-22-january-shift-2/q08_opt_d_v3.png", "option_figure", "q08 option D")),
    ],
    note="Pendulum L–T option plots → scrubbed v3",
)

register(
    "jee-main-2026-22-january-shift-2:q17",
    stem=(
        "Which of the following are true for a single slit diffraction?\n\n"
        "A. Width of central maxima increases with increase in wavelength keeping slit width constant.\n"
        "B. Width of central maxima increases with decrease in wavelength keeping slit width constant.\n"
        "C. Width of central maxima increases with decrease in slit width at constant wavelength.\n"
        "D. Width of central maxima increases with increase in slit width at constant wavelength.\n"
        "E. Brightness of central maxima increases for decrease in wavelength at constant slit width.\n\n"
        "Choose the correct answer from the options given below:"
    ),
    options=[
        opt("A", "A, C, E only"),
        opt("B", "A, D only"),
        opt("C", "B, D only"),
        opt("D", "B, C only"),
    ],
    note="Statement A–E each on its own line",
)

register(
    "jee-main-2026-22-january-shift-2:q20",
    stem="The correct truth table for the given input data of the following logic gate is:",
    images=[
        img(
            "assets/full_papers/2026/jee-main-2026-22-january-shift-2/q20_stem_v3.png",
            "stem_figure",
            "Logic circuit: AND(A,B)→NOT; OR(C,D); AND of those → NOT → Y",
        )
    ],
    options=[
        opt("A", "", img("assets/full_papers/2026/jee-main-2026-22-january-shift-2/q20_opt_a_v3.png", "option_figure", "q20 option A")),
        opt("B", "", img("assets/full_papers/2026/jee-main-2026-22-january-shift-2/q20_opt_b_v3.png", "option_figure", "q20 option B")),
        opt("C", "", img("assets/full_papers/2026/jee-main-2026-22-january-shift-2/q20_opt_c_v3.png", "option_figure", "q20 option C")),
        opt("D", "", img("assets/full_papers/2026/jee-main-2026-22-january-shift-2/q20_opt_d_v3.png", "option_figure", "q20 option D")),
    ],
    note="Logic stem + option tables → scrubbed v3",
)

register(
    "jee-main-2026-22-january-shift-2:q26",
    stem=(
        "$A + 2B \\rightarrow AB_{2}$\n\n"
        "$36.0$ g of A (molar mass $60$ g mol$^{-1}$) and $56.0$ g of B "
        "(molar mass $80$ g mol$^{-1}$) are allowed to react. "
        "Which of the following statements are correct?\n\n"
        "A. A is the limiting reagent.\n"
        "B. $77.0$ g of $AB_{2}$ is formed.\n"
        "C. Molar mass of $AB_{2}$ is $140$ g mol$^{-1}$.\n"
        "D. $15.0$ g of A is left unreacted after the completion of reaction.\n\n"
        "Choose the correct answer from the options given below:"
    ),
    options=[
        opt("A", "C and D only"),
        opt("B", "A and B only"),
        opt("C", "A and C only"),
        opt("D", "B and D only"),
    ],
    note="Limiting-reagent statements on separate lines",
)

register(
    "jee-main-2026-22-january-shift-2:q31",
    stem=(
        "Identify the correct statements:\n\n"
        "A. Hydrated salts can be used as primary standard.\n"
        "B. Primary standard should not undergo any reaction with air.\n"
        "C. Reactions of primary standard with another substance should be instantaneous and stoichiometric.\n"
        "D. Primary standard should not be soluble in water.\n"
        "E. Primary standard should have low relative molar mass.\n\n"
        "Choose the correct answer from the options given below:"
    ),
    options=[
        opt("A", "A, B, C and E only"),
        opt("B", "A, B and E only"),
        opt("C", "A, B and C only"),
        opt("D", "D and E only"),
    ],
    note="Primary-standard statements on separate lines",
)

register(
    "jee-main-2026-22-january-shift-2:q35",
    stem=(
        "Consider the following reaction:\n\n"
        "Starting compound (1,2-dibromobutane) "
        "$\\xrightarrow{2\\,\\mathrm{NaNH}_{2}} X "
        "\\xrightarrow{\\text{(i) }\\mathrm{NaNH}_{2},\\ \\text{(ii) isopropyl bromide}} Y$.\n\n"
        "The product $Y$ formed is:"
    ),
    images=[
        img(
            "assets/full_papers/2026/jee-main-2026-22-january-shift-2/q35_stem_v3.png",
            "stem_figure",
            "1,2-dibromobutane with 2 NaNH2 then isopropyl bromide to give Y",
        )
    ],
    options=[
        opt("A", "5-methylhex-2-yne"),
        opt("B", "Isopropyl but-1-yne"),
        opt("C", "2-methylhex-3-yne"),
        opt("D", "2-methylhex-2-yne"),
    ],
    note="Reaction stem spacing + scrubbed figure",
)

register(
    "jee-main-2026-22-january-shift-2:q37",
    stem=(
        "Consider the following reduction processes:\n\n"
        "$\\mathrm{Al}^{3+} + 3e^{-} \\longrightarrow \\mathrm{Al}(s),\\ E^{0} = -1.66$ V\n"
        "$\\mathrm{Fe}^{3+} + e^{-} \\longrightarrow \\mathrm{Fe}^{2+},\\ E^{0} = +0.77$ V\n"
        "$\\mathrm{Co}^{3+} + e^{-} \\longrightarrow \\mathrm{Co}^{2+},\\ E^{0} = +1.81$ V\n"
        "$\\mathrm{Cr}^{3+} + 3e^{-} \\longrightarrow \\mathrm{Cr}(s),\\ E^{0} = -0.74$ V\n\n"
        "The tendency to act as reducing agent decreases in the order:"
    ),
    options=[
        opt("A", "$\\mathrm{Al} > \\mathrm{Cr} > \\mathrm{Fe}^{2+} > \\mathrm{Co}^{2+}$"),
        opt("B", "$\\mathrm{Cr} > \\mathrm{Fe}^{2+} > \\mathrm{Al} > \\mathrm{Co}^{2+}$"),
        opt("C", "$\\mathrm{Al} > \\mathrm{Fe}^{2+} > \\mathrm{Cr} > \\mathrm{Co}^{2+}$"),
        opt("D", "$\\mathrm{Al} > \\mathrm{Cr} > \\mathrm{Co}^{2+} > \\mathrm{Fe}^{2+}$"),
    ],
    note="Half-cell equations each on own line",
)

register(
    "jee-main-2026-22-january-shift-2:q38",
    stem=(
        "Correct statements regarding Arrhenius equation among the following are:\n\n"
        "A. Factor $e^{-E_{a}/RT}$ corresponds to fraction of molecules having kinetic energy less than $E_{a}$.\n"
        "B. At a given temperature, lower the $E_{a}$, faster is the reaction.\n"
        "C. Increase in temperature by about $10^{\\circ}\\mathrm{C}$ doubles the rate of reaction.\n"
        "D. Plot of $\\log k$ vs $1/T$ gives a straight line with slope $= -E_{a}/(2.303 R)$.\n\n"
        "Choose the correct answer from the options given below:"
    ),
    images=[
        img(
            "assets/chapters/chemistry/chemical-kinetics/q215_stem_figure.png",
            "stem_figure",
            "Arrhenius plot figure",
        )
    ],
    options=[
        opt("A", "B and D only"),
        opt("B", "A and B only"),
        opt("C", "B and C only"),
        opt("D", "A and C only"),
    ],
    note="Arrhenius statements cleaned + spaced",
)

register(
    "jee-main-2026-22-january-shift-2:q40",
    stem=(
        "$[\\mathrm{Ni}(\\mathrm{PPh}_{3})_{2}\\mathrm{Cl}_{2}]$ is a paramagnetic complex. "
        "Identify the INCORRECT statements about this complex.\n\n"
        "A. The complex exhibits geometrical isomerism.\n"
        "B. The complex is white in colour.\n"
        "C. The calculated spin-only magnetic moment of the complex is $2.84$ BM.\n"
        "D. The calculated CFSE of $\\mathrm{Ni}$ in this complex is $-0.8\\Delta_{o}$.\n"
        "E. The geometrical arrangement of ligands in this complex is similar to that in "
        "$\\mathrm{Ni}(\\mathrm{CO})_{4}$.\n\n"
        "Choose the correct answer from the options given below:"
    ),
    options=[
        opt("A", "C, D and E only"),
        opt("B", "C and D only"),
        opt("C", "A, B and D only"),
        opt("D", "A and B only"),
    ],
    note="Ni complex statements on separate lines",
)

register(
    "jee-main-2026-22-january-shift-2:q44",
    stem=(
        "2-Cyclohexylethanamine treated with $\\mathrm{C}_{6}\\mathrm{H}_{5}\\mathrm{COCl}/\\mathrm{NaOH}$ "
        "gives $[A]$, which on reduction with $\\mathrm{LiAlH}_{4}$ followed by $\\mathrm{H}_{2}\\mathrm{O}$ "
        "gives $[B]$. The final product $[B]$ is:"
    ),
    images=[
        img(
            "assets/full_papers/2026/jee-main-2026-22-january-shift-2/q44_stem_v3.png",
            "stem_figure",
            "Cyclohexylethylamine → [A] with PhCOCl/NaOH → [B] with LiAlH4/H2O",
        )
    ],
    options=[
        opt("A", "", img("assets/full_papers/2026/jee-main-2026-22-january-shift-2/q44_opt_a_v3.png", "option_figure", "q44 option A")),
        opt("B", "", img("assets/full_papers/2026/jee-main-2026-22-january-shift-2/q44_opt_b_v3.png", "option_figure", "q44 option B")),
        opt("C", "", img("assets/full_papers/2026/jee-main-2026-22-january-shift-2/q44_opt_c_v3.png", "option_figure", "q44 option C")),
        opt("D", "", img("assets/full_papers/2026/jee-main-2026-22-january-shift-2/q44_opt_d_v3.png", "option_figure", "q44 option D")),
    ],
    note="Stem + option structures → scrubbed v3",
)

register(
    "jee-main-2026-22-january-shift-2:q45",
    stem=(
        "Match List-I with List-II.\n\n"
        "List-I (Reaction of glucose with)\n"
        "A. Hydroxylamine\n"
        "B. $\\mathrm{Br}_{2}$ water\n"
        "C. Excess acetic anhydride\n"
        "D. Concentrated $\\mathrm{HNO}_{3}$\n\n"
        "List-II (Product formed)\n"
        "I. Gluconic acid\n"
        "II. Glucose pentaacetate\n"
        "III. Saccharic acid\n"
        "IV. Glucoxime\n\n"
        "Choose the correct answer from the options given below:"
    ),
    options=[
        opt("A", "A-III, B-I, C-IV, D-II"),
        opt("B", "A-I, B-III, C-IV, D-II"),
        opt("C", "A-IV, B-III, C-II, D-I"),
        opt("D", "A-IV, B-I, C-II, D-III"),
    ],
    note="Glucose match-list → vertical rows",
)

register(
    "jee-main-2026-22-january-shift-2:q54",
    stem=(
        "Among the statements\n\n"
        "$(S1)$: If $A(5,-1)$ and $B(-2,3)$ are two vertices of a triangle whose orthocentre is $(0,0)$, "
        "then its third vertex is $(-4,-7)$.\n\n"
        "$(S2)$: If positive numbers $2a$, $b$, $c$ are three consecutive terms of an A.P., "
        "then the lines $ax + by + c = 0$ are concurrent at $(2,-2)$.\n\n"
        "Which of the following is true?"
    ),
    options=[
        opt("A", "Both are incorrect"),
        opt("B", "Only $(S2)$ is correct"),
        opt("C", "Only $(S1)$ is correct"),
        opt("D", "Both are correct"),
    ],
    note="S1/S2 on separate paragraphs",
)

register(
    "jee-main-2026-22-january-shift-2:q62",
    stem=(
        "Let $n$ be the number obtained on rolling a fair die. If the probability that the system\n\n"
        "$x - ny + z = 6$\n"
        "$x + (n-2)y + (n+1)z = 8$\n"
        "$(n-1)y + z = 1$\n\n"
        "has a unique solution is $\\dfrac{k}{6}$, then the sum of $k$ and all possible values of $n$ is:"
    ),
    options=[
        opt("A", "$20$"),
        opt("B", "$24$"),
        opt("C", "$21$"),
        opt("D", "$22$"),
    ],
    note="Linear system equations each on own line",
)

# ---------- 2026-01-23 Shift 1 ----------
register(
    "jee-main-2026-23-january-shift-1:q19",
    stem=(
        "The following diagram shows a Zener diode as a voltage regulator. "
        "The Zener diode is rated at $V_{z} = 5$ V and the desired current in load is $5$ mA. "
        "The unregulated voltage source can supply up to $25$ V. "
        "Considering the Zener diode can withstand four times the load current, "
        "the value of resistor $R_{s}$ (shown in circuit) should be ______ $\\Omega$."
    ),
    images=[
        img(
            "assets/full_papers/2026/jee-main-2026-23-january-shift-1/q19_stem_v3.png",
            "stem_figure",
            "Zener regulator circuit with Rs, Zener, RL, Vin and Vo",
        )
    ],
    options=[
        opt("A", "$100$"),
        opt("B", "$1000$"),
        opt("C", "$10$"),
        opt("D", "None of the above"),
    ],
    note="Zener stem spacing + scrubbed circuit",
)

register(
    "jee-main-2026-23-january-shift-1:q35",
    stem=(
        "Consider the following compounds ($a$, $b$, $c$). "
        "Arrange these compounds in the increasing order of reactivity with nitrating mixture."
    ),
    images=[
        img(
            "assets/full_papers/2026/jee-main-2026-23-january-shift-1/q35_stem_v4.png",
            "stem_figure",
            "a chlorobenzene, b nitrobenzene, c anisole",
        )
    ],
    options=[
        opt("A", "$c < a < b$"),
        opt("B", "$b < a < c$"),
        opt("C", "$c < b < a$"),
        opt("D", "$b < c < a$"),
    ],
    note="Stem figure with a/b/c labels; mention a,b,c in stem",
)

register(
    "jee-main-2026-23-january-shift-1:q36",
    stem=(
        "Which one of the following graphs accurately represents the plot of partial pressure of "
        "CS$_{2}$ vs its mole fraction in a mixture of acetone and CS$_{2}$ at constant temperature?"
    ),
    images=[],
    options=[
        opt("A", "", img("assets/full_papers/2026/jee-main-2026-23-january-shift-1/q36_opt_a_v3.png", "option_figure", "q36 option A")),
        opt("B", "", img("assets/full_papers/2026/jee-main-2026-23-january-shift-1/q36_opt_b_v3.png", "option_figure", "q36 option B")),
        opt("C", "", img("assets/full_papers/2026/jee-main-2026-23-january-shift-1/q36_opt_c_v3.png", "option_figure", "q36 option C")),
        opt("D", "", img("assets/full_papers/2026/jee-main-2026-23-january-shift-1/q36_opt_d_v3.png", "option_figure", "q36 option D")),
    ],
    note="Option plots → scrubbed v3",
)

register(
    "jee-main-2026-23-january-shift-1:q40",
    stem=(
        "Match List-I with List-II.\n\n"
        "List-I (Functional group detection)\n"
        "A. Unsaturation (Baeyer's test)\n"
        "B. Alcoholic group (ceric ammonium nitrate test)\n"
        "C. Aldehyde group (Tollen's reagent)\n"
        "D. Phenolic group (FeCl$_{3}$ test)\n\n"
        "List-II (Change observed during detection)\n"
        "I. Red colour appears\n"
        "II. Silver mirror appears\n"
        "III. Violet colour appears\n"
        "IV. Discharge of pink colour\n\n"
        "Choose the correct answer from the options given below:"
    ),
    options=[
        opt("A", "A-III, B-IV, C-II, D-I"),
        opt("B", "A-IV, B-I, C-II, D-III"),
        opt("C", "A-IV, B-III, C-II, D-I"),
        opt("D", "A-III, B-IV, C-I, D-II"),
    ],
    note="Functional-group match-list → vertical rows",
)

register(
    "jee-main-2026-23-january-shift-1:q43",
    stem="Compound $P$ undergoes the following sequence of reactions. $P$ is:",
    images=[
        img(
            "assets/full_papers/2026/jee-main-2026-23-january-shift-1/q43_stem_v3.png",
            "stem_figure",
            "P --(i) NH3 (ii) Delta--> Q --(i) KOH, Br2 (ii) CHCl3, KOH(alc), Delta--> cyclohexyl isocyanide",
        )
    ],
    options=[
        opt("A", "", img("assets/full_papers/2026/jee-main-2026-23-january-shift-1/q43_opt_a_v3.png", "option_figure", "q43 option A")),
        opt("B", "", img("assets/full_papers/2026/jee-main-2026-23-january-shift-1/q43_opt_b_v3.png", "option_figure", "q43 option B")),
        opt("C", "", img("assets/full_papers/2026/jee-main-2026-23-january-shift-1/q43_opt_c_v3.png", "option_figure", "q43 option C")),
        opt("D", "", img("assets/full_papers/2026/jee-main-2026-23-january-shift-1/q43_opt_d_v3.png", "option_figure", "q43 option D")),
    ],
    note="Stem + option figures → scrubbed v3",
)

register(
    "jee-main-2026-23-january-shift-1:q44",
    stem=(
        "Consider the following sequence of reactions. Assuming that the reaction proceeds to completion, "
        "then $137$ mg of $4$-nitrotoluene will produce ______ mg of $B$.\n\n"
        "(Given molar mass in g mol$^{-1}$: H $1$, C $12$, N $14$, O $16$, Br $80$)"
    ),
    images=[
        img(
            "assets/full_papers/2026/jee-main-2026-23-january-shift-1/q44_stem_v3.png",
            "stem_figure",
            "4-nitrotoluene to A via Sn/HCl then to B via (H3CCO)2O and Br2/AcOH",
        )
    ],
    options=[
        opt("A", "$208$"),
        opt("B", "$301$"),
        opt("C", "$228$"),
        opt("D", "$146$"),
    ],
    note="Match arrangement + scrubbed stem figure",
)

register(
    "jee-main-2026-23-january-shift-1:q45",
    stem=(
        "From the given following ($A$ to $D$) cyclic structures, "
        "those which will not react with Tollen's reagent are:"
    ),
    images=[
        img(
            "assets/full_papers/2026/jee-main-2026-23-january-shift-1/q45_stem_v4.png",
            "stem_figure",
            "Four sugar cyclic structures A–D; B and C are methyl glycosides",
        )
    ],
    options=[
        opt("A", "A and B"),
        opt("B", "A and D"),
        opt("C", "B and D"),
        opt("D", "B and C"),
    ],
    note="Structures-only stem figure (no option bleed); A–D mentioned",
)

# ---------- 2026-01-21 Shift 1 (re-crops) ----------
register(
    "jee-main-2026-21-january-shift-1:q31",
    stem="Which of the following graphs between pressure $p$ versus volume $V$ represents the maximum work done?",
    images=[],
    options=[
        opt("A", "", img("assets/full_papers/2026/jee-main-2026-21-january-shift-1/q31_opt_a_v4.png", "option_figure", "P-V graph option A")),
        opt("B", "", img("assets/full_papers/2026/jee-main-2026-21-january-shift-1/q31_opt_b_v4.png", "option_figure", "P-V graph option B")),
        opt("C", "", img("assets/full_papers/2026/jee-main-2026-21-january-shift-1/q31_opt_c_v4.png", "option_figure", "P-V graph option C")),
        opt("D", "", img("assets/full_papers/2026/jee-main-2026-21-january-shift-1/q31_opt_d_v4.png", "option_figure", "P-V graph option D")),
    ],
    note="Re-crop option graphs from PDF page; scrub watermarks",
)

register(
    "jee-main-2026-21-january-shift-1:q38",
    stem="Identify $A$ in the following reaction.",
    images=[
        img(
            "assets/full_papers/2026/jee-main-2026-21-january-shift-1/q38_stem_v4.png",
            "stem_figure",
            "A with 2H2/Pt to decalin; A with KMnO4/Delta to cyclohexane-1,2-dicarboxylic acid + oxalic acid",
        )
    ],
    options=[
        opt("A", "", img("assets/full_papers/2026/jee-main-2026-21-january-shift-1/q38_opt_a_v4.png", "option_figure", "bicyclic diene A")),
        opt("B", "", img("assets/full_papers/2026/jee-main-2026-21-january-shift-1/q38_opt_b_v4.png", "option_figure", "bicyclic diene B")),
        opt("C", "", img("assets/full_papers/2026/jee-main-2026-21-january-shift-1/q38_opt_c_v4.png", "option_figure", "bicyclic diene C")),
        opt("D", "", img("assets/full_papers/2026/jee-main-2026-21-january-shift-1/q38_opt_d_v4.png", "option_figure", "bicyclic diene D")),
    ],
    note="Re-crop stem/options from PDF page; clear placeholder latex; scrub watermarks",
)

# ---------- 2026-04-06 S1 / 2026-04-08 S2 ----------
register(
    "jee-main-2026-06-april-shift-1:q43",
    stem="Consider the following sequence of reactions. The major product $P$ is:",
    images=[
        img(
            "assets/full_papers/2026/jee-main-2026-06-april-shift-1/q43_stem_v3.png",
            "stem_figure",
            "tert-Butanol --(i) Cu/573 K (ii) H+, PhCOOH--> P",
        )
    ],
    options=[
        opt("A", "", img("assets/full_papers/2026/jee-main-2026-06-april-shift-1/q43_opt_a_v3.png", "option_figure", "para-tert-butylbenzoic acid")),
        opt("B", "", img("assets/full_papers/2026/jee-main-2026-06-april-shift-1/q43_opt_b_v3.png", "option_figure", "meta-tert-butylbenzoic acid")),
        opt("C", "", img("assets/full_papers/2026/jee-main-2026-06-april-shift-1/q43_opt_c_v3.png", "option_figure", "tert-butyl benzoate")),
        opt("D", "", img("assets/full_papers/2026/jee-main-2026-06-april-shift-1/q43_opt_d_v3.png", "option_figure", "2-methylallyl benzoate")),
    ],
    note="Option structures fully cut + scrubbed v3",
)

register(
    "jee-main-2026-08-april-shift-2:q41",
    stem="The major product of which of the following reactions is not obtained by rearrangement?",
    images=[],
    options=[
        opt("A", "", img("assets/full_papers/2026/jee-main-2026-08-april-shift-2/q41_opt_a_v3.png", "option_figure", "Option A reaction")),
        opt("B", "", img("assets/full_papers/2026/jee-main-2026-08-april-shift-2/q41_opt_b_v3.png", "option_figure", "Option B reaction")),
        opt("C", "", img("assets/full_papers/2026/jee-main-2026-08-april-shift-2/q41_opt_c_v3.png", "option_figure", "Option C reaction")),
        opt("D", "", img("assets/full_papers/2026/jee-main-2026-08-april-shift-2/q41_opt_d_v3.png", "option_figure", "Option D reaction")),
    ],
    note="Option reaction figures re-cut + scrubbed v3",
)

# ---------- 2026-01-23 Shift 2 ----------
register(
    "jee-main-2026-23-january-shift-2:q20",
    stem="For the given logic gate circuit, which of the following is the correct truth table?",
    images=[
        img(
            "assets/full_papers/2026/jee-main-2026-23-january-shift-2/q20_stem_v3.png",
            "stem_figure",
            "Logic circuit: n and m into OR, then NAND with n giving output z",
        )
    ],
    options=[
        opt("A", truth([(0, 0, 0), (0, 1, 1), (1, 1, 0), (1, 0, 1)])),
        opt("B", truth([(0, 0, 1), (0, 1, 0), (1, 1, 1), (1, 0, 0)])),
        opt("C", truth([(0, 0, 1), (0, 1, 0), (1, 1, 0), (1, 0, 0)])),
        opt("D", truth([(0, 0, 1), (0, 1, 1), (1, 1, 0), (1, 0, 0)])),
    ],
    note="Truth tables as KaTeX arrays (user-friendly); scrubbed circuit stem",
)

register(
    "jee-main-2026-23-january-shift-2:q34",
    stem="Identify $(P)$.",
    images=[
        img(
            "assets/full_papers/2026/jee-main-2026-23-january-shift-2/q34_stem_v3.png",
            "stem_figure",
            "Dibromo cyclopentane derivative with (i) Zn, Δ (ii) HBr giving major product P",
        )
    ],
    options=[
        opt("A", "", img("assets/full_papers/2026/jee-main-2026-23-january-shift-2/q34_opt_a_v3.png", "option_figure", "q34 option A")),
        opt("B", "", img("assets/full_papers/2026/jee-main-2026-23-january-shift-2/q34_opt_b_v3.png", "option_figure", "q34 option B")),
        opt("C", "", img("assets/full_papers/2026/jee-main-2026-23-january-shift-2/q34_opt_c_v3.png", "option_figure", "q34 option C")),
        opt("D", "", img("assets/full_papers/2026/jee-main-2026-23-january-shift-2/q34_opt_d_v3.png", "option_figure", "q34 option D")),
    ],
    note="Stem + option figures → scrubbed v3",
)

register(
    "jee-main-2026-23-january-shift-2:q40",
    stem=(
        "A mixed ether $(P)$, when heated with excess of hot concentrated hydrogen iodide, "
        "produces two different alkyl iodides which when treated with aq. NaOH give compounds "
        "$(Q)$ and $(R)$. Both $(Q)$ and $(R)$ give yellow precipitate with NaOI. "
        "Identify the mixed ether $(P)$:"
    ),
    images=[],
    options=[
        opt("A", "", img("assets/full_papers/2026/jee-main-2026-23-january-shift-2/q40_opt_a_v3.png", "option_figure", "q40 option A")),
        opt("B", "", img("assets/full_papers/2026/jee-main-2026-23-january-shift-2/q40_opt_b_v3.png", "option_figure", "q40 option B")),
        opt("C", "", img("assets/full_papers/2026/jee-main-2026-23-january-shift-2/q40_opt_c_v3.png", "option_figure", "q40 option C")),
        opt("D", "", img("assets/full_papers/2026/jee-main-2026-23-january-shift-2/q40_opt_d_v3.png", "option_figure", "q40 option D")),
    ],
    note="Option ether structures → scrubbed v3",
)

register(
    "jee-main-2026-23-january-shift-2:q41",
    stem=(
        "Iodoform test can differentiate between:\n\n"
        "A. Methanol and ethanol\n"
        "B. $\\mathrm{CH}_{3}\\mathrm{COOH}$ and $\\mathrm{CH}_{3}\\mathrm{CH}_{2}\\mathrm{COOH}$\n"
        "C. Cyclohexene and cyclohexanone\n"
        "D. Diethyl ether and pentan-3-one\n"
        "E. Anisole and acetone\n\n"
        "Choose the correct answer from the options given below:"
    ),
    options=[
        opt("A", "B, C and E only"),
        opt("B", "A and D only"),
        opt("C", "A and E only"),
        opt("D", "A, B and E only"),
    ],
    note="Iodoform statements A–E on separate lines",
)


def upsert_ids(path: Path, ids: list[str]) -> None:
    existing = json.loads(path.read_text()) if path.exists() else []
    seen = set(existing)
    for i in ids:
        if i not in seen:
            existing.append(i)
            seen.add(i)
    path.write_text(json.dumps(existing, indent=2) + "\n")


def collect_asset_rels() -> list[str]:
    rels: list[str] = []
    for fix in FIXES.values():
        for im in fix.get("images") or []:
            if im and im.get("path"):
                rels.append(im["path"])
        for o in fix.get("options") or []:
            im = o.get("image") if isinstance(o, dict) else None
            if im and im.get("path"):
                rels.append(im["path"])
    # unique preserve order
    out, seen = [], set()
    for r in rels:
        if r not in seen:
            out.append(r)
            seen.add(r)
    return out


def rebuild_critical_tar(extra_rels: list[str]) -> None:
    """Merge new assets into assets-critical.tar.gz."""
    tmp_dir = ROOT / "seed" / ".crit-tmp-jan-apr-more"
    if tmp_dir.exists():
        shutil.rmtree(tmp_dir)
    tmp_dir.mkdir(parents=True)

    if CRITICAL_TAR.exists():
        with tarfile.open(CRITICAL_TAR, "r:gz") as tar:
            tar.extractall(tmp_dir)

    for rel in extra_rels:
        src = PUBLIC / rel
        if not src.exists():
            # also try without leading assets/
            alt = ROOT / "public" / rel
            src = alt if alt.exists() else src
        if not src.exists():
            print("WARN missing asset", rel)
            continue
        dest = tmp_dir / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dest)

    # also ensure chapter kinetics figure present if referenced
    kin = "assets/chapters/chemistry/chemical-kinetics/q215_stem_figure.png"
    kin_src = PUBLIC / kin
    if not kin_src.exists():
        master = Path("/agent/repos/pyq-master/public") / kin
        if master.exists():
            kin_src = master
    if kin_src.exists():
        dest = tmp_dir / kin
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(kin_src, dest)

    out_tmp = CRITICAL_TAR.with_suffix(".gz.tmp")
    with tarfile.open(out_tmp, "w:gz") as tar:
        for p in sorted(tmp_dir.rglob("*")):
            if p.is_file():
                tar.add(p, arcname=str(p.relative_to(tmp_dir)))
    out_tmp.replace(CRITICAL_TAR)
    shutil.rmtree(tmp_dir)
    print("rebuilt", CRITICAL_TAR, "bytes", CRITICAL_TAR.stat().st_size)


def main() -> None:
    with gzip.open(BANK_PATH, "rt", encoding="utf-8") as f:
        bank = json.load(f)
    papers = {p["id"]: p for p in bank["papers"]}

    payload: list[dict] = []
    items: list[dict] = []

    for qid, fix in FIXES.items():
        pid, qpart = qid.split(":")
        n = int(qpart[1:])
        paper = papers.get(pid)
        if not paper:
            print("WARN missing paper", pid)
            continue
        target = None
        for q in paper["questions"]:
            if q.get("q_no") == n or q.get("id") == qid:
                target = q
                break
        if not target:
            print("WARN missing question", qid)
            continue

        q = deepcopy(target)
        q["id"] = qid
        q["stem"] = {
            "latex": fix["stem"],
            "images": fix["images"] if fix["images"] is not None else (q.get("stem") or {}).get("images") or [],
        }
        if fix["options"] is not None:
            q["options"] = fix["options"]
        # keep answer/type/subject etc.
        payload.append(q)
        # write back into bank
        for i, old in enumerate(paper["questions"]):
            if old.get("q_no") == n or old.get("id") == qid:
                paper["questions"][i] = q
                break
        items.append({"id": qid, "note": fix["note"], "stem": fix["stem"][:100]})

    tmp = BANK_PATH.with_suffix(".gz.tmp")
    with gzip.open(tmp, "wt", encoding="utf-8") as f:
        json.dump(bank, f, ensure_ascii=False, separators=(",", ":"))
    tmp.replace(BANK_PATH)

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

    rels = collect_asset_rels()
    rebuild_critical_tar(rels)

    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(
        json.dumps(
            {
                "fixed_count": len(payload),
                "ids": ids,
                "assets": rels,
                "items": items,
            },
            indent=2,
        )
        + "\n"
    )
    print(json.dumps({"fixed": len(payload), "assets": len(rels)}, indent=2))


if __name__ == "__main__":
    main()
