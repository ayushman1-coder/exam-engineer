#!/usr/bin/env python3
"""Fix JEE Main 2025-04-03 Shift 2 (Afternoon) stem/option/figure issues.

Paper: jee-main-2025-3-apr-shift-2

- Q01 / Q29: lead with \"Match the following\" + compact List-I/II array
- Q20: user-friendly truth-table option latex; scrub stem-bleed on circuit figure
- Numerical blanks: neat $\\_\\_\\_\\_\\_\\_$ style + light OCR spacing cleanup
- Q33: remove wrong C9H12 isomer chapter figure; Sarthaks-verified clean solution
  (official paper + Sarthaks stem have no figure; CF blocks image scrape)
"""

from __future__ import annotations

import gzip
import json
import re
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
REPORT = ROOT / "seed" / "reports" / "fix_2025_apr3_s2_stems.json"
PUBLIC = ROOT / "public"
ARTIFACT_DIR = Path("/opt/cursor/artifacts/apr3-s2-assets")

PAPER = "jee-main-2025-3-apr-shift-2"
ASSET_DIR = f"assets/full_papers/2025/{PAPER}"

import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from scrub_watermarks import scrub_to_white  # noqa: E402

BLANK = r"$\_\_\_\_\_\_$"

NEEDED_ASSETS = [
    f"{ASSET_DIR}/q20_stem_figure_v6.png",
]

SARTHAKS_Q33 = (
    "https://www.sarthaks.com/3784339/"
    "dumas-method-estimation-nitrogen-organic-compound-gave-nitrogen-collected-temperature"
)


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


def truth(rows: list[tuple[int, int, int]]) -> str:
    body = "\\\\".join(f"{a} & {b} & {c}" for a, b, c in rows)
    return (
        "\\begin{array}{c|c|c}"
        "A & B & C\\\\\\hline "
        + body
        + "\\end{array}"
    )


def match_following(
    rows: list[tuple[str, str, str, str]],
    *,
    list_i_title: str = "",
    list_ii_title: str = "",
) -> str:
    """Compact Match the following + List-I/II array (no huge blank gaps)."""
    ti = f" ({list_i_title})" if list_i_title else ""
    tii = f" ({list_ii_title})" if list_ii_title else ""
    body = "\\\\".join(
        f"\\mathrm{{{letter}.}}\\ {left} & \\mathrm{{{roman}.}}\\ {right}"
        for letter, left, roman, right in rows
    )
    return (
        "Match the following.\n\n"
        f"\\begin{{array}}{{ll}}"
        f"\\textbf{{List-I{ti}}} & \\textbf{{List-II{tii}}}\\\\"
        f"{body}"
        "\\end{array}\n\n"
        "Choose the correct answer from the options given below:"
    )


