#!/usr/bin/env python3
"""Fill missing JEE Main solutions for every bank paper through 2024.

Also rewrites 2024 solutions whose MathJax extraction left broken scripts.

Sources: ExamSIDE question JSON (typed explanation HTML → text + TeX).
Does not change stems or figures.

Usage:
  python3 scripts/fill_solutions_through_2024.py --fetch
  python3 scripts/fill_solutions_through_2024.py --build
  python3 scripts/fill_solutions_through_2024.py --apply
"""

from __future__ import annotations

import argparse
import gzip
import json
import re
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from copy import deepcopy
from difflib import SequenceMatcher
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

import fix_2026_solutions_batch as es  # noqa: E402
from mjx_tex import html_to_text  # noqa: E402

BANK_PATH = ROOT / "seed" / "bank.json.gz"
OVERLAY_PATH = ROOT / "seed" / "repairs" / "all_subjects_changed_questions.json"
REPAIR_IDS = ROOT / "seed" / "repair-ids.json"
ALL_IDS = ROOT / "seed" / "all-subjects-repair-ids.json"
REPORTS = ROOT / "seed" / "reports"
CACHE = Path("/tmp/jee-thru-2024")
INDEX_DATA = CACHE / "index.__data.json"
UA = "Mozilla/5.0 (compatible; meridian-pyq-forge/1.0; +local-batch)"

OLD_2024_CACHES = (
    Path("/tmp/jan2024-batch"),
    Path("/tmp/apr2024-batch"),
)

# Bank exam dates that disagree with ExamSIDE, plus the 2018 offline paper
# whose bank id says 08 April while ExamSIDE dates the offline paper 15 April.
MANUAL_SLUGS = {
    "jee-main-2009": "aieee-2009",
    "jee-main-2011": "aieee-2011",
    "jee-main-2018-08-apr": "jee-main-2018-offline",
    "jee-main-2018-15-apr": "jee-main-2018-online-15th-april-morning-slot",
    "jee-main-2021-22-jul-shift-1": "jee-main-2021-online-22th-july-evening-shift",
}


def http_get(url: str, dest: Path, retries: int = 4) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists() and dest.stat().st_size > 200:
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
        except Exception as exc:  # noqa: BLE001
            last = exc
            time.sleep(1.2 * (i + 1))
    raise RuntimeError(f"GET failed {url}: {last}")


def load_bank() -> dict:
    with gzip.open(BANK_PATH, "rt", encoding="utf-8") as f:
        return json.load(f)


def paper_year(paper_id: str) -> int | None:
    m = re.search(r"(20\d\d)", paper_id)
    return int(m.group(1)) if m else None


def examside_papers() -> list[dict]:
    if not INDEX_DATA.exists():
        http_get(
            "https://questions.examside.com/past-years/year-wise/jee/jee-main/__data.json",
            INDEX_DATA,
        )
    raw = json.loads(INDEX_DATA.read_text(encoding="utf-8"))
    root = es.resolve(raw["nodes"][1]["data"], 0)
    out = []
    for group in root.get("papers") or []:
        for paper in group.get("papers") or []:
            if paper.get("key"):
                out.append(paper)
    return out


def map_bank_papers(bank: dict) -> dict[str, dict]:
    """Map each bank paper id through 2024 to an ExamSIDE paper record."""
    papers = examside_papers()
    by_date_shift: dict[tuple[str, str], list[dict]] = {}
    for p in papers:
        date = (p.get("date") or "")[:10]
        title = (p.get("title") or "").lower()
        if "evening" in title or "shift 2" in title:
            shift = "2"
        elif "morning" in title or "shift 1" in title:
            shift = "1"
        else:
            shift = "1"
        by_date_shift.setdefault((date, shift), []).append(p)

    mapped: dict[str, dict] = {}
    missing = []
    for paper in bank["papers"]:
        pid = paper["id"]
        year = paper_year(pid)
        if year is None or year > 2024:
            continue
        q0 = (paper.get("questions") or [{}])[0]
        date = str(q0.get("exam_date") or "")[:10]
        shift = str(q0.get("shift") or 1)
        if pid in MANUAL_SLUGS:
            key = MANUAL_SLUGS[pid]
            hit = next((p for p in papers if p.get("key") == key), None)
            if hit:
                mapped[pid] = hit
                continue
        cands = by_date_shift.get((date, shift)) or []
        if len(cands) == 1:
            mapped[pid] = cands[0]
            continue
        # Prefer the candidate whose title shares the offline/online hint.
        # Bank ids for online papers do not always contain the word "online".
        pick = None
        if len(cands) > 1:
            wants_online = "online" in pid or "shift" in pid or "slot" in pid
            for c in cands:
                title = (c.get("title") or "").lower()
                is_online = "online" in title
                if wants_online and is_online:
                    pick = c
                    break
                if (not wants_online) and not is_online:
                    pick = c
                    break
            pick = pick or cands[0]
        if pick:
            mapped[pid] = pick
        else:
            missing.append((pid, date, shift))
    if missing:
        print("UNMAPPED", len(missing))
        for row in missing:
            print(" ", row)
    return mapped


