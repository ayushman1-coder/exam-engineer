#!/usr/bin/env python3
"""Fix JEE Main 2026 Jan 21–28 figures + match-list / user-friendly stems."""

from __future__ import annotations

import gzip
import json
import re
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
REPORT = ROOT / "seed" / "reports" / "fix_2026_jan24_28_figures.json"
PUBLIC = ROOT / "public"

FIXES: dict[str, dict] = {}


def img(path: str, role: str, alt: str) -> dict:
    return {"path": path, "role": role, "alt": alt}


def opt(label: str, latex: str | None = None, image: dict | None = None) -> dict:
    return {"label": label, "latex": latex or "", "image": image}


def register(qid: str, *, stem: str, options: list | None = None, images: list | None = None, note: str = "") -> None:
    FIXES[qid] = {"stem": stem, "images": images, "options": options, "note": note}


def _cell(s: str) -> str:
    """Array cells are already math mode — drop nested $ and wrap plain prose."""
    t = (s or "").strip()
    while True:
        m = re.fullmatch(r"\$(.+)\$", t, flags=re.S)
        if not m:
            break
        t = m.group(1)
    # Keep real TeX / formula cells as math; wrap English phrases in \text{}.
    if "\\" in t or "_" in t or "^" in t or "=" in t or t.startswith("["):
        return t
    return "\\text{" + t + "}"


def match_array(list_i_title: str, list_ii_title: str, rows: list[tuple[tuple[str, str], tuple[str, str]]]) -> str:
    """Side-by-side List-I / List-II like the real paper."""
    body = "\\\\".join(
        f"\\mathrm{{{a}}}\\ {_cell(left)} & \\mathrm{{{b}}}\\ {_cell(right)}"
        for (a, left), (b, right) in rows
    )
    return (
        "Match List-I with List-II.\n\n"
        f"\\begin{{array}}{{ll}}\\textbf{{List-I{list_i_title}}} & "
        f"\\textbf{{List-II{list_ii_title}}}\\\\"
        f"{body}"
        "\\end{array}\n\n"
        "Choose the correct answer from the options given below:"
    )


# ---------- Match lists (side-by-side) ----------
register(
    "jee-main-2026-21-january-shift-2:q34",
    stem=match_array(
        " (Pair of Compounds)",
        " (Type of Isomers)",
        [
            (("A.", "2-Methylpropene and but-1-ene"), ("I.", "Stereoisomers")),
            (("B.", "Cis-but-2-ene and trans-but-2-ene"), ("II.", "Position isomers")),
            (("C.", "2-Butanol and diethyl ether"), ("III.", "Chain isomers")),
            (("D.", "But-1-ene and but-2-ene"), ("IV.", "Functional group isomers")),
        ],
    ),
    options=[
        opt("A", "A-II, B-I, C-IV, D-III"),
        opt("B", "A-III, B-I, C-II, D-IV"),
        opt("C", "A-I, B-IV, C-III, D-II"),
        opt("D", "A-III, B-I, C-IV, D-II"),
    ],
    note="Match List side-by-side array",
)

register(
    "jee-main-2026-21-january-shift-2:q42",
    stem=match_array(
        " (Reagents)",
        " (Reaction involving aldehydes)",
        [
            (("A.", "$\\mathrm{H}_{2}$, Pd–BaSO$_{4}$"), ("I.", "Etard reaction")),
            (("B.", "SnCl$_{2}$, $\\mathrm{HCl}$"), ("II.", "Rosenmund reduction")),
            (("C.", "CrO$_{2}$Cl$_{2}$, CS$_{2}$"), ("III.", "Gattermann–Koch reaction")),
            (("D.", "CO, $\\mathrm{HCl}$, anhyd. AlCl$_{3}$"), ("IV.", "Stephen reaction")),
        ],
    ),
    options=[
        opt("A", "A-IV, B-III, C-I, D-II"),
        opt("B", "A-II, B-IV, C-I, D-III"),
        opt("C", "A-IV, B-I, C-II, D-III"),
        opt("D", "A-II, B-III, C-IV, D-I"),
    ],
    note="Match List side-by-side array",
)

register(
    "jee-main-2026-22-january-shift-1:q01",
    stem=match_array(
        "",
        "",
        [
            (("A.", "Spring constant"), ("I.", "$\\mathrm{ML^{2}T^{-2}K^{-1}}$")),
            (("B.", "Thermal conductivity"), ("II.", "$\\mathrm{ML^{0}T^{-2}}$")),
            (("C.", "Boltzmann constant"), ("III.", "$\\mathrm{ML^{2}T^{-3}A^{-2}}$")),
            (("D.", "Inductive reactance"), ("IV.", "$\\mathrm{MLT^{-3}K^{-1}}$")),
        ],
    ),
    options=[
        opt("A", "A-II, B-IV, C-I, D-III"),
        opt("B", "A-I, B-IV, C-II, D-III"),
        opt("C", "A-II, B-I, C-IV, D-III"),
        opt("D", "A-III, B-II, C-IV, D-I"),
    ],
    note="Physics match side-by-side",
)

