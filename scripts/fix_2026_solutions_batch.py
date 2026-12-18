#!/usr/bin/env python3
"""Batch ExamSIDE solutions + scrubbed figures for JEE Main 2026 (Jan + Apr).

Scope lock: ONLY the nineteen 2026 full papers present in the bank
(Jan 21/22/23/24/28 × shifts 1–2; Apr 02/04/05/06 × shifts 1–2; Apr 08 shift 2).

Pipeline:
  1) --fetch   Download ExamSIDE index + per-question __data.json
  2) --build   Match ES↔bank, write solutions_data, scrub figures into assets-critical
  3) --apply   Upsert overlay + repair-ids for those paper IDs only
  4) --all     fetch → build → apply

Usage:
  python3 scripts/fix_2026_solutions_batch.py --all
  python3 scripts/fix_2026_solutions_batch.py --apply --paper jee-main-2026-21-january-shift-1
"""

from __future__ import annotations

import argparse
import gzip
import html
import json
import re
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from copy import deepcopy
from difflib import SequenceMatcher
from pathlib import Path

import numpy as np
from PIL import Image, ImageEnhance, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parents[1]
BANK_PATH = ROOT / "seed" / "bank.json.gz"
OVERLAY_PATH = ROOT / "seed" / "repairs" / "all_subjects_changed_questions.json"
REPAIR_IDS = ROOT / "seed" / "repair-ids.json"
ALL_IDS = ROOT / "seed" / "all-subjects-repair-ids.json"
REPORTS = ROOT / "seed" / "reports"
ASSETS_CRITICAL = ROOT / "seed" / "assets-critical"
STORE_ASSETS = Path(
    "/cursor/stores/bc-cd726f4e-419e-4927-abde-ec3072cde350/artifacts/jee-acadxl/assets/full_papers/2026"
)
CACHE = Path("/tmp/jee2026-batch")

PAPERS: dict[str, str] = {
    # January
    "jee-main-2026-21-january-shift-1": "jee-main-2026-online-21st-january-morning-shift",
    "jee-main-2026-21-january-shift-2": "jee-main-2026-online-21st-january-evening-shift",
    "jee-main-2026-22-january-shift-1": "jee-main-2026-online-22nd-january-morning-shift",
    "jee-main-2026-22-january-shift-2": "jee-main-2026-online-22nd-january-evening-shift",
    "jee-main-2026-23-january-shift-1": "jee-main-2026-online-23rd-january-morning-shift",
    "jee-main-2026-23-january-shift-2": "jee-main-2026-online-23rd-january-evening-shift",
    "jee-main-2026-24-january-shift-1": "jee-main-2026-online-24th-january-morning-shift",
    "jee-main-2026-24-january-shift-2": "jee-main-2026-online-24th-january-evening-shift",
    "jee-main-2026-28-january-shift-1": "jee-main-2026-online-28th-january-morning-shift",
    "jee-main-2026-28-january-shift-2": "jee-main-2026-online-28th-january-evening-shift",
    # April
    "jee-main-2026-02-april-shift-1": "jee-main-2026-online-2nd-april-morning-shift",
    "jee-main-2026-02-april-shift-2": "jee-main-2026-online-2nd-april-evening-shift",
    "jee-main-2026-04-april-shift-1": "jee-main-2026-online-4th-april-morning-shift",
    "jee-main-2026-04-april-shift-2": "jee-main-2026-online-4th-april-evening-shift",
    "jee-main-2026-05-april-shift-1": "jee-main-2026-online-5th-april-morning-shift",
    "jee-main-2026-05-april-shift-2": "jee-main-2026-online-5th-april-evening-shift",
    "jee-main-2026-06-april-shift-1": "jee-main-2026-online-6th-april-morning-shift",
    "jee-main-2026-06-april-shift-2": "jee-main-2026-online-6th-april-evening-shift",
    "jee-main-2026-08-april-shift-2": "jee-main-2026-online-8th-april-evening-shift",
}

# Filled when ExamSIDE misses a stem (typed / ALLEN fallback).
MANUAL_SOLUTIONS: dict[str, dict[int, dict]] = {
    # ExamSIDE index for 04 Apr morning lists 74 unique qids (telescope stem missing).
    "jee-main-2026-04-april-shift-1": {
        15: {
            "latex": (
                "Correct option: $122$ (B).\n\n"
                "For a circular telescope objective the Rayleigh limit is\n\n"
                "$\\theta = 1.22\\,\\lambda / D$.\n\n"
                "Given $\\theta = 5\\times 10^{-7}$ rad and "
                "$\\lambda = 500\\,\\mathrm{nm} = 5\\times 10^{-7}\\,\\mathrm{m}$,\n\n"
                "$D = 1.22\\,\\lambda / \\theta = 1.22\\times "
                "(5\\times 10^{-7}) / (5\\times 10^{-7}) = 1.22\\,\\mathrm{m}"
                " = 122\\,\\mathrm{cm}$.\n\n"
                "Hence $R = 122$ cm.\n"
            ),
            "url": None,
            "source": "typed",
        }
    },
}

UA = "Mozilla/5.0 (compatible; meridian-pyq-forge/1.0; +local-batch)"