def neat_blank(latex: str) -> str:
    """Replace ugly \\_\\_\\_ / \\_\\_\\_\\_ with consistent fill-in blank."""
    t = latex.replace("\r\n", "\n")
    # Already neat six-underscore math blank
    if BLANK in t and not re.search(r"(?<!\\)_\\_|\\_\\_(?!\\_)", t.replace(BLANK, "")):
        # still normalize any remaining ugly blanks outside the neat one
        pass
    # Collapse runs of \_ (with optional trailing %) into neat blank
    t = re.sub(r"(?:\\_)+%?", BLANK, t)
    # Also bare ____ style
    t = re.sub(r"_{4,}", BLANK, t)
    # Avoid double $$ around blank
    t = t.replace("$$\\_\\_\\_\\_\\_\\_$$", BLANK)
    t = t.replace("$" + BLANK + "$", BLANK)
    # Spacing cleanup around blanks + units
    t = re.sub(rf"{re.escape(BLANK)}\s*\\mathrm", BLANK + r"\\,\\mathrm", t)
    t = re.sub(rf"{re.escape(BLANK)}\s*%", BLANK + r"\\%", t)
    t = re.sub(rf"{re.escape(BLANK)}\s*\\%", BLANK + r"\\%", t)
    # Missing spaces before/after math (light OCR polish)
    t = re.sub(r"([A-Za-z,;:])\$(?=\\|[A-Za-z0-9])", r"\1 $", t)
    t = re.sub(r"(?<=[0-9A-Za-z}\)\]])\$([A-Za-z])", r"$ \1", t)
    t = re.sub(r"\$ (\\|[A-Za-z]_)", r"$\1", t)
    t = re.sub(r"its\$\+", "its $+", t)
    t = re.sub(r"Then\$", "Then $", t)
    t = re.sub(r"matrix\ \$", "matrix $", t)
    t = re.sub(r"Let\$\(", "Let $(", t)
    t = re.sub(r"If\$\(", "If $(", t)
    t = re.sub(r"foci\$\(", "foci $(", t)
    t = re.sub(r",\$\\mathrm", r", $\\mathrm", t)
    t = re.sub(r"Among,\$", "Among $", t)
    t = re.sub(r"nitro benzene", "nitrobenzene", t)
    t = re.sub(r"m-dinitro benzene", "m-dinitrobenzene", t)
    t = re.sub(r"\n{3,}", "\n\n", t)
    return t.strip()


def ensure_assets() -> None:
    out_dir = PUBLIC / ASSET_DIR
    out_dir.mkdir(parents=True, exist_ok=True)
    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)

    # Q20: scrub stem-bleed text from existing circuit figure
    src = PUBLIC / ASSET_DIR / "q20_stem_figure_v5.png"
    if not src.exists():
        src = PUBLIC / ASSET_DIR / "q20_stem_figure.png"
    if not src.exists():
        raise SystemExit(f"missing Q20 circuit source: {src}")
    scrubbed = scrub_to_white(Image.open(src), threshold=175, crop_top=35, crop_bottom=2)
    dest = out_dir / "q20_stem_figure_v6.png"
    scrubbed.save(dest)
    scrubbed.save(ARTIFACT_DIR / "q20_stem_figure_v6.png")
    print("wrote q20_stem_figure_v6.png", scrubbed.size)