register(
    "jee-main-2026-22-january-shift-1:q31",
    stem=match_array(
        " (Thermodynamic Process)",
        " (Magnitude in kJ)",
        [
            (
                (
                    "A.",
                    "Work done in reversible isothermal expansion of $2\\,\\mathrm{mol}$ ideal gas "
                    "from $2\\,\\mathrm{dm^{3}}$ to $20\\,\\mathrm{dm^{3}}$ at $300\\,\\mathrm{K}$",
                ),
                ("I.", "$4$"),
            ),
            (
                (
                    "B.",
                    "Work done in irreversible isothermal expansion of $1\\,\\mathrm{mol}$ ideal gas "
                    "from $1\\,\\mathrm{m^{3}}$ to $3\\,\\mathrm{m^{3}}$ at $300\\,\\mathrm{K}$ "
                    "against constant pressure $3\\,\\mathrm{kPa}$",
                ),
                ("II.", "$11.5$"),
            ),
            (
                (
                    "C.",
                    "Change in internal energy for adiabatic expansion of $1\\,\\mathrm{mol}$ ideal gas, "
                    "$\\Delta T=320\\,\\mathrm{K}$, $\\bar{C}_{V}=\\dfrac{3}{2}R$",
                ),
                ("III.", "$6$"),
            ),
            (
                (
                    "D.",
                    "Change in enthalpy at constant pressure of $1\\,\\mathrm{mol}$ ideal gas, "
                    "$\\Delta T=337\\,\\mathrm{K}$, $\\bar{C}_{p}=\\dfrac{5}{2}R$",
                ),
                ("IV.", "$7$"),
            ),
        ],
    ),
    options=[
        opt("A", "A-II, B-III, C-I, D-IV"),
        opt("B", "A-III, B-II, C-IV, D-I"),
        opt("C", "A-II, B-I, C-III, D-IV"),
        opt("D", "A-I, B-II, C-III, D-IV"),
    ],
    note="Long thermo match side-by-side",
)

register(
    "jee-main-2026-22-january-shift-1:q43",
    stem=match_array(
        " (Reagents)",
        " (Reaction involving carbonyls)",
        [
            (("A.", "$\\mathrm{NH_{2}NH_{2}}$, $\\mathrm{KOH}$"), ("I.", "Tollen's test")),
            (("B.", "$\\mathrm{Ag(NH_{3})_{2}OH}$"), ("II.", "Clemmensen reduction")),
            (
                ("C.", "Aq. $\\mathrm{CuSO_{4}}$, sodium potassium tartrate, $\\mathrm{KOH}$"),
                ("III.", "Wolff–Kishner reduction"),
            ),
            (("D.", "$\\mathrm{Zn}$–$\\mathrm{Hg}$, $\\mathrm{HCl}$"), ("IV.", "Fehling's test")),
        ],
    ),
    options=[
        opt("A", "A-II, B-I, C-IV, D-III"),
        opt("B", "A-III, B-IV, C-I, D-II"),
        opt("C", "A-III, B-I, C-IV, D-II"),
        opt("D", "A-IV, B-III, C-II, D-I"),
    ],
    note="Carbonyl match side-by-side",
)

register(
    "jee-main-2026-22-january-shift-2:q45",
    stem=match_array(
        " (Reaction of glucose with)",
        " (Product formed)",
        [
            (("A.", "Hydroxylamine"), ("I.", "Gluconic acid")),
            (("B.", "$\\mathrm{Br}_{2}$ water"), ("II.", "Glucose pentaacetate")),
            (("C.", "Excess acetic anhydride"), ("III.", "Saccharic acid")),
            (("D.", "Concentrated $\\mathrm{HNO}_{3}$"), ("IV.", "Glucoxime")),
        ],
    ),
    options=[
        opt("A", "A-III, B-I, C-IV, D-II"),
        opt("B", "A-I, B-III, C-IV, D-II"),
        opt("C", "A-IV, B-III, C-II, D-I"),
        opt("D", "A-IV, B-I, C-II, D-III"),
    ],
    note="Glucose match side-by-side",
)

register(
    "jee-main-2026-23-january-shift-1:q40",
    stem=match_array(
        " (Functional group detection)",
        " (Change observed)",
        [
            (("A.", "Unsaturation (Baeyer's test)"), ("I.", "Red colour appears")),
            (("B.", "Alcoholic group (ceric ammonium nitrate test)"), ("II.", "Silver mirror appears")),
            (("C.", "Aldehyde group (Tollen's reagent)"), ("III.", "Violet colour appears")),
            (("D.", "Phenolic group (FeCl$_{3}$ test)"), ("IV.", "Discharge of pink colour")),
        ],
    ),
    options=[
        opt("A", "A-III, B-IV, C-II, D-I"),
        opt("B", "A-IV, B-I, C-II, D-III"),
        opt("C", "A-IV, B-III, C-II, D-I"),
        opt("D", "A-III, B-IV, C-I, D-II"),
    ],
    note="FG detection match side-by-side",
)

register(
    "jee-main-2026-24-january-shift-1:q01",
    stem=match_array(
        "",
        "",
        [
            (("A.", "Magnetic induction"), ("I.", "$MLT^{-2}A^{-2}$")),
            (("B.", "Magnetic flux"), ("II.", "$ML^{2}T^{-2}A^{-2}$")),
            (("C.", "Magnetic permeability"), ("III.", "$ML^{0}T^{-2}A^{-1}$")),
            (("D.", "Self inductance"), ("IV.", "$ML^{2}T^{-2}A^{-1}$")),
        ],
    ),
    options=[
        opt("A", "A-III, B-IV, C-II, D-I"),
        opt("B", "A-III, B-IV, C-I, D-II"),
        opt("C", "A-IV, B-III, C-I, D-II"),
        opt("D", "A-I, B-III, C-IV, D-II"),
    ],
    note="Magnetic match side-by-side",
)

register(
    "jee-main-2026-24-january-shift-1:q15",
    stem=match_array(
        "",
        "",
        [
            (("A.", "Radio-wave"), ("I.", "is produced by Magnetron valve")),
            (("B.", "Micro-wave"), ("II.", "due to change in the vibrational modes of atoms")),
            (
                ("C.", "Infrared-wave"),
                ("III.", "due to inner shell electrons moving from higher to lower energy level"),
            ),
            (("D.", "X-ray"), ("IV.", "due to rapid acceleration of electrons")),
        ],
    ),
    options=[
        opt("A", "A-IV, B-II, C-I, D-III"),
        opt("B", "A-IV, B-I, C-II, D-III"),
        opt("C", "A-IV, B-III, C-I, D-II"),
        opt("D", "A-II, B-IV, C-III, D-I"),
    ],
    note="EM wave match side-by-side",
)