def paper_cache(paper_id: str) -> Path:
    return CACHE / paper_id


def listed_qids(slug: str, paper_id: str) -> list[str]:
    dest = paper_cache(paper_id) / "paper.__data.json"
    http_get(
        f"https://questions.examside.com/past-years/year-wise/jee/jee-main/{slug}/__data.json",
        dest,
    )
    raw = json.loads(dest.read_text(encoding="utf-8"))
    root = es.resolve(raw["nodes"][-1]["data"], 0)
    ids: list[str] = []
    for group in root.get("questions") or []:
        for q in group.get("questions") or []:
            qid = q.get("question_id")
            if qid and qid not in ids:
                ids.append(qid)
    return ids


def question_url(slug: str, qid: str) -> str:
    return (
        "https://questions.examside.com/past-years/year-wise/jee/jee-main/"
        f"{slug}/{qid}/__data.json"
    )


def fetch_question(slug: str, qid: str, dest: Path) -> None:
    http_get(question_url(slug, qid), dest)


def parse_question_file(path: Path, qid: str) -> dict | None:
    raw = json.loads(path.read_text(encoding="utf-8"))
    nodes = raw.get("nodes") or []
    root = None
    for node in nodes:
        if isinstance(node, dict) and "data" in node:
            cand = es.resolve(node["data"], 0)
            if isinstance(cand, dict) and cand.get("questions"):
                root = cand
    if not root:
        return None
    chosen = None
    token = str(qid or "").lower()
    for q in root.get("questions") or []:
        if not isinstance(q, dict):
            continue
        got = str(q.get("question_id") or "")
        permalink = str(q.get("permalink") or "").lower()
        # Older chapter permalinks end with a slug token, not the question_id.
        if token and (
            permalink.endswith(token)
            or permalink.endswith(token + ".htm")
            or got.lower() == token
        ):
            chosen = q
            break
    if chosen is None:
        return None
    q = chosen
    got = q.get("question_id")
    if True:
        en = ((q.get("question") or {}).get("en")) or {}
        opts = {}
        for o in en.get("options") or []:
            if isinstance(o, dict) and o.get("identifier"):
                opts[str(o["identifier"])] = html_to_text(o.get("content") or "")
        corr = en.get("correct_options") or []
        if corr and isinstance(corr[0], dict):
            corr = [c.get("identifier") for c in corr]
        return {
            "qid": got or qid,
            "subject": q.get("subject"),
            "type": q.get("type"),
            "stem": html_to_text(en.get("content") or ""),
            "options": opts,
            "correct": corr[0] if len(corr) == 1 else corr,
            "answer": en.get("answer"),
            "expl": html_to_text(en.get("explanation") or ""),
            "paper_title": root.get("paperTitle") or "",
        }
    return None


def fetch_paper(paper_id: str, slug: str) -> int:
    qids = listed_qids(slug, paper_id)
    qdir = paper_cache(paper_id) / "q"
    qdir.mkdir(parents=True, exist_ok=True)

    def one(qid: str) -> str:
        fetch_question(slug, qid, qdir / f"{qid}.json")
        return qid

    with ThreadPoolExecutor(max_workers=8) as pool:
        futs = [pool.submit(one, qid) for qid in qids]
        for fut in as_completed(futs):
            fut.result()
    print(f"fetched {paper_id}: {len(qids)} listed questions", flush=True)
    return len(qids)


def load_paper_questions(paper_id: str) -> list[dict]:
    qdir = paper_cache(paper_id) / "q"
    out = []
    if not qdir.exists():
        return out
    for path in sorted(qdir.glob("*.json")):
        parsed = parse_question_file(path, path.stem)
        if parsed:
            out.append(parsed)
    return out


def bank_stem(q: dict) -> str:
    stem = q.get("stem") or {}
    if isinstance(stem, dict):
        return stem.get("latex") or ""
    return str(stem)