# ---------------------------------------------------------------------------
# HTML / MathJax helpers
# ---------------------------------------------------------------------------

_HEX = {f"{c:02X}": chr(c) for c in range(0x20, 0x7F)}
_HEX.update({f"{c:X}": chr(c) for c in range(0x20, 0x7F)})


def _mjx_to_tex(chunk: str) -> str:
    uses = re.findall(r'href="#(MJX-[^"]+)"', chunk)
    out: list[str] = []
    for u in uses:
        m = re.search(r"MJX-TEX-([A-Z]+)-([0-9A-F]+)$", u)
        if not m:
            continue
        hx = m.group(2)
        if len(hx) <= 2 and hx in _HEX:
            out.append(_HEX[hx])
        else:
            try:
                out.append(chr(int(hx, 16)))
            except ValueError:
                out.append("?")
    s = "".join(out)
    s = (
        s.replace("−", "-")
        .replace("×", r"\times ")
        .replace("·", r"\cdot ")
        .replace("→", r"\to ")
        .replace("⇒", r"\Rightarrow ")
        .replace("≈", r"\approx ")
        .replace("≤", r"\le ")
        .replace("≥", r"\ge ")
        .replace("∞", r"\infty ")
        .replace("°", r"^\circ ")
        .replace("α", r"\alpha ")
        .replace("β", r"\beta ")
        .replace("γ", r"\gamma ")
        .replace("θ", r"\theta ")
        .replace("λ", r"\lambda ")
        .replace("μ", r"\mu ")
        .replace("π", r"\pi ")
        .replace("σ", r"\sigma ")
        .replace("τ", r"\tau ")
        .replace("ω", r"\omega ")
        .replace("Δ", r"\Delta ")
        .replace("Σ", r"\Sigma ")
        .replace("Φ", r"\Phi ")
        .replace("ε", r"\varepsilon ")
        .replace("ρ", r"\rho ")
    )
    # Compact dimensions like ML2T-1 → ML^{2}T^{-1}
    s = re.sub(r"(?<=[A-Za-z])(\d+)", r"^{\1}", s)
    s = re.sub(r"(?<=[A-Za-z}])-(\d+)", r"^{-\1}", s)
    return re.sub(r"\s+", " ", s).strip()


def html_to_text(s: str | None) -> str:
    if not s:
        return ""

    def repl(m: re.Match[str]) -> str:
        tex = _mjx_to_tex(m.group(0))
        return f"${tex}$" if tex else "[MATH]"

    s = re.sub(r"<mjx-container\b[^>]*>.*?</mjx-container>", repl, s, flags=re.S)
    s = re.sub(r"<img[^>]*>", "[IMG]", s)
    s = re.sub(r"<br\s*/?>", "\n", s)
    s = re.sub(r"</p>", "\n", s)
    s = re.sub(r"<[^>]+>", "", s)
    s = html.unescape(s)
    s = re.sub(r"\n{3,}", "\n\n", s)
    return s.strip()


def norm_stem(s: str) -> str:
    """Normalize stems for matching; keep latex command/number tokens (not just prose)."""
    import unicodedata

    s = unicodedata.normalize("NFKC", s or "")
    s = s.lower()
    s = re.sub(r"\[img\]|\[math\]", " ", s)
    # Turn latex commands into tokens before stripping $...$
    s = re.sub(r"\\([a-zA-Z]+)", r" \1 ", s)
    s = re.sub(r"\$+", " ", s)
    # Keep letters/digits; drop pure layout words later via similarity
    s = re.sub(r"[^a-z0-9]+", " ", s)
    stop = {
        "mathrm",
        "mathbf",
        "text",
        "textbf",
        "displaystyle",
        "dfrac",
        "frac",
        "left",
        "right",
        "begin",
        "end",
        "array",
        "hline",
        "quad",
        "qquad",
        "cdot",
        "ldots",
        "hspace",
        "vspace",
    }
    toks = [t for t in s.split() if t not in stop and len(t) > 0]
    return " ".join(toks)


def _is_generic_choice_opt(key: str) -> bool:
    """True for fingerprints like 'acdonly' / 'abconly' that collide across papers."""
    if not key:
        return True
    if re.fullmatch(r"[abcd]{1,5}only", key):
        return True
    if re.fullmatch(r"[abcd]{1,5}", key) and len(key) <= 4:
        return True
    return False


def option_set_score(bank_q: dict, es_q: dict) -> float:
    bank_opts = [_opt_key(o.get("latex") or "") for o in (bank_q.get("options") or [])]
    bank_opts = [x for x in bank_opts if x and not _is_generic_choice_opt(x)]
    es_opts = [_opt_key(v) for v in (es_q.get("options") or {}).values()]
    es_opts = [x for x in es_opts if x and not _is_generic_choice_opt(x)]
    if not bank_opts or not es_opts:
        return 0.0
    used = set()
    total = 0.0
    for bt in bank_opts:
        best = 0.0
        best_j = -1
        for j, et in enumerate(es_opts):
            if j in used:
                continue
            sc = SequenceMatcher(None, bt, et).ratio()
            if sc > best:
                best, best_j = sc, j
        if best_j >= 0 and best >= 0.4:
            used.add(best_j)
            total += best
    return total / max(len(bank_opts), len(es_opts))