register(
    "jee-main-2026-24-january-shift-1:q30",
    stem=match_array(
        " (Isothermal process)",
        " (Work done)",
        [
            (("A.", "Reversible expansion"), ("I.", "$w=0$")),
            (("B.", "Free expansion"), ("II.", "$w=-nRT\\ln\\dfrac{V_{f}}{V_{i}}$")),
            (("C.", "Irreversible expansion"), ("III.", "$w=-p_{ex}(V_{f}-V_{i})$")),
            (("D.", "Irreversible compression"), ("IV.", "$w=-p_{ex}(V_{i}-V_{f})$")),
        ],
    ),
    options=[
        opt("A", "A-I, B-III, C-II, D-IV"),
        opt("B", "A-II, B-I, C-III, D-IV"),
        opt("C", "A-IV, B-I, C-III, D-II"),
        opt("D", "A-IV, B-II, C-III, D-I"),
    ],
    note="Isothermal work match side-by-side",
)

register(
    "jee-main-2026-24-january-shift-1:q39",
    stem=match_array(
        " (Chloro derivative)",
        " (Example)",
        [
            (("A.", "Vinyl chloride"), ("I.", "$\\mathrm{CH_{2}=CH{-}CH_{2}Cl}$")),
            (("B.", "Benzyl chloride"), ("II.", "$\\mathrm{CH_{3}{-}CH(Cl)CH_{3}}$")),
            (("C.", "Alkyl chloride"), ("III.", "$\\mathrm{CH_{2}=CHCl}$")),
            (("D.", "Allyl chloride"), ("IV.", "$\\mathrm{C_{6}H_{5}{-}CH(Cl)CH_{3}}$")),
        ],
    ),
    options=[
        opt("A", "A-III, B-IV, C-I, D-II"),
        opt("B", "A-I, B-II, C-IV, D-III"),
        opt("C", "A-IV, B-I, C-III, D-II"),
        opt("D", "A-III, B-IV, C-II, D-I"),
    ],
    note="Chloro derivative match side-by-side",
)

register(
    "jee-main-2026-28-january-shift-2:q01",
    stem=match_array(
        "",
        "",
        [
            (("A.", "Coefficient of viscosity"), ("I.", "$[ML^{-1}T^{-1}]$")),
            (("B.", "Surface tension"), ("II.", "$[ML^{0}T^{-2}]$")),
            (("C.", "Pressure"), ("III.", "$[ML^{-1}T^{-2}]$")),
            (("D.", "Surface energy"), ("IV.", "$[ML^{2}T^{-2}]$")),
        ],
    ),
    options=[
        opt("A", "A-I, B-II, C-IV, D-III"),
        opt("B", "A-IV, B-I, C-II, D-III"),
        opt("C", "A-I, B-II, C-III, D-IV"),
        opt("D", "A-I, B-III, C-II, D-IV"),
    ],
    note="Dimensions match side-by-side",
)

register(
    "jee-main-2026-28-january-shift-2:q29",
    stem=match_array(
        " (Shape)",
        " (Similar shape)",
        [
            (("A.", "$\\mathrm{XeO}_{3}$"), ("I.", "$\\mathrm{BrF}_{5}$")),
            (("B.", "$\\mathrm{XeF}_{2}$"), ("II.", "$\\mathrm{NH}_{3}$")),
            (("C.", "$\\mathrm{XeO}_{2}\\mathrm{F}_{2}$"), ("III.", "$[\\mathrm{I}_{3}]^{-}$")),
            (("D.", "$\\mathrm{XeOF}_{4}$"), ("IV.", "$\\mathrm{SF}_{4}$")),
        ],
    ),
    options=[
        opt("A", "A-II, B-III, C-I, D-IV"),
        opt("B", "A-II, B-I, C-III, D-IV"),
        opt("C", "A-II, B-III, C-IV, D-I"),
        opt("D", "A-III, B-II, C-IV, D-I"),
    ],
    note="Xe shapes match side-by-side",
)

# ---------- Jan 24 S1 remaining ----------
register(
    "jee-main-2026-24-january-shift-1:q31",
    stem=(
        "Arrange the following alkenes in decreasing order of stability.\n\n"
        "Choose the correct answer from the options given below:"
    ),
    images=[
        img(
            "assets/full_papers/2026/jee-main-2026-24-january-shift-1/q31_stem_v5.png",
            "stem_figure",
            "Four alkenes I–IV",
        )
    ],
    options=[
        opt("A", "III > II > I > IV"),
        opt("B", "I > III > IV > II"),
        opt("C", "III > I > II > IV"),
        opt("D", "I > III > II > IV"),
    ],
    note="Alkene stability stem + scrubbed figure",
)

register(
    "jee-main-2026-24-january-shift-1:q43",
    stem="The correct stability order of the following diazonium salts is:",
    images=[
        img(
            "assets/full_papers/2026/jee-main-2026-24-january-shift-1/q43_stem_v5.png",
            "stem_figure",
            "Four p-substituted benzenediazonium chlorides A–D",
        )
    ],
    options=[
        opt("A", "$C > A > D > B$"),
        opt("B", "$A > C > D > B$"),
        opt("C", "$A > B > C > D$"),
        opt("D", "$C > D > B > A$"),
    ],
    note="Diazonium stem + scrubbed figure",
)

register(
    "jee-main-2026-24-january-shift-1:q44",
    stem=(
        "A student is given one compound among the following compounds that gives a positive test "
        "with Tollen's reagent. The compound is:"
    ),
    images=[
        img(
            "assets/full_papers/2026/jee-main-2026-24-january-shift-1/q44_stem_v5.png",
            "stem_figure",
            "Four THF derivatives A–D",
        )
    ],
    options=[
        opt("A", "D"),
        opt("B", "A"),
        opt("C", "B"),
        opt("D", "C"),
    ],
    note="Tollen stem figure with A–D structures (options map to structure letters)",
)