def solution_of(q: dict, overlay: dict[str, dict]) -> dict:
    src = overlay.get(q["id"], q)
    sol = src.get("solution") if isinstance(src, dict) else None
    if not isinstance(sol, dict):
        sol = q.get("solution") if isinstance(q.get("solution"), dict) else {}
    return sol or {}


def solution_needs_fill(sol: dict) -> bool:
    latex = str(sol.get("latex") or "").strip()
    status = str(sol.get("status") or "")
    if not latex:
        return True
    low = latex.lower()
    if low in {"no solution available", "no solution"}:
        return True
    if status and status not in {"ready", ""}:
        return True
    if "keyed to the paper answer key" in low or "match was inconclusive" in low:
        return True
    if "solution matched from examside for this stem" in low and len(latex) < 80:
        return True
    return False


def solution_garbled(sol: dict) -> bool:
    latex = str(sol.get("latex") or "")
    if re.search(r"[\U0001D400-\U0001D7FF]", latex):
        return True
    # Flattened scripts such as H2O written H^{2}O are common, but unicode italic
    # is the reliable marker of the old extractor. Also catch bare ring/degree junk
    # glued into a one-line non-explanation.
    if "Solution matched from ExamSIDE for this stem." in latex:
        return True
    return False


def explanation_usable(expl: str) -> bool:
    text = re.sub(r"\[IMG\]|\[MATH\]", " ", expl or "")
    text = re.sub(r"\s+", " ", text).strip()
    return len(text) >= 24


def _clean_solution_text(text: str) -> str:
    for ch in ("\u200b", "\u200c", "\u200d", "\ufeff", "\u2060"):
        text = text.replace(ch, "")
    return text.replace("\u00a0", " ")


def format_solution(bank_q: dict, es_q: dict) -> str:
    # Reuse the 2026 formatter, which keys the head to the bank answer and
    # remaps option letters. It reads expl/options already converted to text.
    text = es.format_solution(bank_q, es_q, "")
    ans = bank_q.get("answer") or {}
    letter = ans.get("correct_option")
    bank_txt = ""
    for opt in bank_q.get("options") or []:
        if opt.get("label") == letter:
            bank_txt = (opt.get("latex") or "").strip()
            break
    mapping = es.option_letter_map(bank_q, es_q)
    es_letter = None
    for src, dst in mapping.items():
        if dst == letter:
            es_letter = src
            break
    es_txt = ""
    if es_letter:
        es_txt = ((es_q.get("options") or {}).get(str(es_letter), "") or "").strip()
    # Bank option latex is sometimes flattened ("10 2" for 10\sqrt{2}).
    # Prefer the ExamSIDE option text when the bank text lost its structure.
    if letter and es_txt and "[IMG]" not in es_txt:
        bank_key = es._opt_key(bank_txt)
        es_key = es._opt_key(es_txt)
        broken = (not bank_txt) or (es_key and bank_key and bank_key != es_key and len(bank_key) + 2 < len(es_key))
        if broken or ("\\" in es_txt and "\\" not in bank_txt):
            opt_txt = re.sub(r"\s+", " ", es_txt)
            if len(opt_txt) > 140:
                opt_txt = opt_txt[:137] + "..."
            lines = text.splitlines()
            if lines:
                lines[0] = f"Correct option: {opt_txt} ({letter})."
                text = "\n".join(lines) + ("\n" if text.endswith("\n") else "")
    return _clean_solution_text(text)


def _answer_text(bank_q: dict, es_q: dict) -> tuple[str, str]:
    ans = bank_q.get("answer") or {}
    if bank_q.get("type") in ("integer", "numeric", "numerical") or ans.get("correct_value") is not None:
        return str(ans.get("correct_value") or ""), str(es_q.get("answer") or "")
    letter = ans.get("correct_option")
    bank_txt = ""
    for opt in bank_q.get("options") or []:
        if opt.get("label") == letter:
            bank_txt = opt.get("latex") or ""
            break
    es_corr = es_q.get("correct")
    if isinstance(es_corr, list):
        es_corr = es_corr[0] if es_corr else None
    es_txt = (es_q.get("options") or {}).get(str(es_corr), "") if es_corr else ""
    return bank_txt, es_txt


def numeric_bounds(value) -> tuple[float, float] | None:
    text = str(value or "").strip().replace(",", "")
    if not text:
        return None
    ranged = re.fullmatch(r"([+-]?\d+(?:\.\d+)?)\s*(?:to)\s*([+-]?\d+(?:\.\d+)?)", text, re.I)
    if ranged:
        a, b = float(ranged.group(1)), float(ranged.group(2))
        return (min(a, b), max(a, b))
    try:
        x = float(text)
    except ValueError:
        return None
    return (x, x)