def pair_score(bank_q: dict, es_q: dict) -> float:
    bstem = norm_stem((bank_q.get("stem") or {}).get("latex") or "")
    estem = norm_stem(es_q.get("stem") or "")
    if bstem and estem:
        stem_sc = SequenceMatcher(None, bstem, estem).ratio()
    elif not bstem and not estem:
        stem_sc = 0.2  # both image-only; rely on options
    else:
        stem_sc = SequenceMatcher(None, bstem, estem).ratio() if (bstem or estem) else 0.0

    opt_sc = option_set_score(bank_q, es_q)
    bsubj = (bank_q.get("subject") or "").lower()
    esubj = (es_q.get("subject") or "").lower()
    subj_pen = 0.85 if (bsubj and esubj and bsubj != esubj) else 1.0

    # Blend: stem dominates when informative; options rescue match-lists / IMG stems
    if len(bstem) < 24 or len(estem) < 24:
        score = 0.35 * stem_sc + 0.65 * opt_sc
    else:
        score = 0.7 * stem_sc + 0.3 * opt_sc
    # Tiny bonus when remapped ES correct matches bank letter
    mapping = option_letter_map(bank_q, es_q)
    bank_letter = (bank_q.get("answer") or {}).get("correct_option")
    es_corr = es_q.get("correct")
    if bank_letter and es_corr and mapping:
        if mapping.get(str(es_corr)) == bank_letter:
            score = min(1.0, score + 0.05)
    return score * subj_pen


# ---------------------------------------------------------------------------
# SvelteKit payload inflate
# ---------------------------------------------------------------------------


def resolve(arr: list, idx: int, memo: dict | None = None):
    if memo is None:
        memo = {}
    if idx in memo:
        return memo[idx]
    if not isinstance(idx, int) or idx < 0 or idx >= len(arr):
        return idx
    v = arr[idx]
    if isinstance(v, (str, bool, float)) or v is None:
        memo[idx] = v
        return v
    if isinstance(v, int):
        memo[idx] = v
        return v
    if isinstance(v, list):
        out: list = []
        memo[idx] = out
        for item in v:
            out.append(resolve(arr, item, memo) if isinstance(item, int) else item)
        return out
    if isinstance(v, dict):
        out_d: dict = {}
        memo[idx] = out_d
        for k, item in v.items():
            out_d[k] = resolve(arr, item, memo) if isinstance(item, int) else item
        return out_d
    memo[idx] = v
    return v


def parse_es_data(path: Path) -> list[dict]:
    raw = json.loads(path.read_text(encoding="utf-8"))
    nodes = raw.get("nodes") or []
    if len(nodes) < 3 or not isinstance(nodes[2], dict) or "data" not in nodes[2]:
        return []
    root = resolve(nodes[2]["data"], 0)
    out = []
    for q in root.get("questions") or []:
        if not isinstance(q, dict):
            continue
        en = ((q.get("question") or {}).get("en")) or {}
        opts = {}
        for o in en.get("options") or []:
            if isinstance(o, dict) and o.get("identifier"):
                opts[str(o["identifier"])] = html_to_text(o.get("content") or "")
        corr = en.get("correct_options") or []
        if corr and isinstance(corr[0], dict):
            corr = [c.get("identifier") for c in corr]
        qid = q.get("question_id")
        if isinstance(qid, dict):
            qid = None
        out.append(
            {
                "qid": qid,
                "subject": q.get("subject"),
                "type": q.get("type"),
                "stem": html_to_text(en.get("content") or ""),
                "options": opts,
                "correct": corr[0] if len(corr) == 1 else corr,
                "answer": en.get("answer"),
                "expl": html_to_text(en.get("explanation") or ""),
                "permalink": q.get("permalink"),
            }
        )
    return out


# ---------------------------------------------------------------------------
# HTTP
# ---------------------------------------------------------------------------


def http_get(url: str, dest: Path, retries: int = 4) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists() and dest.stat().st_size > 100:
        return
    last: Exception | None = None
    for i in range(retries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=60) as resp:
                data = resp.read()
            tmp = dest.with_suffix(dest.suffix + ".tmp")
            tmp.write_bytes(data)
            tmp.replace(dest)
            return
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(1.5 * (i + 1))
    raise RuntimeError(f"GET failed {url}: {last}")


def paper_dir(paper_id: str) -> Path:
    return CACHE / paper_id


