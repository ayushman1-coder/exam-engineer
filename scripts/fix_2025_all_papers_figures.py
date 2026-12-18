#!/usr/bin/env python3
"""Fix JEE Main 2025 papers: side-by-side match lists, OCR spacing, v5 image remounts."""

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
REPORT = ROOT / "seed" / "reports" / "fix_2025_all_papers_figures.json"
PUBLIC = ROOT / "public"
FIXMAP = Path("/tmp/2025_image_fix_map.json")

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
    t = fix_ocr_spaces(t)
    if "\\" in t or "_" in t or "^" in t or "=" in t or t.startswith("[") or "Delta" in t or "mathrm" in t:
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


OCR_PHRASES = [
    (r"Compress\s+i\s+bil\s+it\s+y", "Compressibility"),
    (r"Electro\s+phil\s+e", "Electrophile"),
    (r"para\s+magnetic", "paramagnetic"),
    (r"di\s+magnetic", "diamagnetic"),
    (r"Tetra\s+methyl\s+penta\s+ne", "Tetramethylpentane"),
    (r"Tetra\s+methyl\s+heptane", "Tetramethylheptane"),
    (r"Tetra\s+methyl\s+hexane", "Tetramethylhexane"),
    (r"di\s+nitro", "dinitro"),
    (r"tri\s+nitro", "trinitro"),
    (r"chloro\s+benzene", "chlorobenzene"),
    (r"Benz\s+aldehyde", "Benzaldehyde"),
    (r"Na\s+X\b", "NaX"),
    (r"Na\s+Br\b", "NaBr"),
    (r"Na\s+I\b", "NaI"),
    (r"Al\s+Cl", "AlCl"),
    (r"Sn\s+Cl", "SnCl"),
    (r"Cr\s+O", "CrO"),
    (r"Ba\s+SO", "BaSO"),
    (r"Cu\s+Cl", "CuCl"),
    (r"Hg\s+O", "HgO"),
    (r"Pb\s+O", "PbO"),
    (r"KMn\s+O", "KMnO"),
    (r"\$\s*eq\s*0", r"$\\neq 0"),
]


def fix_ocr_spaces(text: str) -> str:
    t = text
    for pat, rep in OCR_PHRASES:
        t = re.sub(pat, rep, t, flags=re.I)
    return t


def clean_option_latex(latex: str) -> str:
    t = (latex or "").strip()
    t = t.replace("\\n", " ")
    t = re.sub(r"\s+", " ", t)
    t = fix_ocr_spaces(t)
    # normalize match-option style
    t = t.replace("--", "-")
    return t


# ---------- Manual hard match cases ----------
register(
    "jee-main-2025-22-jan-shift-2:q44",
    stem=(
        "Match List-I with List-II.\n\n"
        "List-I (Compounds) and List-II (Catalyst / Reagents) are shown in the figure "
        "for reduction to the corresponding amines.\n\n"
        "Choose the correct answer from the options given below:"
    ),
    images=None,  # keep scrubbed structure figure; remount upgrades to v5
    options=[
        opt("A", "(A)-(II), (B)-(I), (C)-(III), (D)-(IV)"),
        opt("B", "(A)-(III), (B)-(II), (C)-(IV), (D)-(I)"),
        opt("C", "(A)-(II), (B)-(IV), (C)-(III), (D)-(I)"),
        opt("D", "(A)-(III), (B)-(IV), (C)-(II), (D)-(I)"),
    ],
    note="Structure match: clean stem + keep List-I/II figure",
)

register(
    "jee-main-2025-23-jan-shift-2:q42",
    stem=(
        "Match List-I with List-II.\n\n"
        "List-I gives isomers of $\\mathrm{C_{10}H_{14}}$ and List-II gives their ozonolysis products "
        "(structures as in the figure).\n\n"
        "Choose the correct answer from the options given below:"
    ),
    images=None,  # keep existing stem figure; remount pass will upgrade to v5
    note="Match list with structure figure kept; stem cleaned",
)

register(
    "jee-main-2025-24-jan-shift-2:q41",
    stem=match_array(
        "Transition metal ion",
        "Spin-only magnetic moment (B.M.)",
        [
            (("A.", "$\\mathrm{Ti^{3+}}$"), ("I.", "$3.87$")),
            (("B.", "$\\mathrm{V^{2+}}$"), ("II.", "$0.00$")),
            (("C.", "$\\mathrm{Ni^{2+}}$"), ("III.", "$1.73$")),
            (("D.", "$\\mathrm{Sc^{3+}}$"), ("IV.", "$2.84$")),
        ],
    ),
    options=[
        opt("A", "(A)-(III), (B)-(I), (C)-(IV), (D)-(II)"),
        opt("B", "(A)-(III), (B)-(I), (C)-(II), (D)-(IV)"),
        opt("C", "(A)-(IV), (B)-(II), (C)-(III), (D)-(I)"),
        opt("D", "(A)-(II), (B)-(IV), (C)-(I), (D)-(III)"),
    ],
    note="Jammed match → side-by-side array",
)