def answers_agree(bank_q: dict, es_q: dict) -> bool:
    """Compare the marked choice by value when option order differs.

    Bank option text is sometimes missing a backslash, so letter mapping alone
    rejects a match whose correct values are the same.
    """
    ans = bank_q.get("answer") or {}
    if bank_q.get("type") in ("integer", "numeric", "numerical") or ans.get("correct_value") is not None:
        bank_v = ans.get("correct_value")
        es_ans = es_q.get("answer")
        bounds = numeric_bounds(es_ans)
        if bank_v is not None and bounds is not None:
            try:
                bv = float(str(bank_v).strip())
            except (TypeError, ValueError):
                bv = None
            if bv is not None and bounds[0] - 0.051 <= bv <= bounds[1] + 0.051:
                return True
        return es.answers_agree(bank_q, es_q)
    bank_txt, es_txt = _answer_text(bank_q, es_q)
    bk = es._opt_key(bank_txt)
    ek = es._opt_key(es_txt)
    if bk and ek and (bk == ek or SequenceMatcher(None, bk, ek).ratio() >= 0.78):
        return True
    # Corrupted bank latex still shares the same digits and letters often enough
    # when the choice is the same value written with broken commands.
    if bk and ek:
        b_alnum = re.sub(r"[^a-z0-9]+", "", bk)
        e_alnum = re.sub(r"[^a-z0-9]+", "", ek)
        if b_alnum and b_alnum == e_alnum:
            return True
    return es.answers_agree(bank_q, es_q)


def assign(paper: dict, es_qs: list[dict]) -> dict[int, tuple[dict, float]]:
    return es.assign_matches(paper, es_qs)


def build_paper(paper: dict, slug: str, overlay: dict[str, dict]) -> dict:
    paper_id = paper["id"]
    es_qs = load_paper_questions(paper_id)
    assigned = assign(paper, es_qs) if es_qs else {}
    sols = {}
    unmatched = []
    weak = []
    for bq in paper["questions"]:
        n = bq["q_no"]
        current = solution_of({**bq, "id": f"{paper_id}:q{n:02d}"}, overlay)
        # bank question ids are already paper:qNN
        year = paper_year(paper_id) or 0
        source = str(current.get("source") or "")
        need = solution_needs_fill(current) or solution_garbled(current)
        # Older papers still carry OCR snippets with no worked explanation.
        if year < 2024 and source not in {"examside", "sarthaks", "allen"}:
            need = True
        if not need:
            continue
        hit = assigned.get(n)
        if not hit:
            unmatched.append(n)
            continue
        eq, score = hit
        answer_known = bool(
            (bq.get("answer") or {}).get("correct_option")
            or (bq.get("answer") or {}).get("correct_value") is not None
        )
        if score < 0.42 or (answer_known and not answers_agree(bq, eq)):
            weak.append({"q_no": n, "score": round(score, 3), "qid": eq.get("qid")})
            unmatched.append(n)
            continue
        if not explanation_usable(eq.get("expl") or ""):
            unmatched.append(n)
            weak.append({"q_no": n, "score": round(score, 3), "qid": eq.get("qid"), "reason": "short_expl"})
            continue
        latex = format_solution(bq, eq).strip()
        sols[str(n)] = {
            "latex": latex,
            "url": (
                "https://questions.examside.com/past-years/year-wise/jee/jee-main/"
                f"{slug}/{eq['qid']}"
            ),
            "qid": eq["qid"],
            "score": round(score, 3),
        }
    report = {
        "paper": paper_id,
        "slug": slug,
        "es_questions": len(es_qs),
        "written": len(sols),
        "unmatched": unmatched,
        "weak": weak,
        "solutions": sols,
    }
    REPORTS.mkdir(parents=True, exist_ok=True)
    tag = paper_id.replace("jee-main-", "").replace("-", "_")
    (REPORTS / f"fill_{tag}_solutions.json").write_text(json.dumps(report, indent=2) + "\n")
    print(
        f"build {paper_id}: es={len(es_qs)} written={len(sols)} unmatched={len(unmatched)}",
        flush=True,
    )
    return report