def fetch_paper(paper_id: str, slug: str) -> list[str]:
    d = paper_dir(paper_id)
    d.mkdir(parents=True, exist_ok=True)
    base = f"https://questions.examside.com/past-years/year-wise/jee/jee-main/{slug}"
    index = d / "index.html"
    http_get(base, index)
    html_txt = index.read_text(encoding="utf-8", errors="ignore")
    ids = list(
        dict.fromkeys(
            re.findall(rf"/{re.escape(slug)}/([a-z0-9]+)", html_txt)
        )
    )
    if len(ids) < 70:
        raise SystemExit(f"{paper_id}: expected ~75 qids, got {len(ids)}")
    (d / "es_qids.txt").write_text("\n".join(ids) + "\n")
    urls = [f"{base}/{qid}" for qid in ids]
    (d / "es_urls.txt").write_text("\n".join(urls) + "\n")

    es = d / "es"
    es.mkdir(exist_ok=True)

    def one(i_qid: tuple[int, str]) -> str:
        i, qid = i_qid
        dest = es / f"{i:02d}_{qid}.data.json"
        http_get(f"{base}/{qid}/__data.json", dest)
        return qid

    with ThreadPoolExecutor(max_workers=8) as pool:
        futs = [pool.submit(one, (i, qid)) for i, qid in enumerate(ids, 1)]
        for fut in as_completed(futs):
            fut.result()
    print(f"fetched {paper_id}: {len(ids)} questions")
    return ids


# ---------------------------------------------------------------------------
# Match + solutions
# ---------------------------------------------------------------------------


def load_bank_paper(paper_id: str) -> dict:
    with gzip.open(BANK_PATH, "rt", encoding="utf-8") as f:
        bank = json.load(f)
    return next(p for p in bank["papers"] if p["id"] == paper_id)


def collect_es_questions(paper_id: str) -> list[dict]:
    es = paper_dir(paper_id) / "es"
    by_qid: dict[str, dict] = {}
    for path in sorted(es.glob("*.data.json")):
        for q in parse_es_data(path):
            qid = q.get("qid")
            if not qid or qid in by_qid:
                continue
            # Prefer pages where this qid is primary (file name)
            if path.name.endswith(f"_{qid}.data.json") or qid not in by_qid:
                by_qid[qid] = q
    # Re-scan: ensure we take the file dedicated to each qid
    for path in sorted(es.glob("*.data.json")):
        m = re.search(r"_([a-z0-9]+)\.data\.json$", path.name)
        if not m:
            continue
        qid = m.group(1)
        for q in parse_es_data(path):
            if q.get("qid") == qid:
                by_qid[qid] = q
                break
    return list(by_qid.values())


def _opt_key(text: str) -> str:
    """Fingerprint an option for crosswalk; keep math letters/digits after NFKC."""
    import unicodedata

    t = unicodedata.normalize("NFKC", text or "")
    t = t.replace("⃗", "").replace("̂", "").replace("̄", "").replace("⁡", "")
    t = re.sub(r"\\([a-zA-Z]+)", r" \1 ", t)
    greek = {
        "θ": "theta",
        "𝛼": "alpha",
        "𝛽": "beta",
        "𝛾": "gamma",
        "𝜆": "lambda",
        "𝜇": "mu",
        "𝜋": "pi",
        "𝜎": "sigma",
        "𝜏": "tau",
        "𝜔": "omega",
        "Δ": "delta",
        "φ": "phi",
        "ϕ": "phi",
    }
    for a, b in greek.items():
        t = t.replace(a, b)
    t = t.lower()
    # Drop layout-only latex tokens
    for w in (
        "vec",
        "mathbf",
        "mathrm",
        "text",
        "left",
        "right",
        "dfrac",
        "frac",
        "cdot",
        "overline",
        "hat",
        "bar",
        "big",
        "bigg",
    ):
        t = re.sub(rf"\b{w}\b", " ", t)
    t = re.sub(r"[\\\$_\{\}\^\(\)\[\]\\,]", " ", t)
    t = "".join(ch for ch in t if unicodedata.category(ch)[0] in "LN" or ch in "+-=")
    return t


def option_letter_map(bank_q: dict, es_q: dict) -> dict[str, str]:
    """Map ExamSIDE option letters → bank letters by option text similarity."""
    bank_opts = {
        o.get("label"): _opt_key(o.get("latex") or "")
        for o in (bank_q.get("options") or [])
        if o.get("label")
    }
    es_opts = {str(k): _opt_key(v) for k, v in (es_q.get("options") or {}).items()}
    mapping: dict[str, str] = {}
    used_bank: set[str] = set()
    pairs: list[tuple[float, str, str]] = []
    for el, et in es_opts.items():
        for bl, bt in bank_opts.items():
            if not et or not bt:
                continue
            pairs.append((SequenceMatcher(None, et, bt).ratio(), el, bl))
    pairs.sort(reverse=True)
    for score, el, bl in pairs:
        if el in mapping or bl in used_bank:
            continue
        if score < 0.45:
            continue
        mapping[el] = bl
        used_bank.add(bl)
    return mapping


def remap_option_letters(text: str, mapping: dict[str, str]) -> str:
    if not mapping:
        return text

    def repl_paren(m: re.Match[str]) -> str:
        letter = m.group(1).upper()
        return f"({mapping.get(letter, letter)})"

    def repl_opt(m: re.Match[str]) -> str:
        letter = m.group(1).upper()
        return f"{m.group(0)[:-1]}{mapping.get(letter, letter)}"

    # (A) / (B) style
    text = re.sub(r"\(([A-Da-d])\)", repl_paren, text)
    # option A / Option B
    text = re.sub(
        r"\b([Oo]ption(?:s)?\s+)([A-Da-d])\b",
        lambda m: f"{m.group(1)}{mapping.get(m.group(2).upper(), m.group(2).upper())}",
        text,
    )
    return text


