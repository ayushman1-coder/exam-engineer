#!/usr/bin/env python3
"""Remount Jan 21–28 v6 figure crops + clean match-list / user-friendly stems."""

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
REPORT = ROOT / "seed" / "reports" / "fix_2026_jan21_28_recrops.json"
PUBLIC = ROOT / "public"
FIXMAP = Path("/tmp/2026_jan_recrop_map.json")

FIXES: dict[str, dict] = {}


def img(path: str, role: str, alt: str) -> dict:
    return {"path": path, "role": role, "alt": alt}


def opt(label: str, latex: str | None = None, image: dict | None = None) -> dict:
    return {"label": label, "latex": latex or "", "image": image}


def register(qid: str, *, stem: str, options: list | None = None, images: list | None = None, note: str = "") -> None:
    FIXES[qid] = {"stem": stem, "images": images, "options": options, "note": note}


def _cell(s: str) -> str:
    t = (s or "").strip()
    while True:
        m = re.fullmatch(r"\$(.+)\$", t, flags=re.S)
        if not m:
            break
        t = m.group(1)
    # strip accidental outer dollars left mid-string
    t = t.replace("$", "")
    if "\\" in t or "_" in t or "^" in t or "=" in t or t.startswith("["):
        return t
    return "\\text{" + t + "}"


def match_array(list_i_title: str, list_ii_title: str, rows: list[tuple[tuple[str, str], tuple[str, str]]]) -> str:
    body = "\\\\".join(
        f"\\mathrm{{{a}}}\\ {_cell(left)} & \\mathrm{{{b}}}\\ {_cell(right)}"
        for (a, left), (b, right) in rows
    )
    ti = f" ({list_i_title})" if list_i_title else ""
    tii = f" ({list_ii_title})" if list_ii_title else ""
    return (
        "Match List-I with List-II.\n\n"
        f"\\begin{{array}}{{ll}}\\textbf{{List-I{ti}}} & "
        f"\\textbf{{List-II{tii}}}\\\\"
        f"{body}"
        "\\end{array}\n\n"
        "Choose the correct answer from the options given below:"
    )


# ---------- Match lists / user-friendly ----------
register(
    "jee-main-2026-21-january-shift-2:q42",
    stem=match_array(
        "Reagents",
        "Reaction involving aldehydes",
        [
            (("A.", "H$_{2}$, Pd–BaSO$_{4}$"), ("I.", "Etard reaction")),
            (("B.", "SnCl$_{2}$, HCl"), ("II.", "Rosenmund reduction")),
            (("C.", "CrO$_{2}$Cl$_{2}$, CS$_{2}$"), ("III.", "Gattermann–Koch reaction")),
            (("D.", "CO, HCl, anhyd. AlCl$_{3}$"), ("IV.", "Stephen reaction")),
        ],
    ),
    options=[
        opt("A", "A-IV, B-III, C-I, D-II"),
        opt("B", "A-II, B-IV, C-I, D-III"),
        opt("C", "A-IV, B-I, C-II, D-III"),
        opt("D", "A-II, B-III, C-IV, D-I"),
    ],
    note="Clean match array (no nested $)",
)