# ---------- Jan 24 S2 ----------
register(
    "jee-main-2026-24-january-shift-2:q01",
    stem=(
        "The velocity ($v$)–distance ($x$) graph is shown in the figure. "
        "Which graph represents acceleration ($a$) versus distance ($x$) for this system?"
    ),
    images=[
        img(
            "assets/full_papers/2026/jee-main-2026-24-january-shift-2/q01_stem_v5.png",
            "stem_figure",
            "v–x graph with negative slope",
        )
    ],
    options=[
        opt("A", "", img("assets/full_papers/2026/jee-main-2026-24-january-shift-2/q01_opt_a_v5.png", "option_figure", "a–x option A")),
        opt("B", "", img("assets/full_papers/2026/jee-main-2026-24-january-shift-2/q01_opt_b_v5.png", "option_figure", "a–x option B")),
        opt("C", "", img("assets/full_papers/2026/jee-main-2026-24-january-shift-2/q01_opt_c_v5.png", "option_figure", "a–x option C")),
        opt("D", "", img("assets/full_papers/2026/jee-main-2026-24-january-shift-2/q01_opt_d_v5.png", "option_figure", "a–x option D")),
    ],
    note="Missing v–x / a–x figures packed",
)

register(
    "jee-main-2026-24-january-shift-2:q18",
    stem=(
        "The binding energies for the following nuclear reactions are expressed in MeV.\n\n"
        "${}_{2}\\mathrm{He}^{3}+{}_{0}\\mathrm{n}^{1}\\rightarrow{}_{2}\\mathrm{He}^{4}+20\\,\\mathrm{MeV}$\n"
        "${}_{2}\\mathrm{He}^{4}+{}_{0}\\mathrm{n}^{1}\\rightarrow{}_{2}\\mathrm{He}^{5}-0.9\\,\\mathrm{MeV}$\n\n"
        "If $X_{3}$, $X_{4}$, $X_{5}$ denote the stability of ${}_{2}\\mathrm{He}^{3}$, "
        "${}_{2}\\mathrm{He}^{4}$ and ${}_{2}\\mathrm{He}^{5}$ respectively, then the correct order is:"
    ),
    options=[
        opt("A", "$X_{4} < X_{5} < X_{3}$"),
        opt("B", "$X_{4} > X_{5} > X_{3}$"),
        opt("C", "$X_{4} > X_{5} < X_{3}$"),
        opt("D", "$X_{4} = X_{5} = X_{3}$"),
    ],
    note="Nuclear binding equations on separate lines",
)

register(
    "jee-main-2026-24-january-shift-2:q33",
    stem=(
        "Find out the statements which are not true.\n\n"
        "A. Resonating structures with more covalent bonds and lesser charge separation are more stable.\n"
        "B. In electromeric effect, an unsaturated system shows $+E$ effect with a nucleophile and $-E$ effect with an electrophile.\n"
        "C. Inductive effect is responsible for high melting point, boiling point and dipole moment of polar compounds.\n"
        "D. The greater the number of alkyl groups attached to the doubly bonded carbon atoms, higher is the heat of hydrogenation.\n"
        "E. Stability of carbanion increases with the increase in $s$-character of the carbon carrying the negative charge.\n\n"
        "Choose the correct answer from the options given below:"
    ),
    options=[
        opt("A", "B and D only"),
        opt("B", "A, C and D only"),
        opt("C", "B, D and E only"),
        opt("D", "A, D and E only"),
    ],
    note="Statement A–E on separate lines",
)

register(
    "jee-main-2026-24-january-shift-2:q38",
    stem=(
        "The wavelength of light absorbed for the following complexes are in the order:\n\n"
        "(I) $[\\mathrm{Co}(\\mathrm{NH}_{3})_{6}]^{3+}$\n"
        "(II) $[\\mathrm{Co}(\\mathrm{H}_{2}\\mathrm{O})_{6}]^{3+}$\n"
        "(III) $[\\mathrm{Co}(\\mathrm{CN})_{6}]^{3-}$\n"
        "(IV) $[\\mathrm{Co}(\\mathrm{NH}_{3})_{5}(\\mathrm{H}_{2}\\mathrm{O})]^{3+}$\n"
        "(V) $[\\mathrm{CoF}_{6}]^{3-}$"
    ),
    options=[
        opt("A", "III < I < IV < V < II"),
        opt("B", "III < I < IV < II < V"),
        opt("C", "III < I < II < IV < V"),
        opt("D", "III < IV < I < II < V"),
    ],
    note="Complexes listed on separate lines",
)

register(
    "jee-main-2026-24-january-shift-2:q40",
    stem=(
        "From the following structures (I)–(VI), how many compounds contain at least one secondary alcohol?\n\n"
        "Choose the correct answer from the options given below:"
    ),
    images=[
        img(
            "assets/full_papers/2026/jee-main-2026-24-january-shift-2/q40_stem_v5.png",
            "stem_figure",
            "Six organic structures (I)–(VI)",
        )
    ],
    options=[
        opt("A", "Three"),
        opt("B", "Five"),
        opt("C", "Four"),
        opt("D", "Two"),
    ],
    note="Complete secondary-alcohol stem + full figure",
)

register(
    "jee-main-2026-24-january-shift-2:q41",
    stem=(
        "Given below are two statements:\n\n"
        "Statement I: Cross aldol condensation between two different aldehydes will always produce four different products.\n\n"
        "Statement II: When semicarbazide reacts with a mixture of benzaldehyde and acetophenone under optimum pH, "
        "it forms a condensation product with acetophenone only.\n\n"
        "In the light of the above statements, choose the correct answer from the options given below:"
    ),
    options=[
        opt("A", "Statement I is false but Statement II is true"),
        opt("B", "Both Statement I and Statement II are false"),
        opt("C", "Both Statement I and Statement II are true"),
        opt("D", "Statement I is true but Statement II is false"),
    ],
    note="Unstick Statement I/II spacing",
)

