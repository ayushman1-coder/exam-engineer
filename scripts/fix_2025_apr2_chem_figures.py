#!/usr/bin/env python3
"""Fix JEE Main 2025-04-02 S1 Chemistry figures/text + bank-wide bare mathrm.

- Q33: scrubbed apparatus figure; fix \\neq options
- Q38: fix bare mathrm in options (A/B labels + units)
- Q40: clean vanillin structure-only figure
- Q42: drop wrong stem photo (latex already has structures)
- Q48: full Q→QH2 reaction image only (couple text stays in stem)
- Q49: full kinetics graph crop
- Also repair bare `mathrm{...}` (missing backslash) across all years' options/stems
  so literal \"mathrm\" does not appear in the UI.
"""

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
REPORT = ROOT / "seed" / "reports" / "fix_2025_apr2_chem_figures.json"
PUBLIC = ROOT / "public"

PAPER = "jee-main-2025-2-apr-shift-1"
ASSET_DIR = f"assets/full_papers/2025/{PAPER}"

NEEDED_ASSETS = [
    f"{ASSET_DIR}/q33_stem_figure.png",
    f"{ASSET_DIR}/q33_stem_figure_v5.png",
    f"{ASSET_DIR}/q40_stem_figure.png",
    f"{ASSET_DIR}/q40_stem_figure_v5.png",
    f"{ASSET_DIR}/q48_stem_figure.png",
    f"{ASSET_DIR}/q48_stem_figure_v5.png",
    f"{ASSET_DIR}/q49_stem_figure.png",
    f"{ASSET_DIR}/q49_stem_figure_v5.png",
]

BARE_MATHRM = re.compile(r"(?<!\\)mathrm\{")
EQ_ZERO = re.compile(r"\$d([wuU]|q)\s+eq\s*0\$")


def img(path: str, alt: str) -> dict:
    return {"path": path, "role": "stem_figure", "alt": alt}


def opt(label: str, latex: str) -> dict:
    return {"label": label, "latex": latex, "image": None}


def fix_bare_mathrm(text: str) -> str:
    if not text:
        return text
    return BARE_MATHRM.sub(r"\\mathrm{", text)


def upsert_ids(path: Path, ids: list[str]) -> None:
    existing = json.loads(path.read_text()) if path.exists() else []
    seen = set(existing)
    for i in ids:
        if i not in seen:
            existing.append(i)
            seen.add(i)
    path.write_text(json.dumps(existing, indent=2) + "\n")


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
            print("WARN missing asset for tar", rel)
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


def apply_manual_paper_fixes(paper: dict) -> list[dict]:
    """Return updated question objects for Apr 2 S1 chem fixes."""
    by_no = {q["q_no"]: q for q in paper["questions"]}
    out: list[dict] = []

    # Q33 — figure remount + \\neq options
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

    # Q38 — remove broken bare mathrm; keep upright A/B via \mathrm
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
    # Plain A/B labels — avoid broken OCR "mathrm{A}" showing literally in the UI
    q["options"] = [
        opt("A", r"$1400\ \mathrm{mm\,Hg},\ A$"),
        opt("B", r"$1400\ \mathrm{mm\,Hg},\ B$"),
        opt("C", r"$600\ \mathrm{mm\,Hg},\ B$"),
        opt("D", r"$600\ \mathrm{mm\,Hg},\ A$"),
    ]
    out.append(q)

    # Q40 — clean vanillin figure only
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

    # Q42 — latex structures are enough; drop wrong photo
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

    # Q48 — couple text in stem; image = full reaction only
    q = deepcopy(by_no[48])
    q["id"] = f"{PAPER}:q48"
    q["stem"] = {
        "latex": (
            "Consider the following electrochemical cell at standard condition:\n"
            "$\\mathrm{Au(s)\\,|\\,QH_{2},\\,Q\\,|\\,NH_{4}X(0.01)\\,||\\,Ag^{+}(1\\,M)\\,|\\,Ag(s)}$\n"
            "$E_{\\mathrm{cell}}=+0.4\\ \\mathrm{V}$\n"
            "The couple $\\mathrm{QH_{2}/Q}$ represents quinhydrone electrode, the half cell "
            "reaction is given below.\n"
            "$\\mathrm{Q}+2e^{-}+2\\mathrm{H}^{+}\\rightarrow\\mathrm{QH_{2}}$\n"
            "$E^{\\circ}_{\\mathrm{Q/QH_{2}}}=+0.7\\ \\mathrm{V}$\n"
            "[Given: $E^{\\circ}_{\\mathrm{Ag^{+}/Ag}}=+0.8\\ \\mathrm{V}$ and "
            "$\\dfrac{2.303 RT}{F}=0.06\\ \\mathrm{V}$]\n"
            "The $pK_{b}$ value of the ammonium halide salt $(\\mathrm{NH_{4}X})$ used here is "
            "$\\_\\_\\_\\_\\_\\_$(nearest integer)."
        ),
        "images": [
            img(
                f"{ASSET_DIR}/q48_stem_figure_v5.png",
                "Full quinhydrone half-cell reaction: quinone (Q) to hydroquinone (QH2)",
            )
        ],
    }
    out.append(q)

    # Q49 — full graph figure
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
                "Linear plot of t1/2 vs [A]0 through origin with slope 76.92",
            )
        ],
    }
    out.append(q)

    # write back into paper
    index = {q["q_no"]: i for i, q in enumerate(paper["questions"])}
    for q in out:
        paper["questions"][index[q["q_no"]]] = q
    return out