register(
    "jee-main-2026-22-january-shift-1:q31",
    stem=match_array(
        "Thermodynamic process",
        "Magnitude in kJ",
        [
            (
                (
                    "A.",
                    "Work done in reversible isothermal expansion of $2\\,\\mathrm{mol}$ ideal gas "
                    "from $2\\,\\mathrm{dm^{3}}$ to $20\\,\\mathrm{dm^{3}}$ at $300\\,\\mathrm{K}$",
                ),
                ("I.", "4"),
            ),
            (
                (
                    "B.",
                    "Work done in irreversible isothermal expansion of $1\\,\\mathrm{mol}$ ideal gas "
                    "from $1\\,\\mathrm{m^{3}}$ to $3\\,\\mathrm{m^{3}}$ at $300\\,\\mathrm{K}$ "
                    "against constant pressure $3\\,\\mathrm{kPa}$",
                ),
                ("II.", "11.5"),
            ),
            (
                (
                    "C.",
                    "Change in internal energy for adiabatic expansion of $1\\,\\mathrm{mol}$ ideal gas, "
                    "$\\Delta T=320\\,\\mathrm{K}$, $\\bar{C}_{V}=\\dfrac{3}{2}R$",
                ),
                ("III.", "6"),
            ),
            (
                (
                    "D.",
                    "Change in enthalpy at constant pressure of $1\\,\\mathrm{mol}$ ideal gas, "
                    "$\\Delta T=337\\,\\mathrm{K}$, $\\bar{C}_{p}=\\dfrac{5}{2}R$",
                ),
                ("IV.", "7"),
            ),
        ],
    ),
    options=[
        opt("A", "A-II, B-III, C-I, D-IV"),
        opt("B", "A-III, B-II, C-IV, D-I"),
        opt("C", "A-II, B-I, C-III, D-IV"),
        opt("D", "A-I, B-II, C-III, D-IV"),
    ],
    note="Thermo match like Q1 layout",
)

register(
    "jee-main-2026-22-january-shift-1:q43",
    stem=match_array(
        "Reagents",
        "Reaction involving carbonyls",
        [
            (("A.", "NH$_{2}$NH$_{2}$, KOH"), ("I.", "Tollen's test")),
            (("B.", "Ag(NH$_{3}$)$_{2}$OH"), ("II.", "Clemmensen reduction")),
            (("C.", "Aq. CuSO$_{4}$, sodium potassium tartrate, KOH"), ("III.", "Wolff–Kishner reduction")),
            (("D.", "Zn–Hg, HCl"), ("IV.", "Fehling's test")),
        ],
    ),
    options=[
        opt("A", "A-II, B-I, C-IV, D-III"),
        opt("B", "A-III, B-IV, C-I, D-II"),
        opt("C", "A-III, B-I, C-IV, D-II"),
        opt("D", "A-IV, B-III, C-II, D-I"),
    ],
    note="Carbonyl match cleaned",
)

register(
    "jee-main-2026-22-january-shift-2:q45",
    stem=match_array(
        "Reaction of glucose with",
        "Product formed",
        [
            (("A.", "Hydroxylamine"), ("I.", "Gluconic acid")),
            (("B.", "Br$_{2}$ water"), ("II.", "Glucose pentaacetate")),
            (("C.", "Excess acetic anhydride"), ("III.", "Saccharic acid")),
            (("D.", "Concentrated HNO$_{3}$"), ("IV.", "Glucoxime")),
        ],
    ),
    options=[
        opt("A", "A-III, B-I, C-IV, D-II"),
        opt("B", "A-I, B-III, C-IV, D-II"),
        opt("C", "A-IV, B-III, C-II, D-I"),
        opt("D", "A-IV, B-I, C-II, D-III"),
    ],
    note="Glucose match cleaned",
)