register(
    "jee-main-2026-24-january-shift-2:q43",
    stem=(
        "Given below are two statements:\n\n"
        "Statement I: The dipole moment of $\\mathrm{R{-}CN}$ is greater than $\\mathrm{R{-}NC}$ and "
        "$\\mathrm{R{-}NC}$ can undergo hydrolysis under acidic medium to produce $\\mathrm{RCOOH}$.\n\n"
        "Statement II: $\\mathrm{R{-}CN}$ hydrolyses under acidic medium to produce a compound which on treatment "
        "with $\\mathrm{SOCl}_{2}$, followed by addition of $\\mathrm{NH}_{3}$, gives another compound $(x)$. "
        "This compound $(x)$ on treatment with $\\mathrm{NaOCl}/\\mathrm{NaOH}$ gives a product that on treatment "
        "with $\\mathrm{CHCl}_{3}/\\mathrm{KOH}/\\Delta$ produces $\\mathrm{R{-}NC}$.\n\n"
        "In the light of the above statements, choose the correct answer from the options given below:"
    ),
    options=[
        opt("A", "Both Statement I and Statement II are false"),
        opt("B", "Statement I is false but Statement II is true"),
        opt("C", "Both Statement I and Statement II are true"),
        opt("D", "Statement I is true but Statement II is false"),
    ],
    note="Complete Statement II wording + spacing",
)

register(
    "jee-main-2026-24-january-shift-2:q46",
    stem=(
        "$0.25\\,\\mathrm{g}$ of an organic compound A containing carbon, hydrogen and oxygen was analysed "
        "using the combustion method. There was an increase in mass of the $\\mathrm{CaCl}_{2}$ tube and "
        "the potash tube at the end of the experiment. The amounts were found to be $0.15\\,\\mathrm{g}$ and "
        "$0.1837\\,\\mathrm{g}$ respectively. The percentage of oxygen in compound A is ____ \\% "
        "(Nearest integer).\n\n"
        "(Given molar mass in $\\mathrm{g\\,mol^{-1}}$: H $1$, C $12$, O $16$)"
    ),
    options=None,
    note="Combustion numerical stem spacing",
)

register(
    "jee-main-2026-24-january-shift-2:q65",
    stem=(
        "Consider the following three statements for the function $f:(0,\\infty)\\to\\mathbb{R}$ defined by "
        "$f(x)=|\\log_{e} x|-|x-1|$:\n\n"
        "(I) $f$ is differentiable at all $x>0$.\n"
        "(II) $f$ is increasing in $(0,1)$.\n"
        "(III) $f$ is decreasing in $(1,\\infty)$.\n\n"
        "Then:"
    ),
    options=[
        opt("A", "All (I), (II) and (III) are TRUE."),
        opt("B", "Only (II) and (III) are TRUE."),
        opt("C", "Only (I) is TRUE."),
        opt("D", "Only (I) and (III) are TRUE."),
    ],
    note="Math statements on separate lines",
)

# ---------- Jan 28 S1 ----------
register(
    "jee-main-2026-28-january-shift-1:q03",
    stem=(
        "A particle of mass $m$ falls from rest through a resistive medium having resistive force "
        "$F=-kv$, where $v$ is the velocity of the particle and $k$ is a constant. "
        "Which of the following graphs represents velocity ($v$) versus time ($t$)?"
    ),
    images=[],
    options=[
        opt("A", "", img("assets/full_papers/2026/jee-main-2026-28-january-shift-1/q03_opt_a_v5.png", "option_figure", "v–t option A")),
        opt("B", "", img("assets/full_papers/2026/jee-main-2026-28-january-shift-1/q03_opt_b_v5.png", "option_figure", "v–t option B")),
        opt("C", "", img("assets/full_papers/2026/jee-main-2026-28-january-shift-1/q03_opt_c_v5.png", "option_figure", "v–t option C")),
        opt("D", "", img("assets/full_papers/2026/jee-main-2026-28-january-shift-1/q03_opt_d_v5.png", "option_figure", "v–t option D")),
    ],
    note="v–t option figures packed",
)

register(
    "jee-main-2026-28-january-shift-1:q07",
    stem=(
        "Which of the following best represents the temperature versus heat supplied graph for water "
        "in the range $-20^{\\circ}\\mathrm{C}$ to $120^{\\circ}\\mathrm{C}$?"
    ),
    images=[],
    options=[
        opt("A", "", img("assets/full_papers/2026/jee-main-2026-28-january-shift-1/q07_opt_a_v5.png", "option_figure", "T–Q option A")),
        opt("B", "", img("assets/full_papers/2026/jee-main-2026-28-january-shift-1/q07_opt_b_v5.png", "option_figure", "T–Q option B")),
        opt("C", "", img("assets/full_papers/2026/jee-main-2026-28-january-shift-1/q07_opt_c_v5.png", "option_figure", "T–Q option C")),
        opt("D", "", img("assets/full_papers/2026/jee-main-2026-28-january-shift-1/q07_opt_d_v5.png", "option_figure", "T–Q option D")),
    ],
    note="T–Q option figures packed",
)

register(
    "jee-main-2026-28-january-shift-1:q26",
    stem="Which of the following points in Figure 2 most accurately represents the nodal surface as shown in Figure 1?",
    images=[
        img(
            "assets/full_papers/2026/jee-main-2026-28-january-shift-1/q26_stem_v5.png",
            "stem_figure",
            "Fig1 2s probability density; Fig2 ψ2s(x) with points A–D",
        )
    ],
    options=[opt("A", "$D$"), opt("B", "$A$"), opt("C", "$C$"), opt("D", "$B$")],
    note="Nodal surface stem figure packed",
)