def rebuild_2024_from_url(bank: dict, overlay: dict[str, dict]) -> dict:
    """Re-extract 2024 explanations from the stored ExamSIDE URL, without rematching."""
    updated = 0
    failed = []
    sols_by_paper: dict[str, dict] = {}
    for paper in bank["papers"]:
        if paper_year(paper["id"]) != 2024:
            continue
        bucket = {}
        for bq in paper["questions"]:
            qid_bank = bq["id"]
            current_q = overlay.get(qid_bank, bq)
            merged = deepcopy(bq)
            if qid_bank in overlay:
                merged.update({k: v for k, v in overlay[qid_bank].items() if k != "id"})
            sol = merged.get("solution") or {}
            if not solution_garbled(sol) and not solution_needs_fill(sol):
                continue
            url = sol.get("sarthaks_url") or ""
            m = re.search(r"/jee-main/([^/]+)/([A-Za-z0-9_-]+)/?$", url)
            if not m:
                failed.append(qid_bank)
                continue
            slug, qid = m.group(1), m.group(2)
            dest = CACHE / "by-qid" / f"{qid}.json"
            # Prefer an existing 2024 batch cache if present.
            cached = None
            for root in OLD_2024_CACHES:
                cand_dir = root / paper["id"] / "es"
                if cand_dir.exists():
                    hits = list(cand_dir.glob(f"*_{qid}.data.json"))
                    if hits:
                        cached = hits[0]
                        break
            try:
                if cached and cached.exists():
                    parsed = parse_old_cache(cached, qid)
                else:
                    fetch_question(slug, qid, dest)
                    parsed = parse_question_file(dest, qid)
            except Exception as exc:  # noqa: BLE001
                failed.append(f"{qid_bank}:{exc}")
                continue
            if not parsed or not explanation_usable(parsed.get("expl") or ""):
                failed.append(qid_bank)
                continue
            if not answers_agree(merged, parsed) and parsed.get("correct") not in (None, "", []):
                # Keep going only when the bank answer is present; letter order can differ.
                if (merged.get("answer") or {}).get("correct_option") and not answers_agree(merged, parsed):
                    failed.append(qid_bank + ":answer")
                    continue
            latex = format_solution(merged, parsed).strip()
            bucket[str(bq["q_no"])] = {"latex": latex, "url": url, "qid": qid, "score": 1.0}
            updated += 1
        if bucket:
            sols_by_paper[paper["id"]] = bucket
            tag = paper["id"].replace("jee-main-", "").replace("-", "_")
            (REPORTS / f"fill_{tag}_solutions.json").write_text(
                json.dumps({"paper": paper["id"], "solutions": bucket, "written": len(bucket)}, indent=2)
                + "\n"
            )
    print(f"2024 refresh written={updated} failed={len(failed)}", flush=True)
    if failed:
        (REPORTS / "fill_2024_refresh_failed.json").write_text(json.dumps(failed, indent=2) + "\n")
    return sols_by_paper


def parse_old_cache(path: Path, qid: str) -> dict | None:
    raw = json.loads(path.read_text(encoding="utf-8"))
    nodes = raw.get("nodes") or []
    if len(nodes) < 3:
        return parse_question_file(path, qid)
    root = es.resolve(nodes[2]["data"], 0)
    for q in root.get("questions") or []:
        if q.get("question_id") != qid:
            continue
        en = ((q.get("question") or {}).get("en")) or {}
        opts = {}
        for o in en.get("options") or []:
            if isinstance(o, dict) and o.get("identifier"):
                opts[str(o["identifier"])] = html_to_text(o.get("content") or "")
        corr = en.get("correct_options") or []
        if corr and isinstance(corr[0], dict):
            corr = [c.get("identifier") for c in corr]
        return {
            "qid": qid,
            "subject": q.get("subject"),
            "type": q.get("type"),
            "stem": html_to_text(en.get("content") or ""),
            "options": opts,
            "correct": corr[0] if len(corr) == 1 else corr,
            "answer": en.get("answer"),
            "expl": html_to_text(en.get("explanation") or ""),
        }
    return None


def chapter_keys() -> list[tuple[str, str]]:
    keys = []
    for subject in ("physics", "chemistry", "mathematics"):
        dest = CACHE / "chapters" / f"{subject}.html"
        http_get(f"https://questions.examside.com/past-years/jee/jee-main/{subject}", dest)
        html = dest.read_text(encoding="utf-8", errors="ignore")
        found = sorted(set(re.findall(rf"/past-years/jee/jee-main/{subject}/([a-z0-9-]+)", html)))
        for chapter in found:
            keys.append((subject, chapter))
    return keys