register(
    "jee-main-2026-23-january-shift-1:q40",
    stem=match_array(
        "Functional group detection",
        "Change observed",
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
    note="Baeyer/Tollen match side-by-side",
)

register(
    "jee-main-2026-21-january-shift-1:q30",
    stem=(
        "Given below are two statements:\n\n"
        "Statement I: The number of species among "
        "$\\mathrm{SF}_{4}$, $\\mathrm{NH}_{4}^{+}$, $[\\mathrm{NiCl}_{4}]^{2-}$, $\\mathrm{XeF}_{4}$, "
        "$[\\mathrm{PtCl}_{4}]^{2-}$, $\\mathrm{SeF}_{4}$ and $[\\mathrm{Ni(CN)}_{4}]^{2-}$ "
        "that have tetrahedral geometry is $3$.\n\n"
        "Statement II: In the set $\\mathrm{NO}_{2}$, $\\mathrm{BeH}_{2}$, $\\mathrm{BF}_{3}$, $\\mathrm{AlCl}_{3}$, "
        "all the molecules have an incomplete octet around the central atom.\n\n"
        "In the light of the above statements, choose the correct answer from the options given below:"
    ),
    options=[
        opt("A", "Statement I is true but Statement II is false"),
        opt("B", "Statement I is false but Statement II is true"),
        opt("C", "Both Statement I and Statement II are true"),
        opt("D", "Both Statement I and Statement II are false"),
    ],
    images=[],
    note="User-friendly statement layout (text-only on paper)",
)

register(
    "jee-main-2026-28-january-shift-2:q33",
    stem=(
        "The cyclic cations having the same number of hyperconjugations are:\n\n"
        "Structures A–D are shown in the figure.\n\n"
        "Choose the correct answer from the options given below:"
    ),
    images=[
        img(
            "assets/full_papers/2026/jee-main-2026-28-january-shift-2/q33_stem_v6.png",
            "stem_figure",
            "Cyclic cations A, B, C and D",
        )
    ],
    options=[
        opt("A", "A, C and D only"),
        opt("B", "A and B only"),
        opt("C", "A and C only"),
        opt("D", "B and C only"),
    ],
    note="Single A–D stem plate instead of broken per-letter crops",
)


def upsert_ids(path: Path, ids: list[str]) -> None:
    existing = json.loads(path.read_text()) if path.exists() else []
    seen = set(existing)
    for i in ids:
        if i not in seen:
            existing.append(i)
            seen.add(i)
    path.write_text(json.dumps(existing, indent=2) + "\n")


def apply_fixmap_to_question(q: dict, entry: dict) -> None:
    stem = q.get("stem") if isinstance(q.get("stem"), dict) else {"latex": "", "images": []}
    if entry.get("stem"):
        alt = "Figure"
        old = (stem.get("images") or [{}])
        if old and isinstance(old[0], dict) and old[0].get("alt"):
            alt = old[0]["alt"]
        stem["images"] = [img(entry["stem"], "stem_figure", alt)]
        q["stem"] = stem
    opts_map = entry.get("options") or {}
    if opts_map and q.get("options"):
        for o in q["options"]:
            lab = o.get("label")
            path = opts_map.get(lab) or opts_map.get(str(lab).upper()) or opts_map.get(str(lab).lower())
            if path:
                o["image"] = img(path, "option_figure", f"Option {lab}")
                o["latex"] = o.get("latex") or ""


def collect_asset_rels(questions: list[dict]) -> list[str]:
    rels: list[str] = []
    for q in questions:
        stem = q.get("stem") or {}
        for im in stem.get("images") or []:
            if isinstance(im, dict) and im.get("path"):
                rels.append(im["path"])
        for o in q.get("options") or []:
            im = o.get("image") if isinstance(o, dict) else None
            if isinstance(im, dict) and im.get("path"):
                rels.append(im["path"])
    out, seen = [], set()
    for r in rels:
        if r not in seen:
            out.append(r)
            seen.add(r)
    return out


def rebuild_critical_tar(extra_rels: list[str]) -> None:
    tmp_dir = ROOT / "seed" / ".crit-tmp-jan-recrop"
    if tmp_dir.exists():
        shutil.rmtree(tmp_dir)
    tmp_dir.mkdir(parents=True)

    if CRITICAL_TAR.exists():
        with tarfile.open(CRITICAL_TAR, "r:gz") as tar:
            tar.extractall(tmp_dir)

    # pack all new v6 assets under 2026
    for p in sorted((PUBLIC / "assets" / "full_papers" / "2026").rglob("*_v6.png")):
        rel = str(p.relative_to(PUBLIC))
        dest = tmp_dir / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(p, dest)
        # also keep overwritten v5 siblings if present
        v5 = p.with_name(p.name.replace("_v6.png", "_v5.png"))
        if v5.exists():
            rel5 = str(v5.relative_to(PUBLIC))
            dest5 = tmp_dir / rel5
            dest5.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(v5, dest5)

    for rel in extra_rels:
        src = PUBLIC / rel
        if not src.exists():
            print("WARN missing", rel)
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
    fixmap = json.loads(FIXMAP.read_text()) if FIXMAP.exists() else {}
    with gzip.open(BANK_PATH, "rt", encoding="utf-8") as f:
        bank = json.load(f)
    papers = {p["id"]: p for p in bank["papers"]}
    payload: list[dict] = []
    items: list[dict] = []
    touched: set[str] = set()

    # 1) Explicit stem/option rewrites
    for qid, fix in FIXES.items():
        pid, qpart = qid.split(":")
        n = int(qpart[1:])
        paper = papers.get(pid)
        if not paper:
            print("WARN missing paper", pid)
            continue
        target = next((q for q in paper["questions"] if q.get("q_no") == n or q.get("id") == qid), None)
        if not target:
            print("WARN missing q", qid)
            continue
        q = deepcopy(target)
        q["id"] = qid
        old_stem = q.get("stem") if isinstance(q.get("stem"), dict) else {"latex": "", "images": []}
        images = fix["images"] if fix["images"] is not None else old_stem.get("images") or []
        q["stem"] = {"latex": fix["stem"], "images": images}
        if fix["options"] is not None:
            q["options"] = fix["options"]
        # still apply fixmap if present (unless images explicitly set)
        if qid in fixmap and fix["images"] is None:
            apply_fixmap_to_question(q, fixmap[qid])
        for i, old in enumerate(paper["questions"]):
            if old.get("q_no") == n or old.get("id") == qid:
                paper["questions"][i] = q
                break
        payload.append(q)
        touched.add(qid)
        items.append({"id": qid, "note": fix["note"], "kind": "manual"})

    # 2) Remount remaining fixmap qids to v6
    for qid, entry in fixmap.items():
        if qid in touched:
            # already handled, but if manual left images None and map has stem/opts, remount
            continue
        if qid.endswith(":q30"):
            continue
        pid, qpart = qid.split(":")
        n = int(qpart[1:])
        paper = papers.get(pid)
        if not paper:
            continue
        target = next((q for q in paper["questions"] if q.get("q_no") == n or q.get("id") == qid), None)
        if not target:
            continue
        q = deepcopy(target)
        apply_fixmap_to_question(q, entry)
        # specific stem text for image-only questions
        if qid == "jee-main-2026-24-january-shift-1:q31":
            q["stem"]["latex"] = (
                "Arrange the following alkenes in decreasing order of stability.\n\n"
                "Choose the correct answer from the options given below:"
            )
        if qid == "jee-main-2026-24-january-shift-2:q40":
            q["stem"]["latex"] = (
                "From the following structures (I)–(VI), how many compounds contain at least one secondary alcohol?\n\n"
                "Choose the correct answer from the options given below:"
            )
        if qid == "jee-main-2026-24-january-shift-2:q01":
            q["stem"]["latex"] = (
                "The velocity ($v$)–distance ($x$) graph is shown in the figure. "
                "Which graph represents acceleration ($a$) versus distance ($x$) for this system?"
            )
        if qid == "jee-main-2026-23-january-shift-1:q44":
            # keep latex; ensure stem image remounted
            pass
        for i, old in enumerate(paper["questions"]):
            if old.get("q_no") == n or old.get("id") == qid:
                paper["questions"][i] = q
                break
        payload.append(q)
        touched.add(qid)
        items.append({"id": qid, "note": entry.get("notes") or "v6 remount", "kind": "remount"})

    # Q33 already in FIXES with v6 stem — ensure touched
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

    rels = collect_asset_rels(payload)
    rebuild_critical_tar(rels)

    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(
        json.dumps({"fixed_count": len(payload), "ids": ids, "assets": rels, "items": items}, indent=2) + "\n"
    )
    print(json.dumps({"fixed": len(payload), "assets": len(rels)}, indent=2))


if __name__ == "__main__":
    main()