register(
    "jee-main-2026-28-january-shift-1:q44",
    stem="Consider the following reactions giving major product. Identify the correct reaction.",
    images=[],
    options=[
        opt("A", "", img("assets/full_papers/2026/jee-main-2026-28-january-shift-1/q44_opt_a_v5.png", "option_figure", "reaction A")),
        opt("B", "", img("assets/full_papers/2026/jee-main-2026-28-january-shift-1/q44_opt_b_v5.png", "option_figure", "reaction B")),
        opt("C", "", img("assets/full_papers/2026/jee-main-2026-28-january-shift-1/q44_opt_c_v5.png", "option_figure", "reaction C")),
        opt("D", "", img("assets/full_papers/2026/jee-main-2026-28-january-shift-1/q44_opt_d_v5.png", "option_figure", "reaction D")),
    ],
    note="Reaction option figures packed",
)

# ---------- Jan 28 S2 ----------
register(
    "jee-main-2026-28-january-shift-2:q06",
    stem=(
        "As shown in the figure, a spring is kept in a stretched position with some extension by holding "
        "the masses $1\\,\\mathrm{kg}$ and $0.2\\,\\mathrm{kg}$ with a separation more than the spring's "
        "natural length, and then released. Assuming the horizontal surface to be frictionless, "
        "the angular frequency (in SI unit) of the system is ($k=150\\,\\mathrm{N/m}$):"
    ),
    images=[
        img(
            "assets/full_papers/2026/jee-main-2026-28-january-shift-2/q06_stem_v5.png",
            "stem_figure",
            "Two blocks connected by spring on frictionless surface",
        )
    ],
    options=[opt("A", "$5$"), opt("B", "$27$"), opt("C", "$20$"), opt("D", "$30$")],
    note="Spring–mass stem figure packed",
)

register(
    "jee-main-2026-28-january-shift-2:q31",
    stem=(
        "Observe the following equilibrium in a $1\\,\\mathrm{L}$ flask.\n\n"
        "$A(g)\\rightleftharpoons B(g)$\n\n"
        "At $T\\,\\mathrm{K}$, the equilibrium concentrations of $A$ and $B$ are $0.5\\,\\mathrm{M}$ and "
        "$0.375\\,\\mathrm{M}$ respectively. $0.1$ moles of $A$ is added into the flask and heated to "
        "$T\\,\\mathrm{K}$ to establish the equilibrium again. The new equilibrium concentrations "
        "(in M) of $A$ and $B$ are respectively:"
    ),
    options=[
        opt("A", "$0.53,\\; 0.4$"),
        opt("B", "$0.742,\\; 0.557$"),
        opt("C", "$0.557,\\; 0.418$"),
        opt("D", "$0.367,\\; 0.275$"),
    ],
    note="Fix rightleftharpoons OCR; readable equilibrium stem",
)

register(
    "jee-main-2026-28-january-shift-2:q33",
    stem="The cyclic cations having the same number of hyperconjugations are:",
    images=[
        img("assets/full_papers/2026/jee-main-2026-28-january-shift-2/q33_struct_a_v5.png", "stem_figure", "Structure A"),
        img("assets/full_papers/2026/jee-main-2026-28-january-shift-2/q33_struct_b_v5.png", "stem_figure", "Structure B"),
        img("assets/full_papers/2026/jee-main-2026-28-january-shift-2/q33_struct_c_v5.png", "stem_figure", "Structure C"),
        img("assets/full_papers/2026/jee-main-2026-28-january-shift-2/q33_struct_d_v5.png", "stem_figure", "Structure D"),
    ],
    options=[
        opt("A", "A, C and D only"),
        opt("B", "A and B only"),
        opt("C", "A and C only"),
        opt("D", "B and C only"),
    ],
    note="Hyperconjugation structures as stem figures",
)

register(
    "jee-main-2026-28-january-shift-2:q38",
    stem=(
        "The correct increasing order of spin-only magnetic moment values of the complex ions "
        "$[\\mathrm{MnBr}_{4}]^{2-}$ (A), $[\\mathrm{Cu}(\\mathrm{H}_{2}\\mathrm{O})_{6}]^{2+}$ (B), "
        "$[\\mathrm{Ni}(\\mathrm{CN})_{4}]^{2-}$ (C) and $[\\mathrm{Ni}(\\mathrm{H}_{2}\\mathrm{O})_{6}]^{2+}$ (D) is:"
    ),
    options=[
        opt("A", "$C = D < B < A$"),
        opt("B", "$C < B < D < A$"),
        opt("C", "$A = B < D < C$"),
        opt("D", "$A = B < C < D$"),
    ],
    note="Readable complex-ion order stem",
)

register(
    "jee-main-2026-28-january-shift-2:q39",
    stem="Which of the following reactions is not correctly represented?",
    images=[],
    options=[
        opt("A", "", img("assets/full_papers/2026/jee-main-2026-28-january-shift-2/q39_opt_a_v5.png", "option_figure", "reaction A")),
        opt("B", "", img("assets/full_papers/2026/jee-main-2026-28-january-shift-2/q39_opt_b_v5.png", "option_figure", "reaction B")),
        opt("C", "", img("assets/full_papers/2026/jee-main-2026-28-january-shift-2/q39_opt_c_v5.png", "option_figure", "reaction C")),
        opt("D", "", img("assets/full_papers/2026/jee-main-2026-28-january-shift-2/q39_opt_d_v5.png", "option_figure", "reaction D")),
    ],
    note="Paper-local option figures (not chapter placeholders)",
)

register(
    "jee-main-2026-28-january-shift-2:q42",
    stem=(
        "Total number of alkali-insoluble solid sulphonamides obtained by reaction of the given amines "
        "with Hinsberg's reagent is ____.\n\n"
        "Aniline, N-Methylaniline, Methanamine, N,N-Dimethylmethanamine, N-Methylmethanamine, "
        "Phenylmethanamine, N-propylaniline, N-phenylaniline, N,N-Dimethylaniline, Allylamine, Isopropylamine"
    ),
    options=[opt("A", "$2$"), opt("B", "$5$"), opt("C", "$4$"), opt("D", "$8$")],
    note="Remove OCR spaces in amine names",
)