register(
    "jee-main-2025-24-jan-shift-2:q43",
    stem=match_array(
        "Reactions",
        "Name reactions",
        [
            (
                (
                    "A.",
                    "$\\mathrm{RCN}\\xrightarrow[\\text{(ii) }\\mathrm{H_{3}O^{+}}]{\\text{(i) }\\mathrm{SnCl_{2},HCl}}\\mathrm{RCHO}$",
                ),
                ("I.", "Etard reaction"),
            ),
            (
                ("B.", "Benzoyl chloride $\\xrightarrow{\\mathrm{H_{2}/Pd{-}BaSO_{4}}}$ Benzaldehyde"),
                ("II.", "Gatterman–Koch reaction"),
            ),
            (
                (
                    "C.",
                    "Toluene $\\xrightarrow[\\text{(ii) }\\mathrm{H_{3}O^{+}}]{\\text{(i) }\\mathrm{CrO_{2}Cl_{2},CS_{2}}}$ Benzaldehyde",
                ),
                ("III.", "Rosenmund reduction"),
            ),
            (
                (
                    "D.",
                    "Benzene $\\xrightarrow[\\text{(ii) anhyd. }\\mathrm{AlCl_{3}/CuCl}]{\\text{(i) }\\mathrm{CO,HCl}}$ Benzaldehyde",
                ),
                ("IV.", "Stephen reaction"),
            ),
        ],
    ),
    options=[
        opt("A", "(A)-(III), (B)-(IV), (C)-(II), (D)-(I)"),
        opt("B", "(A)-(I), (B)-(III), (C)-(II), (D)-(IV)"),
        opt("C", "(A)-(III), (B)-(IV), (C)-(I), (D)-(II)"),
        opt("D", "(A)-(IV), (B)-(III), (C)-(I), (D)-(II)"),
    ],
    note="Reaction match → side-by-side array",
)

register(
    "jee-main-2025-24-jan-shift-2:q45",
    stem=(
        "Match List-I with List-II.\n\n"
        "\\begin{array}{ll}\\textbf{List-I (Nucleobase)} & \\textbf{List-II (Structure)}\\\\"
        "\\mathrm{A.}\\ \\text{Adenine} & \\mathrm{I.}\\ \\text{(structure I as shown)}\\\\"
        "\\mathrm{B.}\\ \\text{Cytosine} & \\mathrm{II.}\\ \\text{(structure II as shown)}\\\\"
        "\\mathrm{C.}\\ \\text{Thymine} & \\mathrm{III.}\\ \\text{(structure III as shown)}\\\\"
        "\\mathrm{D.}\\ \\text{Uracil} & \\mathrm{IV.}\\ \\text{(structure IV as shown)}"
        "\\end{array}\n\n"
        "Choose the correct answer from the options given below:"
    ),
    images=None,
    options=[
        opt("A", "(A)-(IV), (B)-(III), (C)-(II), (D)-(I)"),
        opt("B", "(A)-(III), (B)-(IV), (C)-(II), (D)-(I)"),
        opt("C", "(A)-(III), (B)-(IV), (C)-(I), (D)-(II)"),
        opt("D", "(A)-(III), (B)-(I), (C)-(IV), (D)-(II)"),
    ],
    note="Nucleobase match array + keep structure figure",
)

register(
    "jee-main-2025-4-apr-shift-2:q10",
    stem=match_array(
        "",
        "",
        [
            (("A.", "Isobaric"), ("I.", "$\\Delta Q=\\Delta W$")),
            (("B.", "Isochoric"), ("II.", "$\\Delta Q=\\Delta U$")),
            (("C.", "Adiabatic"), ("III.", "$\\Delta Q=0$")),
            (("D.", "Isothermal"), ("IV.", "$\\Delta Q=\\Delta U+P\\Delta V$")),
        ],
    )
    + "\n\n"
    "$\\Delta Q=$ heat supplied, $\\Delta W=$ work done by the system, $\\Delta U=$ change in internal energy, "
    "$P=$ pressure, $\\Delta V=$ change in volume.",
    options=[
        opt("A", "(A)-(IV), (B)-(III), (C)-(II), (D)-(I)"),
        opt("B", "(A)-(IV), (B)-(I), (C)-(III), (D)-(II)"),
        opt("C", "(A)-(IV), (B)-(II), (C)-(III), (D)-(I)"),
        opt("D", "(A)-(II), (B)-(IV), (C)-(III), (D)-(I)"),
    ],
    note="Markdown table match → array",
)