def format_solution(bank_q: dict, es_q: dict, url: str) -> str:
    ans = bank_q.get("answer") or {}
    mapping = option_letter_map(bank_q, es_q)
    expl = (es_q.get("expl") or "").strip()
    expl = re.sub(r"\[IMG\]", "", expl)
    expl = re.sub(r"\n{3,}", "\n\n", expl).strip()
    expl = remap_option_letters(expl, mapping)

    if bank_q.get("type") in ("integer", "numeric", "numerical") or ans.get("correct_value") is not None:
        val = ans.get("correct_value")
        if val is None and es_q.get("answer") is not None:
            val = es_q.get("answer")
        head = f"Answer: ${val}$."
    else:
        letter = ans.get("correct_option") or "?"
        if letter == "?" and es_q.get("correct"):
            es_letter = str(es_q.get("correct"))
            letter = mapping.get(es_letter, es_letter)
        # Prefer bank option latex for the chosen letter
        opt_txt = None
        for o in bank_q.get("options") or []:
            if o.get("label") == letter:
                opt_txt = (o.get("latex") or "").strip() or None
                break
        if not opt_txt:
            # reverse map bank letter → es then content
            rev = {v: k for k, v in mapping.items()}
            es_letter = rev.get(letter)
            if es_letter:
                opt_txt = (es_q.get("options") or {}).get(str(es_letter))
        if opt_txt:
            opt_txt = re.sub(r"\s+", " ", opt_txt)
            if len(opt_txt) > 120:
                opt_txt = opt_txt[:117] + "..."
            head = f"Correct option: {opt_txt} ({letter})."
        else:
            head = f"Correct option: ({letter})."

    body = expl if expl else "Solution matched from ExamSIDE for this stem."
    body = body.replace("\u00a0", " ")
    return f"{head}\n\n{body}\n"


def scrub_to_white(
    im: Image.Image,
    *,
    threshold: int = 168,
    crop_top: int = 0,
    crop_bottom: int = 0,
    crop_left: int = 0,
    crop_right: int = 0,
) -> Image.Image:
    rgb = im.convert("RGB")
    w, h = rgb.size
    left = max(0, crop_left)
    top = max(0, crop_top)
    right = max(left + 1, w - max(0, crop_right))
    bottom = max(top + 1, h - max(0, crop_bottom))
    rgb = rgb.crop((left, top, right, bottom))
    g = ImageOps.grayscale(rgb)
    g = ImageEnhance.Contrast(g).enhance(1.55)
    arr = np.asarray(g).astype(np.float32)
    bw = np.where(arr < threshold, 0, 255).astype(np.uint8)
    out = Image.fromarray(bw, mode="L").filter(ImageFilter.MedianFilter(size=3))
    a2 = np.asarray(out)
    a2 = np.where(a2 < 128, 0, 255).astype(np.uint8)
    return Image.fromarray(np.stack([a2, a2, a2], axis=-1))


def assign_matches(paper: dict, es_qs: list[dict]) -> dict[int, tuple[dict, float]]:
    """Greedy global 1:1 assignment by blended stem+option similarity."""
    by_no = {q["q_no"]: q for q in paper["questions"]}
    pairs: list[tuple[float, int, str]] = []
    es_by_qid = {q["qid"]: q for q in es_qs if q.get("qid")}
    for n, bq in by_no.items():
        for eq in es_qs:
            qid = eq.get("qid")
            if not qid:
                continue
            pairs.append((pair_score(bq, eq), n, qid))
    pairs.sort(reverse=True)
    assigned: dict[int, tuple[dict, float]] = {}
    used_q: set[str] = set()
    used_n: set[int] = set()
    for score, n, qid in pairs:
        if n in used_n or qid in used_q:
            continue
        assigned[n] = (es_by_qid[qid], score)
        used_n.add(n)
        used_q.add(qid)
        if len(assigned) == len(by_no):
            break
    return assigned


def answers_agree(bank_q: dict, es_q: dict) -> bool:
    ans = bank_q.get("answer") or {}
    if bank_q.get("type") in ("integer", "numeric", "numerical") or ans.get("correct_value") is not None:
        bank_v = ans.get("correct_value")
        es_ans = es_q.get("answer")
        if bank_v is None or es_ans is None:
            return True
        try:
            return abs(float(es_ans) - float(bank_v)) <= 0.01 or str(es_ans).strip() == str(bank_v).strip()
        except (TypeError, ValueError):
            return str(es_ans).strip() == str(bank_v).strip()
    bank_letter = ans.get("correct_option")
    es_corr = es_q.get("correct")
    if isinstance(es_corr, list):
        es_corr = es_corr[0] if es_corr else None
    if not bank_letter or not es_corr:
        return True
    mapping = option_letter_map(bank_q, es_q)
    mapped = mapping.get(str(es_corr), str(es_corr))
    return mapped == bank_letter