register(
    "jee-main-2026-28-january-shift-2:q44",
    stem="Structures of four disaccharides are given below. Among the given disaccharides, the non-reducing sugar is:",
    images=[],
    options=[
        opt("A", "", img("assets/full_papers/2026/jee-main-2026-28-january-shift-2/q44_opt_a_v5.png", "option_figure", "disaccharide A")),
        opt("B", "", img("assets/full_papers/2026/jee-main-2026-28-january-shift-2/q44_opt_b_v5.png", "option_figure", "disaccharide B")),
        opt("C", "", img("assets/full_papers/2026/jee-main-2026-28-january-shift-2/q44_opt_c_v5.png", "option_figure", "disaccharide C")),
        opt("D", "", img("assets/full_papers/2026/jee-main-2026-28-january-shift-2/q44_opt_d_v5.png", "option_figure", "disaccharide D")),
    ],
    note="Disaccharide option figures packed",
)

# ---------- Prior papers re-fix ----------
register(
    "jee-main-2026-22-january-shift-1:q20",
    stem="Find the correct combination of $A$, $B$, $C$ and $D$ inputs which can cause the LED to glow.",
    images=[
        img(
            "assets/full_papers/2026/jee-main-2026-22-january-shift-1/q20_stem_v5.png",
            "stem_figure",
            "Full logic circuit with LED",
        )
    ],
    options=[
        opt("A", "$ABCD=1101$"),
        opt("B", "$ABCD=0011$"),
        opt("C", "$ABCD=1000$"),
        opt("D", "$ABCD=0100$"),
    ],
    note="Full circuit stem figure",
)

register(
    "jee-main-2026-22-january-shift-1:q34",
    stem=(
        "Consider a solution of $\\mathrm{CO_{2}}(g)$ dissolved in water in a closed container. "
        "Which one of the following plots correctly represents variation of "
        "$\\log$(partial pressure of $\\mathrm{CO_{2}}$ in vapour phase above water) [$y$-axis] with "
        "$\\log$(mole fraction of $\\mathrm{CO_{2}}$ in water) [$x$-axis] at $25^{\\circ}\\mathrm{C}$?"
    ),
    images=[],
    options=[
        opt("A", "", img("assets/full_papers/2026/jee-main-2026-22-january-shift-1/q34_opt_a_v5.png", "option_figure", "plot A")),
        opt("B", "", img("assets/full_papers/2026/jee-main-2026-22-january-shift-1/q34_opt_b_v5.png", "option_figure", "plot B")),
        opt("C", "", img("assets/full_papers/2026/jee-main-2026-22-january-shift-1/q34_opt_c_v5.png", "option_figure", "plot C")),
        opt("D", "", img("assets/full_papers/2026/jee-main-2026-22-january-shift-1/q34_opt_d_v5.png", "option_figure", "plot D")),
    ],
    note="Re-cropped option plots",
)

register(
    "jee-main-2026-22-january-shift-2:q08",
    stem=(
        "Using a simple pendulum experiment, $g$ is determined by measuring its time period $T$. "
        "Which of the following plots represents the correct relation between the pendulum length $L$ "
        "and time period $T$?"
    ),
    images=[],
    options=[
        opt("A", "", img("assets/full_papers/2026/jee-main-2026-22-january-shift-2/q08_opt_a_v5.png", "option_figure", "L–T plot A")),
        opt("B", "", img("assets/full_papers/2026/jee-main-2026-22-january-shift-2/q08_opt_b_v5.png", "option_figure", "L–T plot B")),
        opt("C", "", img("assets/full_papers/2026/jee-main-2026-22-january-shift-2/q08_opt_c_v5.png", "option_figure", "L–T plot C")),
        opt("D", "", img("assets/full_papers/2026/jee-main-2026-22-january-shift-2/q08_opt_d_v5.png", "option_figure", "L–T plot D")),
    ],
    note="Full single-option L–T plots from page",
)

register(
    "jee-main-2026-22-january-shift-2:q20",
    stem="The correct truth table for the given input data of the following logic gate is:",
    images=[
        img(
            "assets/full_papers/2026/jee-main-2026-22-january-shift-2/q20_stem_v5.png",
            "stem_figure",
            "Full logic circuit A,B,C,D → Y",
        )
    ],
    options=[
        opt("A", "", img("assets/full_papers/2026/jee-main-2026-22-january-shift-2/q20_opt_a_v5.png", "option_figure", "truth table A")),
        opt("B", "", img("assets/full_papers/2026/jee-main-2026-22-january-shift-2/q20_opt_b_v5.png", "option_figure", "truth table B")),
        opt("C", "", img("assets/full_papers/2026/jee-main-2026-22-january-shift-2/q20_opt_c_v5.png", "option_figure", "truth table C")),
        opt("D", "", img("assets/full_papers/2026/jee-main-2026-22-january-shift-2/q20_opt_d_v5.png", "option_figure", "truth table D")),
    ],
    note="Full circuit stem + full option tables",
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
    images=[],  # remove unnecessary figure
    options=[
        opt("A", "5-methylhex-2-yne"),
        opt("B", "Isopropyl but-1-yne"),
        opt("C", "2-methylhex-3-yne"),
        opt("D", "2-methylhex-2-yne"),
    ],
    note="Remove redundant stem figure",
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
    images=[],  # remove unnecessary figure
    options=[
        opt("A", "B and D only"),
        opt("B", "A and B only"),
        opt("C", "B and C only"),
        opt("D", "A and C only"),
    ],
    note="Remove unnecessary Arrhenius figure",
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
            "assets/full_papers/2026/jee-main-2026-22-january-shift-2/q44_stem_v5.png",
            "stem_figure",
            "Reaction sequence to [B]",
        )
    ],
    options=[
        opt("A", "", img("assets/full_papers/2026/jee-main-2026-22-january-shift-2/q44_opt_a_v5.png", "option_figure", "structure A")),
        opt("B", "", img("assets/full_papers/2026/jee-main-2026-22-january-shift-2/q44_opt_b_v5.png", "option_figure", "structure B")),
        opt("C", "", img("assets/full_papers/2026/jee-main-2026-22-january-shift-2/q44_opt_c_v5.png", "option_figure", "structure C")),
        opt("D", "", img("assets/full_papers/2026/jee-main-2026-22-january-shift-2/q44_opt_d_v5.png", "option_figure", "structure D")),
    ],
    note="Full single-option structure crops",
)