def apply_manual_fixes(paper: dict) -> list[dict]:
    by_no = {q["q_no"]: q for q in paper["questions"]}
    out: list[dict] = []

    # ---- Q01: Match the following (dimensions) ----
    q = deepcopy(by_no[1])
    q["id"] = f"{PAPER}:q01"
    q["stem"] = {
        "latex": match_following(
            [
                ("A", r"\text{Boltzmann constant}", "I", r"\mathrm{ML^{2}T^{-1}}"),
                ("B", r"\text{Coefficient of viscosity}", "II", r"\mathrm{MLT^{-3}K^{-1}}"),
                ("C", r"\text{Planck's constant}", "III", r"\mathrm{ML^{2}T^{-2}K^{-1}}"),
                ("D", r"\text{Thermal conductivity}", "IV", r"\mathrm{ML^{-1}T^{-1}}"),
            ]
        ),
        "images": [],
    }
    q["options"] = [
        opt("A", "(A)-(III), (B)-(IV), (C)-(I), (D)-(II)"),
        opt("B", "(A)-(II), (B)-(III), (C)-(IV), (D)-(I)"),
        opt("C", "(A)-(III), (B)-(II), (C)-(I), (D)-(IV)"),
        opt("D", "(A)-(III), (B)-(IV), (C)-(II), (D)-(I)"),
    ]
    out.append(q)

    # ---- Q20: truth-table options + clean circuit figure ----
    q = deepcopy(by_no[20])
    q["id"] = f"{PAPER}:q20"
    q["stem"] = {
        "latex": "The truth table corresponding to the circuit given below is",
        "images": [
            img(
                f"{ASSET_DIR}/q20_stem_figure_v6.png",
                "Logic circuit: inputs A,B into OR; A and OR output into AND giving C",
            )
        ],
    }
    q["options"] = [
        opt("A", truth([(0, 0, 0), (1, 0, 0), (0, 1, 0), (1, 1, 1)])),
        opt("B", truth([(0, 0, 0), (0, 1, 0), (1, 0, 1), (1, 1, 1)])),
        opt("C", truth([(0, 0, 1), (1, 0, 0), (0, 1, 0), (1, 1, 0)])),
        opt("D", truth([(0, 0, 1), (0, 1, 0), (1, 0, 0), (1, 1, 0)])),
    ]
    out.append(q)

    # ---- Q29: Match the following (periodic families) ----
    q = deepcopy(by_no[29])
    q["id"] = f"{PAPER}:q29"
    q["stem"] = {
        "latex": match_following(
            [
                ("A", r"\text{Pnicogen (group 15)}", "I", r"\mathrm{Ts}"),
                ("B", r"\text{Chalcogen}", "II", r"\mathrm{Og}"),
                ("C", r"\text{Halogen}", "III", r"\mathrm{Lv}"),
                ("D", r"\text{Noble gas}", "IV", r"\mathrm{Mc}"),
            ],
            list_i_title="Family",
            list_ii_title="Symbol of Element",
        ),
        "images": [],
    }
    q["options"] = [
        opt("A", "(A)-(IV), (B)-(I), (C)-(II), (D)-(III)"),
        opt("B", "(A)-(IV), (B)-(III), (C)-(I), (D)-(II)"),
        opt("C", "(A)-(III), (B)-(I), (C)-(IV), (D)-(II)"),
        opt("D", "(A)-(II), (B)-(III), (C)-(IV), (D)-(I)"),
    ]
    out.append(q)

    # ---- Q33: remove wrong figure; Sarthaks-clean solution ----
    q = deepcopy(by_no[33])
    q["id"] = f"{PAPER}:q33"
    q["stem"] = {
        "latex": (
            "In Dumas' method for estimation of nitrogen, $0.4\\,\\mathrm{g}$ of an organic "
            "compound gave $60\\,\\mathrm{mL}$ of nitrogen collected at $300\\,\\mathrm{K}$ "
            "temperature and $715\\,\\mathrm{mm\\,Hg}$ pressure. The percentage composition of "
            "nitrogen in the compound is\n"
            "(Given: Aqueous tension at $300\\,\\mathrm{K}=15\\,\\mathrm{mm\\,Hg}$)"
        ),
        # Official paper + Sarthaks stem are text-only; prior asset was a wrong
        # C9H12 isomer diagram from GOC chapter q325.
        "images": [],
    }
    q["options"] = [
        opt("A", r"$15.71\%$"),
        opt("B", r"$20.95\%$"),
        opt("C", r"$17.46\%$"),
        opt("D", r"$7.85\%$"),
    ]
    q["solution"] = {
        "latex": (
            "Pressure of dry $\\mathrm{N_{2}}=715-15=700\\,\\mathrm{mm\\,Hg}"
            "=\\dfrac{700}{760}\\,\\mathrm{atm}$.\n\n"
            "Moles of $\\mathrm{N_{2}}$ evolved "
            "$=\\dfrac{PV}{RT}"
            "=\\dfrac{\\dfrac{700}{760}\\times 60\\times 10^{-3}}{0.0821\\times 300}"
            "=0.0022\\,\\mathrm{mol}$.\n\n"
            "Mass of $\\mathrm{N_{2}}=0.0022\\times 28=0.063\\,\\mathrm{g}$.\n\n"
            "Percentage of nitrogen "
            "$=\\dfrac{0.063}{0.4}\\times 100=15.71\\%$."
        ),
        "status": "ready",
        "images": [],
    }
    out.append(q)

    # ---- Numerical blanks (user-friendly) ----
    blank_nos = [21, 22, 23, 24, 25, 46, 48, 49, 50, 71, 72, 73, 74, 75]
    for n in blank_nos:
        q = deepcopy(by_no[n])
        q["id"] = f"{PAPER}:q{n:02d}"
        stem = deepcopy(q.get("stem") or {})
        latex = stem.get("latex") or ""
        cleaned = neat_blank(latex)
        # Extra per-question polish
        if n == 21:
            cleaned = (
                "A physical quantity $C$ is related to four other quantities "
                "$p$, $q$, $r$ and $s$ as follows "
                "$C=\\dfrac{p q^{2}}{r^{3}\\sqrt{s}}$. "
                "The percentage errors in the measurement of $p$, $q$, $r$ and $s$ are "
                "$1\\%$, $2\\%$, $3\\%$ and $2\\%$ respectively. "
                f"The percentage error in the measurement of $C$ will be {BLANK}."
            )
        elif n == 24:
            cleaned = (
                "Light from a point source in air falls on a spherical glass surface "
                "(refractive index $\\mu=1.5$ and radius of curvature $=50\\,\\mathrm{cm}$). "
                "The image is formed at a distance of $200\\,\\mathrm{cm}$ from the glass "
                "surface inside the glass. The magnitude of distance of the light source "
                "from the glass surface is $\\_\\_\\_\\_\\_\\_\\,\\mathrm{m}$."
            )
        elif n == 46:
            cleaned = (
                "A sample of n-octane ($1.14\\,\\mathrm{g}$) was completely burnt in excess "
                "of oxygen in a bomb calorimeter, whose heat capacity is "
                "$5\\,\\mathrm{kJ\\,K^{-1}}$. As a result of combustion reaction, the "
                "temperature of the calorimeter is increased by $5\\,\\mathrm{K}$. "
                "The magnitude of the heat of combustion of octane at constant volume is "
                "$\\_\\_\\_\\_\\_\\_\\,\\mathrm{kJ\\,mol^{-1}}$ (nearest integer)."
            )
        elif n == 48:
            cleaned = (
                "The total number of structural isomers possible for the substituted "
                f"benzene derivatives with the molecular formula $\\mathrm{{C_{{9}}H_{{12}}}}$ "
                f"is {BLANK}."
            )
        elif n == 49:
            cleaned = (
                "$X\\,\\mathrm{g}$ of nitrobenzene on nitration gave "
                "$4.2\\,\\mathrm{g}$ of m-dinitrobenzene. "
                "$X=\\_\\_\\_\\_\\_\\_\\,\\mathrm{g}$ (nearest integer).\n"
                "[Given: molar mass (in $\\mathrm{g\\,mol^{-1}}$) "
                "$\\mathrm{C}:12$, $\\mathrm{H}:1$, $\\mathrm{O}:16$, $\\mathrm{N}:14$]"
            )
        elif n == 50:
            cleaned = (
                "Among $\\mathrm{Sc}$, $\\mathrm{Mn}$, $\\mathrm{Co}$ and $\\mathrm{Cu}$, "
                "identify the element with highest enthalpy of atomisation. The spin-only "
                "magnetic moment value of that element in its $+2$ oxidation state is "
                f"{BLANK} BM (nearest integer)."
            )
        elif n == 71:
            cleaned = (
                "Let $(1+x+x^{2})^{10}=a_{0}+a_{1}x+a_{2}x^{2}+\\dots+a_{20}x^{20}$. "
                "If $(a_{1}+a_{3}+a_{5}+\\dots+a_{19})-11 a_{2}=121 k$, then $k$ is equal to "
                f"{BLANK}."
            )
        elif n == 72:
            cleaned = (
                "If the equation of the hyperbola with foci $(4,2)$ and $(8,2)$ is "
                "$3 x^{2}-y^{2}-\\alpha x+\\beta y+\\gamma=0$, then "
                f"$\\alpha+\\beta+\\gamma$ is equal to {BLANK}."
            )
        elif n == 73:
            cleaned = (
                "If $\\displaystyle\\lim_{x\\to 0}\\left(\\dfrac{\\tan x}{x}\\right)^{1/x^{2}}=p$, "
                f"then $96\\log_{{e}} p$ is equal to {BLANK}."
            )
        elif n == 74:
            cleaned = (
                "Let $I$ be the identity matrix of order $3\\times 3$ and for the matrix "
                "$A=\\begin{bmatrix}\\lambda & 2 & 3\\\\ 4 & 5 & 6\\\\ 7 & -1 & 2\\end{bmatrix}$, "
                "$|A|=-1$. Let $B$ be the inverse of the matrix "
                "$\\mathrm{adj}(A\\cdot\\mathrm{adj}(A^{2}))$. "
                f"Then $|(\\lambda B+I)|$ is equal to {BLANK}."
            )
        elif n == 75:
            cleaned = (
                "Let $\\vec{a}=\\hat{i}+2\\hat{j}+\\hat{k}$, "
                "$\\vec{b}=3\\hat{i}-3\\hat{j}+3\\hat{k}$, "
                "$\\vec{c}=2\\hat{i}-\\hat{j}+2\\hat{k}$ and $\\vec{d}$ be a vector such that "
                "$\\vec{b}\\times\\vec{d}=\\vec{c}\\times\\vec{d}$ and $\\vec{a}\\cdot\\vec{d}=4$. "
                f"Then $|(\\vec{{a}}\\times\\vec{{d}})|^{{2}}$ is equal to {BLANK}."
            )
        else:
            cleaned = neat_blank(cleaned)
            # Ensure trailing period where original had one-ish
            if n in (22, 23, 25) and not cleaned.endswith("."):
                cleaned = cleaned.rstrip(".") + "."
        stem["latex"] = cleaned
        q["stem"] = stem
        out.append(q)

    index = {q["q_no"]: i for i, q in enumerate(paper["questions"])}
    for q in out:
        paper["questions"][index[q["q_no"]]] = q
    return out