def fix_latex_fields(q: dict) -> bool:
    """Fix bare mathrm / eq typos in stem + options. Returns True if changed."""
    changed = False
    stem = q.get("stem") if isinstance(q.get("stem"), dict) else None
    if stem:
        latex = stem.get("latex") or ""
        fixed = fix_bare_mathrm(latex)
        fixed = EQ_ZERO.sub(lambda m: f"$d{m.group(1)}\\neq 0$", fixed)
        if fixed != latex:
            stem["latex"] = fixed
            changed = True
    for o in q.get("options") or []:
        latex = o.get("latex") or ""
        fixed = fix_bare_mathrm(latex)
        fixed = EQ_ZERO.sub(lambda m: f"$d{m.group(1)}\\neq 0$", fixed)
        if fixed != latex:
            o["latex"] = fixed
            changed = True
    return changed


def main() -> None:
    for rel in NEEDED_ASSETS:
        if not (PUBLIC / rel).exists():
            raise SystemExit(f"missing required asset: {rel}")

    with gzip.open(BANK_PATH, "rt", encoding="utf-8") as f:
        bank = json.load(f)

    papers = {p["id"]: p for p in bank["papers"]}
    paper = papers.get(PAPER)
    if not paper:
        raise SystemExit(f"missing paper {PAPER}")

    payload: list[dict] = []
    items: list[dict] = []
    touched: set[str] = set()

    manual = apply_manual_paper_fixes(paper)
    for q in manual:
        payload.append(q)
        touched.add(q["id"])
        items.append({"id": q["id"], "kind": "manual_apr2_s1", "note": "chem figure/text fix"})

    # Bank-wide bare mathrm repair (options + stems), all years
    bare_fixed = 0
    for p in bank["papers"]:
        for idx, target in enumerate(p["questions"]):
            qid = target.get("id") or f"{p['id']}:q{target['q_no']}"
            if qid in touched:
                # still ensure manual ones already have correct latex
                continue
            q = deepcopy(target)
            q["id"] = qid
            if fix_latex_fields(q):
                p["questions"][idx] = q
                payload.append(q)
                touched.add(qid)
                bare_fixed += 1
                items.append({"id": qid, "kind": "bare_mathrm", "note": "fixed missing \\ before mathrm"})

    for ch in bank.get("chapters") or []:
        for idx, target in enumerate(ch.get("questions") or []):
            qid = target.get("id")
            if not qid or qid in touched:
                continue
            q = deepcopy(target)
            if fix_latex_fields(q):
                ch["questions"][idx] = q
                payload.append(q)
                touched.add(qid)
                bare_fixed += 1
                items.append({"id": qid, "kind": "bare_mathrm_chapter", "note": "fixed missing \\ before mathrm"})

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

    rebuild_critical_tar(NEEDED_ASSETS)

    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(
        json.dumps(
            {
                "manual_ids": [q["id"] for q in manual],
                "bare_mathrm_fixed": bare_fixed,
                "overlay_upserts": len(payload),
                "assets": NEEDED_ASSETS,
                "items": items[:80],
                "items_total": len(items),
            },
            indent=2,
        )
        + "\n"
    )
    print(
        json.dumps(
            {
                "manual": len(manual),
                "bare_mathrm_fixed": bare_fixed,
                "overlay_upserts": len(payload),
                "assets": len(NEEDED_ASSETS),
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