def load_chapter_index() -> list[dict]:
    """Chapter listings include out-of-syllabus questions omitted from paper indexes."""
    index_path = CACHE / "chapter_index.json"
    if index_path.exists() and index_path.stat().st_size > 1000:
        return json.loads(index_path.read_text())
    rows = []
    for subject, chapter in chapter_keys():
        dest = CACHE / "chapters" / subject / f"{chapter}.json"
        http_get(
            f"https://questions.examside.com/past-years/jee/jee-main/{subject}/{chapter}/__data.json",
            dest,
        )
        raw = json.loads(dest.read_text(encoding="utf-8"))
        root = es.resolve(raw["nodes"][-1]["data"], 0)
        for group in root.get("questions") or []:
            for q in group.get("questions") or []:
                permalink = q.get("permalink") or ""
                qid = permalink.rsplit("-", 1)[-1] if permalink else ""
                qid = re.sub(r"\.html?$", "", qid)
                content = ((q.get("question") or {}).get("en") or {}).get("content") or ""
                if not qid:
                    continue
                rows.append(
                    {
                        "qid": qid,
                        "subject": subject,
                        "chapter": chapter,
                        "paper_title": q.get("paperTitle") or "",
                        "stem": html_to_text(content),
                        "permalink": permalink,
                    }
                )
        print(f"chapter {subject}/{chapter}: {len(rows)} cumulative", flush=True)
    index_path.write_text(json.dumps(rows) + "\n")
    return rows


def fill_gaps_from_chapters(bank: dict, mapped: dict[str, dict]) -> None:
    """Match bank questions still missing a built solution to chapter listings."""
    chapters = load_chapter_index()
    by_title: dict[str, list[dict]] = {}
    for row in chapters:
        by_title.setdefault(row["paper_title"], []).append(row)

    filled = 0
    still = 0
    for paper in bank["papers"]:
        year = paper_year(paper["id"])
        if year is None or year > 2024 or year == 2024:
            continue
        tag = paper["id"].replace("jee-main-", "").replace("-", "_")
        report_path = REPORTS / f"fill_{tag}_solutions.json"
        if not report_path.exists():
            continue
        report = json.loads(report_path.read_text())
        unmatched = list(report.get("unmatched") or [])
        if not unmatched:
            continue
        title = (mapped.get(paper["id"]) or {}).get("title") or ""
        pool = by_title.get(title) or []
        by_no = {q["q_no"]: q for q in paper["questions"]}
        slug = (mapped.get(paper["id"]) or {}).get("key")
        remain = []
        for n in unmatched:
            bq = by_no.get(n)
            if not bq or not slug:
                remain.append(n)
                continue
            target = es.norm_stem(bank_stem(bq))
            best = None
            best_score = 0.0
            for row in pool:
                score = SequenceMatcher(None, target, es.norm_stem(row["stem"])).ratio()
                if score > best_score:
                    best_score = score
                    best = row
            # Paragraph questions keep only the lead-in on the bank stem, so the
            # chapter stem is longer and the raw score sits near 0.5.
            if not best or best_score < 0.48:
                remain.append(n)
                continue
            dest = paper_cache(paper["id"]) / "q" / f"{best['qid']}.json"
            try:
                # Out-of-syllabus questions 404 on the year-wise URL; the
                # chapter permalink still serves the explanation.
                permalink = best.get("permalink") or ""
                if dest.exists():
                    try:
                        cached = json.loads(dest.read_text(encoding="utf-8"))
                        last = (cached.get("nodes") or [{}])[-1]
                        if isinstance(last, dict) and last.get("status") == 404:
                            dest.unlink()
                    except Exception:
                        dest.unlink()
                if permalink:
                    http_get(
                        "https://questions.examside.com/past-years/jee/question/"
                        f"{permalink}/__data.json",
                        dest,
                    )
                else:
                    fetch_question(slug, best["qid"], dest)
                parsed = parse_question_file(dest, best["qid"])
            except Exception:
                remain.append(n)
                continue
            if not parsed or not explanation_usable(parsed.get("expl") or ""):
                remain.append(n)
                continue
            answer_known = bool(
                (bq.get("answer") or {}).get("correct_option")
                or (bq.get("answer") or {}).get("correct_value") is not None
            )
            if answer_known and not answers_agree(bq, parsed):
                remain.append(n)
                continue
            if best_score < 0.72 and not answer_known:
                remain.append(n)
                continue
            report.setdefault("solutions", {})[str(n)] = {
                "latex": format_solution(bq, parsed).strip(),
                "url": (
                    "https://questions.examside.com/past-years/year-wise/jee/jee-main/"
                    f"{slug}/{parsed['qid']}"
                ),
                "qid": parsed["qid"],
                "score": round(best_score, 3),
                "source": "examside-chapter",
            }
            filled += 1
        report["unmatched"] = remain
        report["written"] = len(report.get("solutions") or {})
        report_path.write_text(json.dumps(report, indent=2) + "\n")
        still += len(remain)
        print(f"gaps {paper['id']}: filled_now unmatched_left={len(remain)}", flush=True)
    print(f"chapter gap fill added={filled} still_unmatched={still}", flush=True)