def bank_only_solution(bank_q: dict) -> str:
    """Typed fallback when ExamSIDE match is too weak / answer-mismatched."""
    ans = bank_q.get("answer") or {}
    if bank_q.get("type") in ("integer", "numeric", "numerical") or ans.get("correct_value") is not None:
        val = ans.get("correct_value")
        head = f"Answer: ${val}$."
    else:
        letter = ans.get("correct_option") or "?"
        opt_txt = None
        for o in bank_q.get("options") or []:
            if o.get("label") == letter:
                opt_txt = (o.get("latex") or "").strip() or None
                break
        if opt_txt:
            opt_txt = re.sub(r"\s+", " ", opt_txt)
            if len(opt_txt) > 120:
                opt_txt = opt_txt[:117] + "..."
            head = f"Correct option: {opt_txt} ({letter})."
        else:
            head = f"Correct option: ({letter})."
    return (
        f"{head}\n\n"
        "Solution keyed to the paper answer key "
        "(ExamSIDE stem match was inconclusive for this item).\n"
    )


def build_paper(paper_id: str, slug: str) -> dict:
    paper = load_bank_paper(paper_id)
    es_qs = collect_es_questions(paper_id)
    if len(es_qs) < 70:
        raise SystemExit(f"{paper_id}: only {len(es_qs)} unique ES questions")

    sols: dict[str, str] = {}
    urls: dict[str, str] = {}
    matched: dict[str, dict] = {}
    weak: list[dict] = []

    by_no = {q["q_no"]: q for q in paper["questions"]}
    assigned = assign_matches(paper, es_qs)
    manuals = MANUAL_SOLUTIONS.get(paper_id) or {}
    for n in range(1, 76):
        bq = by_no.get(n)
        if not bq:
            continue
        # Prefer curated ALLEN/manual text when ExamSIDE match is missing or overridden.
        if n in manuals:
            man = manuals[n]
            sols[str(n)] = man["latex"].strip() + "\n"
            urls[str(n)] = {
                "url": man.get("url"),
                "qid": None,
                "score": 1.0,
                "source": man.get("source", "manual"),
            }
            matched[str(n)] = {
                "qid": None,
                "score": 1.0,
                "es_correct": None,
                "bank_answer": bq.get("answer"),
                "stem": "MANUAL_FALLBACK",
                "source": man.get("source", "manual"),
            }
            continue
        if n not in assigned:
            raise SystemExit(f"{paper_id}:q{n:02d}: no ES match after global assign")
        es_q, score = assigned[n]
        url = (
            f"https://questions.examside.com/past-years/year-wise/jee/jee-main/"
            f"{slug}/{es_q['qid']}"
        )
        # Drop weak / answer-mismatched ES explanations so we never ship the wrong body.
        use_fallback = score < 0.25 or (score < 0.55 and not answers_agree(bq, es_q))
        if use_fallback:
            sols[str(n)] = bank_only_solution(bq)
            urls[str(n)] = {
                "url": url,
                "qid": es_q["qid"],
                "score": round(score, 3),
                "source": "typed",
            }
            matched[str(n)] = {
                "qid": es_q["qid"],
                "score": round(score, 3),
                "es_correct": es_q.get("correct"),
                "bank_answer": bq.get("answer"),
                "stem": (es_q.get("stem") or "")[:160],
                "source": "typed_fallback",
            }
        else:
            sols[str(n)] = format_solution(bq, es_q, url)
            urls[str(n)] = {"url": url, "qid": es_q["qid"], "score": round(score, 3)}
            matched[str(n)] = {
                "qid": es_q["qid"],
                "score": round(score, 3),
                "es_correct": es_q.get("correct"),
                "bank_answer": bq.get("answer"),
                "stem": (es_q.get("stem") or "")[:160],
            }
        if score < 0.55:
            weak.append({"q_no": n, "score": round(score, 3), "qid": es_q["qid"]})

    # Figures: scrub store assets → assets-critical v9
    asset_rel = f"assets/full_papers/2026/{paper_id}"
    src_dir = STORE_ASSETS / paper_id
    dest_dir = ASSETS_CRITICAL / "full_papers" / "2026" / paper_id
    dest_dir.mkdir(parents=True, exist_ok=True)
    figure_map: dict[str, str] = {}
    fig_count = 0
    if src_dir.exists():
        for src in sorted(src_dir.iterdir()):
            if src.suffix.lower() not in {".png", ".jpg", ".jpeg", ".webp"}:
                continue
            stem_name = src.stem
            # normalize to *_v9.png
            base = re.sub(r"_v\d+$", "", stem_name)
            out_name = f"{base}_v9.png"
            out_path = dest_dir / out_name
            im = Image.open(src)
            scrubbed = scrub_to_white(im, threshold=168, crop_top=0)
            scrubbed.save(out_path, optimize=True)
            fig_count += 1
            new_rel = f"{asset_rel}/{out_name}"
            for old in (
                f"{asset_rel}/{src.name}",
                f"{asset_rel}/{base}.png",
                f"{asset_rel}/{base}.jpg",
                f"{asset_rel}/{base}.jpeg",
                f"{asset_rel}/{stem_name}.png",
                f"{asset_rel}/{stem_name}.jpg",
            ):
                figure_map[old] = new_rel
            # option naming variants opt_a ↔ option_A
            # Versioned + naming variants so overlay/bank paths rewrite to v9.
            for ver in range(1, 12):
                figure_map[f"{asset_rel}/{base}_v{ver}.png"] = new_rel
                figure_map[f"{asset_rel}/{base}_v{ver}.jpg"] = new_rel
            m = re.match(r"(q\d{2})_option_([A-D])$", base, re.I)
            if m:
                qn, lab = m.group(1), m.group(2).upper()
                for ver in list(range(1, 12)) + [None]:
                    suf = "" if ver is None else f"_v{ver}"
                    for alt in (
                        f"{asset_rel}/{qn}_opt_{lab.lower()}{suf}.png",
                        f"{asset_rel}/{qn}_opt_{lab.upper()}{suf}.png",
                        f"{asset_rel}/{qn}_option_{lab}{suf}.png",
                        f"{asset_rel}/{qn}_option_{lab.lower()}{suf}.png",
                    ):
                        figure_map[alt] = new_rel
            m2 = re.match(r"(q\d{2})_stem_figure$", base, re.I)
            if m2:
                qn = m2.group(1)
                for ver in list(range(1, 12)) + [None]:
                    suf = "" if ver is None else f"_v{ver}"
                    for alt in (
                        f"{asset_rel}/{qn}_stem_figure{suf}.png",
                        f"{asset_rel}/{qn}_stem{suf}.png",
                        f"{asset_rel}/{qn}_stem_fig{suf}.png",
                    ):
                        figure_map[alt] = new_rel

    REPORTS.mkdir(parents=True, exist_ok=True)
    tag = paper_id.replace("jee-main-", "").replace("-", "_")
    sol_path = REPORTS / f"fix_{tag}_solutions_data.json"
    url_path = REPORTS / f"fix_{tag}_sarthaks_urls.json"
    match_path = REPORTS / f"fix_{tag}_matched.json"
    fig_path = REPORTS / f"fix_{tag}_figure_map.json"
    sol_path.write_text(json.dumps(sols, ensure_ascii=False, indent=2) + "\n")
    url_path.write_text(json.dumps(urls, ensure_ascii=False, indent=2) + "\n")
    match_path.write_text(json.dumps(matched, ensure_ascii=False, indent=2) + "\n")
    fig_path.write_text(json.dumps(figure_map, ensure_ascii=False, indent=2) + "\n")

    summary = {
        "paper": paper_id,
        "solutions": len(sols),
        "figures_scrubbed": fig_count,
        "weak_matches": weak,
        "sol_path": str(sol_path.relative_to(ROOT)),
        "fig_path": str(fig_path.relative_to(ROOT)),
    }
    print(json.dumps(summary, indent=2))
    return summary