register(
    "jee-main-2025-4-apr-shift-2:q32",
    stem=match_array(
        "Separation of",
        "Separation technique",
        [
            (("A.", "Aniline from aniline–water mixture"), ("I.", "Simple distillation")),
            (("B.", "Glycerol from spent-lye in soap industry"), ("II.", "Fractional distillation")),
            (("C.", "Different fractions of crude oil in petroleum industry"), ("III.", "Distillation at reduced pressure")),
            (("D.", "Chloroform–aniline mixture"), ("IV.", "Steam distillation")),
        ],
    ),
    options=[
        opt("A", "(A)-(IV), (B)-(III), (C)-(II), (D)-(I)"),
        opt("B", "(A)-(I), (B)-(II), (C)-(III), (D)-(IV)"),
        opt("C", "(A)-(III), (B)-(IV), (C)-(I), (D)-(II)"),
        opt("D", "(A)-(II), (B)-(I), (C)-(IV), (D)-(III)"),
    ],
    note="Markdown table match → array",
)

register(
    "jee-main-2025-7-apr-shift-2:q41",
    stem=match_array(
        "Conversion",
        "Reagents / conditions",
        [
            (("A.", "Chlorobenzene $\\rightarrow$ phenol"), ("I.", "Warm $\\mathrm{H_{2}O}$")),
            (("B.", "1-Chloro-4-nitrobenzene $\\rightarrow$ 4-nitrophenol"), ("II.", "(a) $\\mathrm{NaOH}$, $368\\,\\mathrm{K}$; (b) $\\mathrm{H_{3}O^{+}}$")),
            (("C.", "1-Chloro-2,4-dinitrobenzene $\\rightarrow$ 2,4-dinitrophenol"), ("III.", "(a) $\\mathrm{NaOH}$, $443\\,\\mathrm{K}$; (b) $\\mathrm{H_{3}O^{+}}$")),
            (("D.", "1-Chloro-2,4,6-trinitrobenzene $\\rightarrow$ 2,4,6-trinitrophenol"), ("IV.", "(a) $\\mathrm{NaOH}$, $623\\,\\mathrm{K}$, $300\\,\\mathrm{atm}$; (b) $\\mathrm{H_{3}O^{+}}$")),
        ],
    ),
    images=[],
    options=[
        opt("A", "(A)-(II), (B)-(III), (C)-(I), (D)-(IV)"),
        opt("B", "(A)-(III), (B)-(IV), (C)-(II), (D)-(I)"),
        opt("C", "(A)-(IV), (B)-(III), (C)-(II), (D)-(I)"),
        opt("D", "(A)-(IV), (B)-(III), (C)-(I), (D)-(II)"),
    ],
    note="Conversion match → side-by-side array",
)


HEADER = re.compile(
    r"(?:^|\n)[ \t]*(List|LIST)[ \t]*[-–]?[ \t]*(?P<which>II|I)(?![I\w])[ \t]*(?P<title>[^\n]*)",
    re.M,
)
LABEL_RE = re.compile(
    r"(?:(?<=^)|(?<=\n))[ \t]*"
    r"(?:\((A|B|C|D|IV|III|II|I)\)|(A|B|C|D|IV|III|II|I)\.)[ \t]*",
    re.M,
)


def normalize(s: str) -> str:
    s = s.replace("\\n", "\n").replace("\r", "\n")
    s = re.sub(r"\\\\+", "\n", s)
    s = re.sub(r"\|?\s*---+\s*\|?", "\n", s)
    s = s.replace("|", "\n")
    return s


def extract_list_blocks(latex: str):
    t = normalize(latex)
    t = re.split(r"Choose the correct answer from the options given below:?", t, flags=re.I)[0]
    headers = list(HEADER.finditer(t))
    li = None
    lii = None
    for m in headers:
        which = m.group("which")
        line_end = t.find("\n", m.start())
        line = t[m.start() : line_end if line_end != -1 else len(t)]
        if which == "I" and re.search(r"List\s*[-–]?\s*II", line, re.I):
            continue
        if which == "II":
            lii = m
        elif which == "I":
            li = m
    if not li or not lii or li.start() > lii.start():
        return None
    left_title = li.group("title").strip(" :-()")
    right_title = lii.group("title").strip(" :-()")
    left_body = t[li.end() : lii.start()]
    right_body = t[lii.end() :]
    if re.match(r"^\s*\(?[A-D]", left_title):
        left_body = left_title + "\n" + left_body
        left_title = ""
    if re.match(r"^\s*\(?(?:IV|III|II|I)\b", right_title):
        right_body = right_title + "\n" + right_body
        right_title = ""
    return left_title, left_body, right_title, right_body


