#!/usr/bin/env python3
"""Fix JEE Main 2025-04-04 Shift 1 (Morning) figure/stem issues.

Paper: jee-main-2025-4-apr-shift-1

Sarthaks eConnect blobs were Cloudflare-blocked in this environment, so stem
figures are recropped + watermark-scrubbed from AcadXL page renders, and
chemistry option structures are redrawn as clean line art on white.

- Q11: full sheets+sphere stem figure (scrub); fix \\neq in option C
- Q23: full four-capacitor figure (no stem/answer bleed); neat blank
- Q28: OCR/latex cleanup for molecule list + options
- Q32: full option figures A–D (hydroquinone / benzene / phenol / catechol)
- Q41: reaction-sequence stem figure only (no option bleed)
- Q74: remove misplaced chapter text-image; neat blank
- Paper-wide: replace ugly \\_\\_\\_\\_ blanks with $\\_\\_\\_\\_\\_\\_$
"""

from __future__ import annotations

import gzip
import json
import math
import re
import shutil
from copy import deepcopy
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
BANK_PATH = ROOT / "seed" / "bank.json.gz"
OVERLAY_PATH = ROOT / "seed" / "repairs" / "all_subjects_changed_questions.json"
REPAIR_IDS = ROOT / "seed" / "repair-ids.json"
ALL_IDS = ROOT / "seed" / "all-subjects-repair-ids.json"
CRITICAL_DIR = ROOT / "seed" / "assets-critical"
REPORT = ROOT / "seed" / "reports" / "fix_2025_apr4_s1_figures.json"
PUBLIC = ROOT / "public"

PAPER = "jee-main-2025-4-apr-shift-1"
ASSET_DIR = f"assets/full_papers/2025/{PAPER}"
RENDERS = Path(
    "/opt/cursor/artifacts/jee-acadxl/renders/full_papers/2025/jee-main-2025-4-apr-shift-1"
)

import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from scrub_watermarks import scrub_to_white  # noqa: E402

BLANK = r"$\_\_\_\_\_\_$"

NEEDED_ASSETS = [
    f"{ASSET_DIR}/q11_stem_figure_v6.png",
    f"{ASSET_DIR}/q23_stem_figure_v6.png",
    f"{ASSET_DIR}/q32_option_A_v6.png",
    f"{ASSET_DIR}/q32_option_B_v6.png",
    f"{ASSET_DIR}/q32_option_C_v6.png",
    f"{ASSET_DIR}/q32_option_D_v6.png",
    f"{ASSET_DIR}/q41_stem_figure_v6.png",
    f"{ASSET_DIR}/q41_option_A_v6.png",
    f"{ASSET_DIR}/q41_option_B_v6.png",
    f"{ASSET_DIR}/q41_option_C_v6.png",
    f"{ASSET_DIR}/q41_option_D_v6.png",
]