def sync_chapter_q325(bank: dict, paper_q33: dict) -> dict | None:
    """Keep GOC chapter copy in sync (same Dumas stem; drop wrong figure)."""
    for ch in bank.get("chapters") or []:
        for idx, q in enumerate(ch.get("questions") or []):
            if q.get("id") != "chemistry:general-organic-chemistry:q325":
                continue
            fixed = deepcopy(q)
            fixed["stem"] = {
                "latex": paper_q33["stem"]["latex"],
                "images": [],
            }
            fixed["options"] = deepcopy(paper_q33["options"])
            fixed["solution"] = deepcopy(paper_q33["solution"])
            ch["questions"][idx] = fixed
            return fixed
    return None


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
    payload = list(manual)
    touched = {q["id"] for q in manual}
    items = [{"id": q["id"], "kind": "manual_apr3_s2", "note": "stem/option/figure fix"} for q in manual]

    q33 = next(q for q in manual if q["q_no"] == 33)
    ch = sync_chapter_q325(bank, q33)
    if ch:
        payload.append(ch)
        touched.add(ch["id"])
        items.append({"id": ch["id"], "kind": "chapter_sync", "note": "drop wrong C9H12 figure"})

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
                "sarthaks_q33": SARTHAKS_Q33,
                "q33_note": (
                    "Official AcadXL page + Sarthaks stem are text-only; removed wrong "
                    "GOC C9H12 isomer figure. Solution rewritten from Sarthaks text "
                    "(CF blocked direct image scrape)."
                ),
                "items": items,
            },
            indent=2,
        )
        + "\n"
    )
    print(json.dumps({"manual": len(manual), "touched": len(touched), "assets": len(NEEDED_ASSETS)}, indent=2))


if __name__ == "__main__":
    main()