def parse_items(block: str):
    block = block.strip()
    block = re.sub(r"(?<!^)(?<!\n)\((A|B|C|D|IV|III|II|I)\)", r"\n(\1)", block)
    block = re.sub(r"(?<!^)(?<!\n)(?<![A-Za-z0-9])(A|B|C|D|IV|III|II|I)\.", r"\n\1.", block)
    matches = list(LABEL_RE.finditer(block))
    items = []
    for i, m in enumerate(matches):
        lab = m.group(1) or m.group(2)
        start = m.end()
        end = matches[i + 1].start() if i + 1 < len(matches) else len(block)
        text = block[start:end].strip()
        text = re.sub(r"\s+", " ", text)
        text = re.sub(r"\s*List\s*[-–]?\s*II.*$", "", text, flags=re.I).strip()
        text = text.strip("\\ ")
        items.append((lab, fix_ocr_spaces(text)))
    return items


def auto_match_from_latex(latex: str) -> str | None:
    blocks = extract_list_blocks(latex)
    if not blocks:
        return None
    lt, lb, rt, rb = blocks
    left = [(a, b) for a, b in parse_items(lb) if a in "ABCD"]
    order = {"I": 1, "II": 2, "III": 3, "IV": 4}
    right = sorted([(a, b) for a, b in parse_items(rb) if a in order], key=lambda x: order[x[0]])
    if len(left) < 4 or len(right) < 4:
        return None
    rows = []
    for (a, left_txt), (b, right_txt) in zip(left[:4], right[:4]):
        rows.append(((f"{a}.", left_txt), (f"{b}.", right_txt)))
    return match_array(lt, rt, rows)


def prefer_v5(path: str | None) -> str | None:
    if not path:
        return None
    p = Path(path)
    # already v5
    if p.stem.endswith("_v5"):
        return path if (PUBLIC / path).exists() else path
    # try sibling v5 png
    for cand in [
        p.with_name(p.stem + "_v5.png"),
        p.with_suffix("").with_name(p.stem + "_v5.png") if p.suffix.lower() in {".jpg", ".jpeg", ".webp"} else None,
        Path(str(p.with_suffix("")) + "_v5.png"),
    ]:
        if cand is None:
            continue
        rel = str(cand).replace("\\", "/")
        if (PUBLIC / rel).exists():
            return rel
    # common option rename qXX_option_A.png -> qXX_opt_a_v5.png
    m = re.search(r"(q\d+)_(?:option|opt)_([A-Da-d])(?:_figure)?", p.name)
    if m:
        paper_dir = p.parent
        for name in [
            f"{m.group(1)}_opt_{m.group(2).lower()}_v5.png",
            f"{m.group(1)}_option_{m.group(2).upper()}_v5.png",
            f"{m.group(1)}_option_{m.group(2).lower()}_v5.png",
        ]:
            rel = str((paper_dir / name)).replace("\\", "/")
            if (PUBLIC / rel).exists():
                return rel
    return path


def remount_images(q: dict) -> bool:
    changed = False
    stem = q.get("stem") or {}
    if isinstance(stem, dict):
        imgs = stem.get("images") or []
        new_imgs = []
        for im in imgs:
            if not isinstance(im, dict):
                new_imgs.append(im)
                continue
            path = im.get("path")
            new_path = prefer_v5(path)
            nim = dict(im)
            if new_path and new_path != path:
                nim["path"] = new_path
                changed = True
            new_imgs.append(nim)
        stem["images"] = new_imgs
        q["stem"] = stem
    opts = q.get("options") or []
    for o in opts:
        if not isinstance(o, dict):
            continue
        im = o.get("image")
        if isinstance(im, dict) and im.get("path"):
            new_path = prefer_v5(im["path"])
            if new_path and new_path != im["path"]:
                o["image"] = {**im, "path": new_path}
                changed = True
        latex = o.get("latex") or ""
        cleaned = clean_option_latex(latex)
        if cleaned != latex:
            o["latex"] = cleaned
            changed = True
    return changed