def apply_reports(bank: dict) -> None:
    overlay = json.loads(OVERLAY_PATH.read_text()) if OVERLAY_PATH.exists() else {"questions": []}
    by_id = {q["id"]: i for i, q in enumerate(overlay.get("questions") or [])}
    touched = []
    papers = {p["id"]: p for p in bank["papers"]}
    for path in sorted(REPORTS.glob("fill_*_solutions.json")):
        report = json.loads(path.read_text())
        paper_id = report.get("paper")
        if paper_id not in papers:
            continue
        by_no = {q["q_no"]: q for q in papers[paper_id]["questions"]}
        for n_str, item in (report.get("solutions") or {}).items():
            n = int(n_str)
            if n not in by_no:
                continue
            identity = by_no[n]["id"]
            if identity in by_id:
                q = deepcopy(overlay["questions"][by_id[identity]])
            else:
                q = deepcopy(by_no[n])
            q["id"] = identity
            latex = (item.get("latex") or "").strip()
            if not latex:
                continue
            q["solution"] = {
                "latex": latex,
                "status": "ready",
                "images": [],
                "source": item.get("source") or "examside",
                "sarthaks_url": item.get("url"),
            }
            option_fix = item.get("option_fix")
            if isinstance(option_fix, dict) and option_fix:
                opts = []
                for opt in q.get("options") or []:
                    opt = dict(opt)
                    label = str(opt.get("label") or "")
                    if label in option_fix and option_fix[label]:
                        opt["latex"] = option_fix[label]
                    opts.append(opt)
                q["options"] = opts
            fix = item.get("answer_fix")
            if isinstance(fix, dict) and fix:
                ans = dict(q.get("answer") or {})
                if fix.get("correct_option"):
                    ans["correct_option"] = fix["correct_option"]
                    ans["correct_value"] = None
                if fix.get("correct_value") is not None:
                    ans["correct_value"] = fix["correct_value"]
                    ans["correct_option"] = None
                if fix.get("tolerance") is not None:
                    ans["tolerance"] = fix["tolerance"]
                q["answer"] = ans
            if identity in by_id:
                overlay["questions"][by_id[identity]] = q
            else:
                overlay["questions"].append(q)
                by_id[identity] = len(overlay["questions"]) - 1
            touched.append(identity)
    overlay["count"] = len(overlay["questions"])
    OVERLAY_PATH.write_text(json.dumps(overlay, ensure_ascii=False, indent=2) + "\n")
    for id_path in (REPAIR_IDS, ALL_IDS):
        existing = json.loads(id_path.read_text()) if id_path.exists() else []
        seen = set(existing)
        for i in touched:
            if i not in seen:
                existing.append(i)
                seen.add(i)
        id_path.write_text(json.dumps(existing, indent=2) + "\n")
    print(f"applied {len(touched)} paper solutions", flush=True)


def norm_stem(text: str) -> str:
    return es.norm_stem(text)