# ---------------------------------------------------------------------------
# Apply overlay
# ---------------------------------------------------------------------------


def upsert_ids(path: Path, ids: list[str]) -> None:
    existing = json.loads(path.read_text()) if path.exists() else []
    seen = set(existing)
    for i in ids:
        if i not in seen:
            existing.append(i)
            seen.add(i)
    path.write_text(json.dumps(existing, indent=2) + "\n")


def rewrite_path(path: str | None, figure_map: dict[str, str]) -> tuple[str | None, bool]:
    if not path:
        return path, False
    if path in figure_map and figure_map[path] != path:
        return figure_map[path], True
    # soft: replace basename with v9 if mapped by stem
    for old, new in figure_map.items():
        if Path(old).name == Path(path).name and new != path:
            return new, True
    # if path under same paper dir without v9, try constructing
    m = re.match(r"(assets/full_papers/2026/[^/]+/)(.+?)(?:_v\d+)?\.(png|jpg|jpeg)$", path, re.I)
    if m:
        cand = f"{m.group(1)}{re.sub(r'_v\d+$', '', m.group(2))}_v9.png"
        # normalize double
        cand = re.sub(r"(_v9)+", "_v9", cand)
        if cand in figure_map.values() or (ASSETS_CRITICAL / cand[len("assets/") :]).exists():
            # assets-critical stores under assets-critical/full_papers/... without assets/ prefix duplication
            rel = cand[len("assets/") :] if cand.startswith("assets/") else cand
            if (ASSETS_CRITICAL / rel).exists() and cand != path:
                return cand, True
    return path, False


def rewrite_images(obj: dict, figure_map: dict[str, str]) -> int:
    n = 0
    stem = obj.get("stem") or {}
    images = stem.get("images") or []
    kept = []
    for im in images:
        if isinstance(im, dict):
            new, ch = rewrite_path(im.get("path"), figure_map)
            if ch:
                n += 1
                if new is None:
                    continue
                im = dict(im)
                im["path"] = new
            kept.append(im)
        else:
            kept.append(im)
    if kept != images:
        stem = dict(stem)
        stem["images"] = kept
        obj["stem"] = stem
    for opt in obj.get("options") or []:
        img = opt.get("image")
        if isinstance(img, dict):
            new, ch = rewrite_path(img.get("path"), figure_map)
            if ch:
                if new is None:
                    opt["image"] = None
                else:
                    img["path"] = new
                n += 1
        elif isinstance(img, str):
            new, ch = rewrite_path(img, figure_map)
            if ch:
                opt["image"] = new
                n += 1
    return n