register(
    "jee-main-2026-23-january-shift-1:q43",
    stem="Compound $P$ undergoes the following sequence of reactions. $P$ is:",
    images=[
        img(
            "assets/full_papers/2026/jee-main-2026-23-january-shift-1/q43_stem_v5.png",
            "stem_figure",
            "Reaction sequence to cyclohexyl isocyanide",
        )
    ],
    options=[
        opt("A", "", img("assets/full_papers/2026/jee-main-2026-23-january-shift-1/q43_opt_a_v5.png", "option_figure", "option A")),
        opt("B", "", img("assets/full_papers/2026/jee-main-2026-23-january-shift-1/q43_opt_b_v5.png", "option_figure", "option B")),
        opt("C", "", img("assets/full_papers/2026/jee-main-2026-23-january-shift-1/q43_opt_c_v5.png", "option_figure", "option C")),
        opt("D", "", img("assets/full_papers/2026/jee-main-2026-23-january-shift-1/q43_opt_d_v5.png", "option_figure", "option D")),
    ],
    note="Stem + full option figures",
)

register(
    "jee-main-2026-23-january-shift-1:q44",
    stem=(
        "Consider the following sequence of reactions. Assuming that the reaction proceeds to completion, "
        "then $137$ mg of $4$-nitrotoluene will produce ____ mg of $B$.\n\n"
        "(Given molar mass in g mol$^{-1}$: H $1$, C $12$, N $14$, O $16$, Br $80$)"
    ),
    images=[
        img(
            "assets/full_papers/2026/jee-main-2026-23-january-shift-1/q44_stem_v5.png",
            "stem_figure",
            "4-nitrotoluene → A → B sequence only",
        )
    ],
    options=[
        opt("A", "$208$"),
        opt("B", "$301$"),
        opt("C", "$228$"),
        opt("D", "$146$"),
    ],
    note="Question-only stem figure (no option bleed)",
)

register(
    "jee-main-2026-23-january-shift-1:q45",
    stem=(
        "From the given following ($A$ to $D$) cyclic structures, "
        "those which will not react with Tollen's reagent are:"
    ),
    images=[
        img(
            "assets/full_papers/2026/jee-main-2026-23-january-shift-1/q45_stem_v5.png",
            "stem_figure",
            "Full sugar structures A–D",
        )
    ],
    options=[
        opt("A", "A and B"),
        opt("B", "A and D"),
        opt("C", "B and D"),
        opt("D", "B and C"),
    ],
    note="Full structures stem (tops included)",
)

register(
    "jee-main-2026-21-january-shift-1:q31",
    stem="Which of the following graphs between pressure $p$ versus volume $V$ represents the maximum work done?",
    images=[],
    options=[
        opt("A", "", img("assets/full_papers/2026/jee-main-2026-21-january-shift-1/q31_opt_a_v5.png", "option_figure", "P–V option A")),
        opt("B", "", img("assets/full_papers/2026/jee-main-2026-21-january-shift-1/q31_opt_b_v5.png", "option_figure", "P–V option B")),
        opt("C", "", img("assets/full_papers/2026/jee-main-2026-21-january-shift-1/q31_opt_c_v5.png", "option_figure", "P–V option C")),
        opt("D", "", img("assets/full_papers/2026/jee-main-2026-21-january-shift-1/q31_opt_d_v5.png", "option_figure", "P–V option D")),
    ],
    note="Hard-cut full single-option P–V graphs",
)

register(
    "jee-main-2026-21-january-shift-1:q38",
    stem="Identify $A$ in the following reaction.",
    images=[
        img(
            "assets/full_papers/2026/jee-main-2026-21-january-shift-1/q38_stem_v5.png",
            "stem_figure",
            "Reaction scheme for A only",
        )
    ],
    options=[
        opt("A", "", img("assets/full_papers/2026/jee-main-2026-21-january-shift-1/q38_opt_a_v5.png", "option_figure", "bicyclic diene A")),
        opt("B", "", img("assets/full_papers/2026/jee-main-2026-21-january-shift-1/q38_opt_b_v5.png", "option_figure", "bicyclic diene B")),
        opt("C", "", img("assets/full_papers/2026/jee-main-2026-21-january-shift-1/q38_opt_c_v5.png", "option_figure", "bicyclic diene C")),
        opt("D", "", img("assets/full_papers/2026/jee-main-2026-21-january-shift-1/q38_opt_d_v5.png", "option_figure", "bicyclic diene D")),
    ],
    note="Stem-only reaction + full option structures",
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
    out, seen = [], set()
    for r in rels:
        if r not in seen:
            out.append(r)
            seen.add(r)
    return out


def rebuild_critical_tar(extra_rels: list[str]) -> None:
    tmp_dir = ROOT / "seed" / ".crit-tmp-jan24-28"
    if tmp_dir.exists():
        shutil.rmtree(tmp_dir)
    tmp_dir.mkdir(parents=True)

    if CRITICAL_TAR.exists():
        with tarfile.open(CRITICAL_TAR, "r:gz") as tar:
            tar.extractall(tmp_dir)

    for rel in extra_rels:
        src = PUBLIC / rel
        if not src.exists():
            print("WARN missing asset", rel)
            continue
        dest = tmp_dir / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dest)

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
        payload.append(q)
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
    REPORT.write_text(json.dumps({"fixed_count": len(payload), "ids": ids, "assets": rels, "items": items}, indent=2) + "\n")
    print(json.dumps({"fixed": len(payload), "assets": len(rels)}, indent=2))


if __name__ == "__main__":
    main()