def sync_chapters(bank: dict) -> None:
    overlay = json.loads(OVERLAY_PATH.read_text())
    by_id = {q["id"]: i for i, q in enumerate(overlay.get("questions") or [])}

    def merged_q(q: dict) -> dict:
        m = deepcopy(q)
        if q["id"] in by_id:
            m.update({k: v for k, v in overlay["questions"][by_id[q["id"]]].items() if k != "id"})
        return m

    # Index ready paper solutions by year.
    paper_index: dict[int, list[tuple[str, dict, str]]] = {}
    for paper in bank["papers"]:
        year = paper_year(paper["id"])
        if year is None or year > 2024:
            continue
        for q in paper["questions"]:
            mq = merged_q(q)
            sol = mq.get("solution") or {}
            if solution_needs_fill(sol) or solution_garbled(sol):
                continue
            paper_index.setdefault(year, []).append((norm_stem(bank_stem(mq)), mq, sol.get("latex") or ""))

    touched = []
    copied = 0
    skipped = 0
    for chapter in bank.get("chapters") or []:
        for q in chapter.get("questions") or []:
            year = q.get("year")
            if not isinstance(year, int) or year > 2024:
                continue
            mq = merged_q(q)
            sol = mq.get("solution") or {}
            if not solution_needs_fill(sol):
                continue
            target = norm_stem(bank_stem(mq))
            if len(target) < 18:
                skipped += 1
                continue
            best = None
            best_score = 0.0
            second = 0.0
            for stem, pq, latex in paper_index.get(year) or []:
                if not stem:
                    continue
                score = SequenceMatcher(None, target, stem).ratio()
                if score > best_score:
                    second = best_score
                    best_score = score
                    best = (pq, latex)
                elif score > second:
                    second = score
            if not best or best_score < 0.86 or (best_score - second < 0.04 and second >= 0.86):
                skipped += 1
                continue
            pq, latex = best
            # Letter order can differ between a chapter copy and the paper.
            # A strong stem match is enough to copy the paper solution and key.
            if best_score < 0.93:
                ba = (mq.get("answer") or {}).get("correct_option") or (mq.get("answer") or {}).get("correct_value")
                pa = (pq.get("answer") or {}).get("correct_option") or (pq.get("answer") or {}).get("correct_value")
                if ba is not None and pa is not None and str(ba) != str(pa):
                    skipped += 1
                    continue
            identity = q["id"]
            if identity in by_id:
                item = deepcopy(overlay["questions"][by_id[identity]])
            else:
                item = deepcopy(q)
            item["id"] = identity
            prev = item.get("solution") if isinstance(item.get("solution"), dict) else {}
            item["solution"] = {
                "latex": latex,
                "status": "ready",
                "images": prev.get("images") or [],
                "source": (pq.get("solution") or {}).get("source") or "examside",
                "sarthaks_url": (pq.get("solution") or {}).get("sarthaks_url"),
            }
            if best_score >= 0.93 and pq.get("answer"):
                item["answer"] = deepcopy(pq.get("answer"))
            if identity in by_id:
                overlay["questions"][by_id[identity]] = item
            else:
                overlay["questions"].append(item)
                by_id[identity] = len(overlay["questions"]) - 1
            touched.append(identity)
            copied += 1
    overlay["count"] = len(overlay["questions"])
    OVERLAY_PATH.write_text(json.dumps(overlay, ensure_ascii=False, indent=2) + "\n")
    for id_path in (REPAIR_IDS, ALL_IDS):
        existing = json.loads(id_path.read_text()) if id_path.exists() else []
        seen = set(existing)
        for i in touched:
            if i not in seen:
                existing.append(i)
                seen.add(i)
        id_path.write_text(json.dumps(existing, indent=2) + "\n")
    print(f"chapter sync copied={copied} skipped={skipped}", flush=True)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--map", action="store_true")
    ap.add_argument("--fetch", action="store_true")
    ap.add_argument("--build", action="store_true")
    ap.add_argument("--refresh-2024", action="store_true")
    ap.add_argument("--apply", action="store_true")
    ap.add_argument("--sync-chapters", action="store_true")
    ap.add_argument("--gaps", action="store_true")
    ap.add_argument("--paper", action="append", default=[])
    args = ap.parse_args()
    CACHE.mkdir(parents=True, exist_ok=True)
    bank = load_bank()
    mapped = map_bank_papers(bank)
    if args.map:
        print(json.dumps({k: v.get("key") for k, v in mapped.items()}, indent=2))
        print("mapped", len(mapped))
        return
    selected = []
    for paper in bank["papers"]:
        year = paper_year(paper["id"])
        if year is None or year > 2024:
            continue
        if args.paper and paper["id"] not in args.paper:
            continue
        if paper["id"] not in mapped:
            continue
        selected.append(paper)

    if args.fetch:
        for paper in selected:
            # 2024 papers are refreshed from stored URLs; still fetch if asked.
            fetch_paper(paper["id"], mapped[paper["id"]]["key"])

    overlay_list = json.loads(OVERLAY_PATH.read_text()).get("questions") or []
    overlay = {q["id"]: q for q in overlay_list}

    if args.refresh_2024:
        rebuild_2024_from_url(bank, overlay)

    if args.build:
        for paper in selected:
            if paper_year(paper["id"]) == 2024 and not args.paper:
                # 2024 content is refreshed separately so existing matches stay put.
                continue
            build_paper(paper, mapped[paper["id"]]["key"], overlay)

    if args.gaps:
        fill_gaps_from_chapters(bank, mapped)

    if args.apply:
        apply_reports(bank)
    if args.sync_chapters:
        sync_chapters(bank)


if __name__ == "__main__":
    main()