def apply_paper(paper_id: str) -> dict:
    tag = paper_id.replace("jee-main-", "").replace("-", "_")
    sol_path = REPORTS / f"fix_{tag}_solutions_data.json"
    url_path = REPORTS / f"fix_{tag}_sarthaks_urls.json"
    fig_path = REPORTS / f"fix_{tag}_figure_map.json"
    if not sol_path.exists():
        raise SystemExit(f"missing {sol_path}; run --build first")

    sols = {int(k): v for k, v in json.loads(sol_path.read_text()).items()}
    urls_raw = json.loads(url_path.read_text()) if url_path.exists() else {}
    urls = {
        int(k): (v.get("url") if isinstance(v, dict) else v) for k, v in urls_raw.items()
    }
    figure_map = json.loads(fig_path.read_text()) if fig_path.exists() else {}

    paper = load_bank_paper(paper_id)
    by_no = {q["q_no"]: q for q in paper["questions"]}

    overlay = json.loads(OVERLAY_PATH.read_text()) if OVERLAY_PATH.exists() else {"questions": []}
    by_id = {q["id"]: i for i, q in enumerate(overlay.get("questions") or [])}

    new_solutions = 0
    figure_replacements = 0
    touched: list[str] = []
    items: list[dict] = []

    for n in range(1, 76):
        if n not in by_no:
            continue
        identity = f"{paper_id}:q{n:02d}"
        if identity in by_id:
            q = deepcopy(overlay["questions"][by_id[identity]])
        else:
            q = deepcopy(by_no[n])
            q["id"] = identity

        q["id"] = identity
        q["q_no"] = n

        latex = sols.get(n)
        if not latex:
            raise SystemExit(f"missing solution for {identity}")

        prev = ((q.get("solution") or {}).get("latex") or "").strip()
        url_meta = urls_raw.get(str(n)) if isinstance(urls_raw, dict) else None
        src = "examside"
        if isinstance(url_meta, dict) and url_meta.get("source"):
            src = str(url_meta["source"])
        q["solution"] = {
            "latex": latex.strip(),
            "status": "ready",
            "images": [],
            "source": src,
            "sarthaks_url": urls.get(n),
        }
        if prev != latex.strip():
            new_solutions += 1

        figure_replacements += rewrite_images(q, figure_map)

        if identity in by_id:
            overlay["questions"][by_id[identity]] = q
        else:
            overlay["questions"].append(q)
            by_id[identity] = len(overlay["questions"]) - 1

        touched.append(identity)
        items.append(
            {
                "id": identity,
                "q_no": n,
                "subject": q.get("subject"),
                "answer": q.get("answer"),
                "solution_preview": latex.strip()[:160],
            }
        )

    overlay["count"] = len(overlay["questions"])
    OVERLAY_PATH.write_text(json.dumps(overlay, ensure_ascii=False, indent=2) + "\n")
    upsert_ids(REPAIR_IDS, touched)
    upsert_ids(ALL_IDS, touched)

    report = {
        "paper": paper_id,
        "new_or_changed_solutions": new_solutions,
        "figure_path_rewrites": figure_replacements,
        "touched": len(touched),
        "items": items,
    }
    report_path = REPORTS / f"fix_{tag}_solutions.json"
    report_path.write_text(json.dumps(report, indent=2) + "\n")
    print(
        json.dumps(
            {
                k: report[k]
                for k in (
                    "paper",
                    "new_or_changed_solutions",
                    "figure_path_rewrites",
                    "touched",
                )
            },
            indent=2,
        )
    )
    return report


def select_papers(only: list[str] | None) -> dict[str, str]:
    if not only:
        return dict(PAPERS)
    out = {}
    for p in only:
        if p not in PAPERS:
            raise SystemExit(f"unknown paper {p}; choose from {list(PAPERS)}")
        out[p] = PAPERS[p]
    return out


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--fetch", action="store_true")
    ap.add_argument("--build", action="store_true")
    ap.add_argument("--apply", action="store_true")
    ap.add_argument("--all", action="store_true")
    ap.add_argument("--paper", action="append", default=[])
    args = ap.parse_args()
    if args.all:
        args.fetch = args.build = args.apply = True
    if not (args.fetch or args.build or args.apply):
        ap.error("specify --fetch/--build/--apply or --all")

    papers = select_papers(args.paper or None)

    if args.fetch:
        for pid, slug in papers.items():
            fetch_paper(pid, slug)

    summaries = []
    if args.build:
        for pid, slug in papers.items():
            summaries.append(build_paper(pid, slug))

    reports = []
    if args.apply:
        for pid in papers:
            reports.append(apply_paper(pid))

    if summaries or reports:
        REPORTS.mkdir(parents=True, exist_ok=True)
        (REPORTS / "fix_2026_session_batch.json").write_text(
            json.dumps(
                {
                    "papers": list(papers),
                    "build": summaries,
                    "apply": [
                        {
                            k: r[k]
                            for k in (
                                "paper",
                                "new_or_changed_solutions",
                                "figure_path_rewrites",
                                "touched",
                            )
                        }
                        for r in reports
                    ],
                },
                indent=2,
            )
            + "\n"
        )


if __name__ == "__main__":
    main()