def upsert_ids(path: Path, ids: list[str]) -> None:
    existing = json.loads(path.read_text()) if path.exists() else []
    seen = set(existing)
    for i in ids:
        if i not in seen:
            existing.append(i)
            seen.add(i)
    path.write_text(json.dumps(existing, indent=2) + "\n")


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
    tmp_dir = ROOT / "seed" / ".crit-tmp-2025"
    if tmp_dir.exists():
        shutil.rmtree(tmp_dir)
    tmp_dir.mkdir(parents=True)

    if CRITICAL_TAR.exists():
        with tarfile.open(CRITICAL_TAR, "r:gz") as tar:
            tar.extractall(tmp_dir)

    # also pack every 2025 full_papers asset present under public
    for p in sorted((PUBLIC / "assets" / "full_papers" / "2025").rglob("*")):
        if p.is_file():
            rel = str(p.relative_to(PUBLIC))
            dest = tmp_dir / rel
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(p, dest)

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
    touched: set[str] = set()

    # 1) Apply explicit FIXES
    for qid, fix in FIXES.items():
        pid, qpart = qid.split(":")
        n = int(qpart[1:])
        paper = papers.get(pid)
        if not paper:
            print("WARN missing paper", pid)
            continue
        target = next((q for q in paper["questions"] if q.get("q_no") == n or q.get("id") == qid), None)
        if not target:
            print("WARN missing question", qid)
            continue
        q = deepcopy(target)
        q["id"] = qid
        old_stem = q.get("stem") if isinstance(q.get("stem"), dict) else {"latex": "", "images": []}
        images = fix["images"] if fix["images"] is not None else old_stem.get("images") or []
        q["stem"] = {"latex": fix["stem"], "images": images}
        if fix["options"] is not None:
            q["options"] = fix["options"]
        remount_images(q)
        for i, old in enumerate(paper["questions"]):
            if old.get("q_no") == n or old.get("id") == qid:
                paper["questions"][i] = q
                break
        payload.append(q)
        touched.add(qid)
        items.append({"id": qid, "note": fix["note"], "kind": "manual"})

    # 2) Auto-convert remaining 2025 match lists lacking array
    for paper in bank["papers"]:
        if paper.get("year") != 2025:
            continue
        for idx, target in enumerate(paper["questions"]):
            qid = target["id"]
            if qid in touched:
                continue
            stem = target.get("stem") if isinstance(target.get("stem"), dict) else {}
            latex = stem.get("latex") or ""
            low = latex.lower()
            is_match = bool(re.search(r"match\s+(list|the\s+following)|list[\s\-–]*i\b", low))
            if not is_match:
                continue
            q = deepcopy(target)
            changed = False
            if r"\begin{array}" not in latex:
                converted = auto_match_from_latex(latex)
                if converted:
                    q["stem"] = {"latex": converted, "images": stem.get("images") or []}
                    changed = True
                    items.append({"id": qid, "note": "auto match array", "kind": "auto_match"})
                else:
                    # still OCR-clean stem
                    cleaned = fix_ocr_spaces(latex)
                    if cleaned != latex:
                        q["stem"] = {"latex": cleaned, "images": stem.get("images") or []}
                        changed = True
                        items.append({"id": qid, "note": "ocr clean only", "kind": "ocr"})
            else:
                cleaned = fix_ocr_spaces(latex)
                if cleaned != latex:
                    q["stem"] = {"latex": cleaned, "images": stem.get("images") or []}
                    changed = True
                    items.append({"id": qid, "note": "array ocr clean", "kind": "ocr"})
            if remount_images(q):
                changed = True
            if changed:
                paper["questions"][idx] = q
                payload.append(q)
                touched.add(qid)

    # 3) Remount v5 images + OCR-clean options for all other 2025 image questions
    for paper in bank["papers"]:
        if paper.get("year") != 2025:
            continue
        for idx, target in enumerate(paper["questions"]):
            qid = target["id"]
            if qid in touched:
                continue
            q = deepcopy(target)
            stem = q.get("stem") if isinstance(q.get("stem"), dict) else {}
            latex = stem.get("latex") or ""
            cleaned = fix_ocr_spaces(latex)
            changed = False
            if cleaned != latex:
                q["stem"] = {**stem, "latex": cleaned}
                changed = True
            if remount_images(q):
                changed = True
            # only keep if meaningful change
            if changed:
                paper["questions"][idx] = q
                payload.append(q)
                touched.add(qid)
                items.append({"id": qid, "note": "image remount / ocr", "kind": "remount"})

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
        json.dumps(
            {
                "fixed_count": len(payload),
                "ids": ids,
                "assets": rels,
                "items": items,
                "manual": sorted(FIXES),
            },
            indent=2,
        )
        + "\n"
    )
    print(json.dumps({"fixed": len(payload), "manual": len(FIXES), "assets": len(rels)}, indent=2))


if __name__ == "__main__":
    main()