# page, box (L,T,R,B), scrub kwargs — AcadXL render fallback
CROPS: dict[str, tuple[str, tuple[int, int, int, int], dict]] = {
    "q11_stem_figure_v6.png": ("page-04.png", (100, 985, 1040, 1185), {"threshold": 205}),
    "q23_stem_figure_v6.png": ("page-08.png", (550, 85, 1090, 335), {"threshold": 185}),
    "q41_stem_figure_v6.png": ("page-15.png", (90, 55, 1060, 218), {"threshold": 175}),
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


def neat_blank(latex: str) -> str:
    """Replace ugly \\_\\_\\_ / ____ with consistent fill-in blank."""
    t = latex.replace("\r\n", "\n")
    placeholder = "<<<NEAT_BLANK>>>"
    inner = "<<<INNER_BLANK>>>"  # underscores only, already inside $...$
    # Protect already-neat blanks
    t = t.replace(BLANK, placeholder)
    # Broken OCR: "where $ x=$\_\_\_\_." → "where $x=\_\_\_\_\_\_$."
    t = re.sub(
        r"\$\s*([A-Za-z]+)\s*=\s*\$(?:\\_)+\.?",
        lambda m: f"${m.group(1)}={inner}$.",
        t,
    )
    # Remaining underscore runs → neat blank
    t = re.sub(r"(?:\\_)+%?", placeholder, t)
    t = re.sub(r"_{4,}", placeholder, t)
    t = t.replace(inner, r"\_\_\_\_\_\_")
    t = t.replace(placeholder, BLANK)
    # Collapse accidental $$ nesting around blanks
    t = t.replace("$$\\_\\_\\_\\_\\_\\_$$", BLANK)
    t = t.replace("$" + BLANK + "$", BLANK)
    t = t.replace("$" + BLANK, BLANK)
    t = t.replace(BLANK + "$", BLANK)
    t = re.sub(rf"{re.escape(BLANK)}\s*\\mathrm", BLANK + r"\\,\\mathrm", t)
    t = re.sub(rf"{re.escape(BLANK)}\s*%", BLANK + r"\\%", t)
    t = re.sub(rf"{re.escape(BLANK)}\s*\\%", BLANK + r"\\%", t)
    return t


def _font(size: int) -> ImageFont.ImageFont:
    for p in (
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
        "/usr/share/fonts/truetype/freefont/FreeSans.ttf",
    ):
        if Path(p).exists():
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def _hex_pts(cx: float, cy: float, r: float) -> list[tuple[float, float]]:
    return [
        (cx + r * math.cos(-math.pi / 2 + i * math.pi / 3), cy + r * math.sin(-math.pi / 2 + i * math.pi / 3))
        for i in range(6)
    ]


def _draw_benzene(draw: ImageDraw.ImageDraw, cx: float, cy: float, r: float, width: int = 3) -> list:
    pts = _hex_pts(cx, cy, r)
    draw.line(pts + [pts[0]], fill=0, width=width)

    def inset(p: tuple[float, float], factor: float = 0.18) -> tuple[float, float]:
        return (p[0] * (1 - factor) + cx * factor, p[1] * (1 - factor) + cy * factor)

    for i in (0, 2, 4):
        draw.line([inset(pts[i]), inset(pts[(i + 1) % 6])], fill=0, width=max(2, width - 1))
    return pts


def _draw_cyclohexane(draw: ImageDraw.ImageDraw, cx: float, cy: float, r: float, width: int = 3) -> list:
    pts = _hex_pts(cx, cy, r)
    draw.line(pts + [pts[0]], fill=0, width=width)
    return pts


def _draw_cycloheptane(draw: ImageDraw.ImageDraw, cx: float, cy: float, r: float, width: int = 3) -> list:
    pts = [
        (cx + r * math.cos(-math.pi / 2 + i * 2 * math.pi / 7), cy + r * math.sin(-math.pi / 2 + i * 2 * math.pi / 7))
        for i in range(7)
    ]
    draw.line(pts + [pts[0]], fill=0, width=width)
    return pts


def _canvas(w: int, h: int) -> Image.Image:
    return Image.new("RGB", (w, h), "white")


def draw_chem_options(out_dir: Path) -> None:
    """Clean white-bg option figures (Sarthaks blocked → redraw)."""
    font_l = _font(28)
    font_s = _font(26)
    font_m = _font(24)

    # Q32A hydroquinone
    im = _canvas(360, 320)
    d = ImageDraw.Draw(im)
    d.text((20, 12), "(A)", fill=0, font=font_l)
    pts = _draw_benzene(d, 180, 170, 70)
    top, bot = pts[0], pts[3]
    d.line([(top[0], top[1] - 8), (top[0], top[1] - 28)], fill=0, width=3)
    d.text((top[0] - 18, top[1] - 58), "OH", fill=0, font=font_s)
    d.line([(bot[0], bot[1] + 8), (bot[0], bot[1] + 28)], fill=0, width=3)
    d.text((bot[0] - 18, bot[1] + 30), "OH", fill=0, font=font_s)
    im.save(out_dir / "q32_option_A_v6.png")

    # Q32B benzene
    im = _canvas(360, 260)
    d = ImageDraw.Draw(im)
    d.text((20, 12), "(B)", fill=0, font=font_l)
    _draw_benzene(d, 180, 145, 75)
    im.save(out_dir / "q32_option_B_v6.png")

    # Q32C phenol
    im = _canvas(360, 300)
    d = ImageDraw.Draw(im)
    d.text((20, 12), "(C)", fill=0, font=font_l)
    pts = _draw_benzene(d, 180, 170, 70)
    top = pts[0]
    d.line([(top[0], top[1] - 8), (top[0], top[1] - 28)], fill=0, width=3)
    d.text((top[0] - 18, top[1] - 58), "OH", fill=0, font=font_s)
    im.save(out_dir / "q32_option_C_v6.png")

    # Q32D catechol
    im = _canvas(380, 300)
    d = ImageDraw.Draw(im)
    d.text((20, 12), "(D)", fill=0, font=font_l)
    cx, cy, r = 200.0, 170.0, 70.0
    pts = _draw_benzene(d, cx, cy, r)

    def outward(p: tuple[float, float], length: float = 32.0) -> tuple[float, float]:
        vx, vy = p[0] - cx, p[1] - cy
        n = math.hypot(vx, vy) or 1.0
        return (p[0] + vx / n * length, p[1] + vy / n * length)

    o0, o1 = outward(pts[0]), outward(pts[1])
    d.line([pts[0], o0], fill=0, width=3)
    d.line([pts[1], o1], fill=0, width=3)
    d.text((o0[0] - 14, o0[1] - 28), "OH", fill=0, font=font_s)
    d.text((o1[0] + 4, o1[1] - 14), "OH", fill=0, font=font_s)
    im.save(out_dir / "q32_option_D_v6.png")

    # Q41A 1-bromo-1-methylcyclohexane
    im = _canvas(360, 280)
    d = ImageDraw.Draw(im)
    d.text((20, 12), "(A)", fill=0, font=font_l)
    pts = _draw_cyclohexane(d, 180, 170, 70)
    top = pts[0]
    d.line([(top[0], top[1]), (top[0], top[1] - 40)], fill=0, width=3)
    d.text((top[0] - 22, top[1] - 68), "CH3", fill=0, font=font_m)
    d.line([(top[0], top[1]), (top[0] + 45, top[1] - 30)], fill=0, width=3)
    d.text((top[0] + 48, top[1] - 42), "Br", fill=0, font=font_m)
    im.save(out_dir / "q41_option_A_v6.png")

    # Q41B 1-bromo-2-methylcyclohexane
    im = _canvas(380, 280)
    d = ImageDraw.Draw(im)
    d.text((20, 12), "(B)", fill=0, font=font_l)
    pts = _draw_cyclohexane(d, 180, 170, 70)
    top, nxt = pts[0], pts[1]
    d.line([(top[0], top[1]), (top[0], top[1] - 40)], fill=0, width=3)
    d.text((top[0] - 22, top[1] - 68), "CH3", fill=0, font=font_m)
    d.line([(nxt[0], nxt[1]), (nxt[0] + 40, nxt[1] - 28)], fill=0, width=3)
    d.text((nxt[0] + 42, nxt[1] - 40), "Br", fill=0, font=font_m)
    im.save(out_dir / "q41_option_B_v6.png")

    # Q41C (bromomethyl)cyclohexane
    im = _canvas(360, 300)
    d = ImageDraw.Draw(im)
    d.text((20, 12), "(C)", fill=0, font=font_l)
    pts = _draw_cyclohexane(d, 180, 180, 70)
    top = pts[0]
    mid = (top[0], top[1] - 35)
    d.line([top, mid], fill=0, width=3)
    d.line([mid, (mid[0] + 40, mid[1] - 18)], fill=0, width=3)
    d.text((mid[0] + 42, mid[1] - 30), "Br", fill=0, font=font_m)
    im.save(out_dir / "q41_option_C_v6.png")

    # Q41D bromocycloheptane
    im = _canvas(380, 280)
    d = ImageDraw.Draw(im)
    d.text((20, 12), "(D)", fill=0, font=font_l)
    pts = _draw_cycloheptane(d, 180, 160, 75)
    idx = max(range(7), key=lambda i: pts[i][0])
    p = pts[idx]
    d.line([p, (p[0] + 40, p[1])], fill=0, width=3)
    d.text((p[0] + 42, p[1] - 14), "Br", fill=0, font=font_m)
    im.save(out_dir / "q41_option_D_v6.png")


def ensure_assets() -> None:
    out_dir = PUBLIC / ASSET_DIR
    out_dir.mkdir(parents=True, exist_ok=True)
    if not RENDERS.exists():
        raise SystemExit(f"missing renders: {RENDERS}")

    for name, (page, box, kw) in CROPS.items():
        raw = Image.open(RENDERS / page).crop(box)
        scrubbed = scrub_to_white(raw, **kw)
        scrubbed.save(out_dir / name)
        print("wrote", name, scrubbed.size)

    draw_chem_options(out_dir)
    for name in (
        "q32_option_A_v6.png",
        "q32_option_B_v6.png",
        "q32_option_C_v6.png",
        "q32_option_D_v6.png",
        "q41_option_A_v6.png",
        "q41_option_B_v6.png",
        "q41_option_C_v6.png",
        "q41_option_D_v6.png",
    ):
        print("wrote", name, Image.open(out_dir / name).size)


def apply_manual_fixes(paper: dict) -> list[dict]:
    by_no = {q["q_no"]: q for q in paper["questions"]}
    out: list[dict] = []

    # ---- Q11: clean stem figure + \\neq option ----
    q = deepcopy(by_no[11])
    q["id"] = f"{PAPER}:q11"
    q["stem"] = {
        "latex": (
            "Two infinite identical charged sheets and a charged spherical body of charge density "
            "$\\rho$ are arranged as shown in the figure. Then the correct relation between the "
            "electric fields at points $A$, $B$, $C$ and $D$ is:"
        ),
        "images": [
            img(
                f"{ASSET_DIR}/q11_stem_figure_v6.png",
                "Two +σ sheets with charged sphere +ρ; points A,B between sheets, C and D outside at 2 cm",
            )
        ],
    }
    q["options"] = [
        opt("A", r"$\vec{E}_{A}=\vec{E}_{B};\ \vec{E}_{C}=\vec{E}_{D}$"),
        opt("B", r"$\vec{E}_{A}>\vec{E}_{B};\ \vec{E}_{C}=\vec{E}_{D}$"),
        opt("C", r"$\vec{E}_{C}\neq\vec{E}_{D};\ \vec{E}_{A}>\vec{E}_{B}$"),
        opt("D", r"$|\vec{E}_{A}|=|\vec{E}_{B}|;\ \vec{E}_{C}>\vec{E}_{D}$"),
    ]
    out.append(q)

    # ---- Q23: full capacitor figure + neat blank ----
    q = deepcopy(by_no[23])
    q["id"] = f"{PAPER}:q23"
    q["stem"] = {
        "latex": (
            "Four capacitors each of capacitance $16\\,\\mu\\mathrm{F}$ are connected as shown in "
            f"the figure. The capacitance between points A and B is {BLANK} (in $\\mu\\mathrm{{F}}$)."
        ),
        "images": [
            img(
                f"{ASSET_DIR}/q23_stem_figure_v6.png",
                "Four capacitors C with alternate nodes shorted to A and B (all parallel)",
            )
        ],
    }
    out.append(q)

    # ---- Q28: user-friendly OCR/latex cleanup ----
    q = deepcopy(by_no[28])
    q["id"] = f"{PAPER}:q28"
    q["stem"] = {
        "latex": (
            "Which of the following molecule(s) show(s) paramagnetic behaviour?\n"
            "(A) $\\mathrm{O}_{2}$\\quad (B) $\\mathrm{N}_{2}$\\quad (C) $\\mathrm{F}_{2}$"
            "\\quad (D) $\\mathrm{S}_{2}$\\quad (E) $\\mathrm{Cl}_{2}$\n\n"
            "Choose the correct answer from the options given below:"
        ),
        "images": [],
    }
    q["options"] = [
        opt("A", "B only"),
        opt("B", "A and C only"),
        opt("C", "A and E only"),
        opt("D", "A and D only"),
    ]
    out.append(q)

    # ---- Q32: full option structure figures ----
    q = deepcopy(by_no[32])
    q["id"] = f"{PAPER}:q32"
    q["stem"] = {
        "latex": (
            "Benzene is treated with oleum to produce compound (X) which when further heated with "
            "molten sodium hydroxide followed by acidification produces compound (Y). The compound "
            "Y is treated with zinc metal to produce compound (Z). Identify the structure of "
            "compound (Z) from the following options."
        ),
        "images": [],
    }
    q["options"] = [
        opt(
            "A",
            "",
            img(
                f"{ASSET_DIR}/q32_option_A_v6.png",
                "para-dihydroxybenzene / hydroquinone",
                role="option_figure",
            ),
        ),
        opt(
            "B",
            "",
            img(
                f"{ASSET_DIR}/q32_option_B_v6.png",
                "benzene",
                role="option_figure",
            ),
        ),
        opt(
            "C",
            "",
            img(
                f"{ASSET_DIR}/q32_option_C_v6.png",
                "phenol",
                role="option_figure",
            ),
        ),
        opt(
            "D",
            "",
            img(
                f"{ASSET_DIR}/q32_option_D_v6.png",
                "ortho-dihydroxybenzene / catechol",
                role="option_figure",
            ),
        ),
    ]
    out.append(q)

    # ---- Q41: stem reaction figure only + clean option figures ----
    q = deepcopy(by_no[41])
    q["id"] = f"{PAPER}:q41"
    q["stem"] = {
        "latex": "Predict the major product of the following reaction sequence:",
        "images": [
            img(
                f"{ASSET_DIR}/q41_stem_figure_v6.png",
                "Methylcyclohexane with (1) Br2/hv (2) Alc.KOH Δ (3) HBr/ROOR hv → ?",
            )
        ],
    }
    q["options"] = [
        opt(
            "A",
            "",
            img(
                f"{ASSET_DIR}/q41_option_A_v6.png",
                "1-bromo-1-methylcyclohexane",
                role="option_figure",
            ),
        ),
        opt(
            "B",
            "",
            img(
                f"{ASSET_DIR}/q41_option_B_v6.png",
                "1-bromo-2-methylcyclohexane",
                role="option_figure",
            ),
        ),
        opt(
            "C",
            "",
            img(
                f"{ASSET_DIR}/q41_option_C_v6.png",
                "(bromomethyl)cyclohexane",
                role="option_figure",
            ),
        ),
        opt(
            "D",
            "",
            img(
                f"{ASSET_DIR}/q41_option_D_v6.png",
                "bromocycloheptane",
                role="option_figure",
            ),
        ),
    ]
    out.append(q)

    # ---- Q50: neat blank before DNA sequence ----
    q = deepcopy(by_no[50])
    q["id"] = f"{PAPER}:q50"
    q["stem"] = {
        "latex": (
            "The total number of hydrogen bonds of a DNA-double Helix strand whose one strand has "
            f"the following sequence of bases is {BLANK}.\n"
            "$5'-\\mathrm{G{-}G{-}C{-}A{-}A{-}A{-}T{-}C{-}G{-}G{-}C{-}T{-}A}-3'$"
        ),
        "images": [],
    }
    out.append(q)

    # ---- Q74: remove image; neat blank ----
    q = deepcopy(by_no[74])
    q["id"] = f"{PAPER}:q74"
    q["stem"] = {
        "latex": (
            "Let $m$ and $n$ be the number of points at which the function "
            "$f(x)=\\max\\{x,\\ x^{3},\\ x^{5},\\ \\dots,\\ x^{21}\\}$, $x\\in\\mathbb{R}$, "
            f"is not differentiable and not continuous, respectively. Then $m+n$ is equal to {BLANK}."
        ),
        "images": [],
    }
    out.append(q)

    # ---- Paper-wide neat blanks for remaining numericals ----
    blank_nos = [21, 22, 24, 25, 46, 47, 48, 49, 71, 72, 73, 75]
    touched_nos = {q["q_no"] for q in out}
    for n in blank_nos:
        if n in touched_nos:
            continue
        src = by_no.get(n)
        if not src:
            continue
        latex = (src.get("stem") or {}).get("latex") or ""
        cleaned = neat_blank(latex)
        if cleaned == latex:
            continue
        q = deepcopy(src)
        q["id"] = src.get("id") or f"{PAPER}:q{n:02d}"
        q.setdefault("stem", {})["latex"] = cleaned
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
    touched = {q["id"] for q in manual}
    items = [{"id": q["id"], "kind": "manual_apr4_s1", "note": "figure/stem fix"} for q in manual]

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
    for q in manual:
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
                "source": "acadxl_renders_fallback_sarthaks_cloudflare_blocked",
            },
            indent=2,
        )
        + "\n"
    )
    print(json.dumps({"manual": len(manual), "assets": len(NEEDED_ASSETS)}, indent=2))


if __name__ == "__main__":
    main()
