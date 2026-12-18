#!/usr/bin/env python3
"""
Read-only Physics audit: cross-verify PYQ-by-year (2024–2026) vs chapter-wise (all years).

Writes:
  seed/reports/physics_audit_report.json
  seed/reports/physics_audit_summary.md
  seed/backups/physics_pre_sync_snapshot.json.gz  (ids + hashes only + full copies of flagged)

Does NOT modify bank.json.gz.
"""

from __future__ import annotations

import gzip
import hashlib
import json
import re
from collections import Counter, defaultdict
from difflib import SequenceMatcher
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BANK_PATH = ROOT / "seed" / "bank.json.gz"
REPORT_DIR = ROOT / "seed" / "reports"
BACKUP_DIR = ROOT / "seed" / "backups"
PUBLIC = ROOT / "public"

MONTH = {
    "jan": 1, "january": 1, "feb": 2, "february": 2, "mar": 3, "march": 3,
    "apr": 4, "april": 4, "may": 5, "jun": 6, "june": 6, "jul": 7, "july": 7,
    "aug": 8, "august": 8, "sep": 9, "sept": 9, "september": 9,
    "oct": 10, "october": 10, "nov": 11, "november": 11, "dec": 12, "december": 12,
}

OCR_JUNK = re.compile(
    r"\b\d+\s*k\s*Q\b|\bk\s*Q\b|\b\d+\s*[ mill]*[mµu]?\s*H\b\s+\d|\bQ\s+\d+\s*k",
    re.I,
)
MATCHISH = re.compile(
    r"List[- ]?I\b|List[- ]?II\b|Match List|Column[- ]?I\b|Column[- ]?II\b|"
    r"match the following|Match the following|P\s*→|Codes?\s*:",
    re.I,
)
# Avoid false positives on \frac / \dfrac / \tfrac (letter or backslash before "frac").
BROKEN_MATH = re.compile(
    r"(?<![\\a-zA-Z])frac\{|\\frc\b|\\matrm\b|\\mathrn\b|\\teft\b|\\ight\b|"
    r"(?<![\\{])\^\s+\d|(?<![\\{])_\s+\d",
)
GLUED_OPTIONS = re.compile(r"\b\d+\s*[A-Za-z]+\s+\d+\s*[A-Za-z]+\b")  # "44 V 22 V"
YEAR_SCOPE = {2024, 2025, 2026}


def load_bank() -> dict:
    with gzip.open(BANK_PATH, "rt", encoding="utf-8") as f:
        return json.load(f)


def parse_session_date(label, year):
    if not label or not year:
        return None
    m = re.search(r"(\d{1,2})\s*([A-Za-z]+)", str(label))
    if not m:
        return None
    mon = MONTH.get(m.group(2).lower())
    if not mon:
        return None
    return f"{int(year):04d}-{mon:02d}-{int(m.group(1)):02d}"


def norm_text(s: str) -> str:
    s = s or ""
    s = re.sub(r"\$", "", s)
    s = re.sub(r"\\,", " ", s)
    s = re.sub(r"\\mathrm\{([^}]*)\}", r"\1", s)
    s = re.sub(r"\\[a-zA-Z]+\{([^}]*)\}", r"\1", s)
    s = re.sub(r"\\[a-zA-Z]+", " ", s)
    s = re.sub(r"[^a-zA-Z0-9]+", " ", s.lower())
    return re.sub(r"\s+", " ", s).strip()


def stem_latex(q: dict) -> str:
    return ((q.get("stem") or {}).get("latex") or "").strip()


def stem_images(q: dict) -> list:
    return list((q.get("stem") or {}).get("images") or [])


def opt_values(q: dict) -> list[str]:
    out = []
    for o in q.get("options") or []:
        t = norm_text(o.get("latex") or "")
        if t:
            out.append(t)
    return out


def content_hash(q: dict) -> str:
    payload = {
        "stem": stem_latex(q),
        "imgs": [
            (i.get("path") if isinstance(i, dict) else i) for i in stem_images(q)
        ],
        "opts": [
            {
                "l": o.get("label"),
                "x": (o.get("latex") or "").strip(),
                "i": (o.get("image") or {}).get("path")
                if isinstance(o.get("image"), dict)
                else o.get("image"),
            }
            for o in (q.get("options") or [])
        ],
        "ans": (q.get("answer") or {}).get("correct_option")
        or (q.get("answer") or {}).get("correct_value"),
    }
    return hashlib.sha1(json.dumps(payload, sort_keys=True).encode()).hexdigest()[:16]


def asset_exists(img) -> bool:
    if not img:
        return False
    path = img if isinstance(img, str) else img.get("path")
    if not path:
        return False
    return (PUBLIC / path).exists()


def image_bytes(img) -> int | None:
    if not img:
        return None
    path = img if isinstance(img, str) else img.get("path")
    if not path:
        return None
    p = PUBLIC / path
    if not p.exists():
        return None
    try:
        return p.stat().st_size
    except OSError:
        return None


def opt_score(a: list[str], b: list[str]) -> float:
    if not a or not b:
        return 0.0
    used = set()
    sc = 0.0
    for x in a:
        best, bi = 0.0, None
        for i, y in enumerate(b):
            if i in used:
                continue
            r = SequenceMatcher(None, x, y).ratio()
            if r > best:
                best, bi = r, i
        if bi is not None and best >= 0.6:
            used.add(bi)
            sc += best
    return sc / max(len(a), len(b))


def quality(q: dict) -> float:
    stem = stem_latex(q)
    imgs = stem_images(q)
    opts = q.get("options") or []
    score = 0.0
    if "$" in stem or "\\mathrm" in stem or "\\frac" in stem or "\\dfrac" in stem:
        score += 3
    if OCR_JUNK.search(stem):
        score -= 6
    if BROKEN_MATH.search(stem):
        score -= 3
    if MATCHISH.search(stem):
        # structured match content with latex beats plain OCR dump
        if "$" in stem or "\\begin" in stem:
            score += 1
        else:
            score -= 1
    if imgs:
        existing = sum(1 for i in imgs if asset_exists(i))
        score += 2 + existing
        for i in imgs:
            b = image_bytes(i)
            if b is not None and b < 800:
                score -= 1.5  # tiny / likely cropped junk
    for o in opts:
        latex = (o.get("latex") or "").strip()
        img = o.get("image")
        if latex.startswith("$") or "\\mathrm" in latex or "\\frac" in latex:
            score += 1
        elif latex and GLUED_OPTIONS.search(latex) and not latex.startswith("$"):
            score -= 1.5
        if img and not latex:
            if asset_exists(img):
                b = image_bytes(img)
                score += 0.4 if (b and b > 1500) else 0.1
            else:
                score -= 1
        if img and latex and latex.startswith("$") and len(latex) <= 48:
            # redundant option crop often worse than latex
            score -= 0.2
    n = len(opts)
    filled = sum(1 for o in opts if (o.get("latex") or "").strip() or o.get("image"))
    score += filled
    if n and filled < n:
        score -= (n - filled) * 1.5
    if q.get("type") == "numerical" and n == 0:
        score += 1
    return score


def defect_flags(q: dict) -> list[str]:
    flags = []
    stem = stem_latex(q)
    imgs = stem_images(q)
    opts = q.get("options") or []
    if not stem.strip():
        flags.append("missing_stem_text")
    if OCR_JUNK.search(stem):
        flags.append("ocr_junk_stem")
    if BROKEN_MATH.search(stem):
        flags.append("broken_math_markers")
    if MATCHISH.search(stem):
        flags.append("matching_type")
        if not re.search(r"List[- ]?II|Column[- ]?II", stem, re.I):
            flags.append("matching_possibly_incomplete")
    if not imgs and re.search(r"\b(figure|diagram|circuit|shown|as shown)\b", stem, re.I):
        flags.append("likely_missing_stem_figure")
    for i, img in enumerate(imgs):
        if not asset_exists(img):
            flags.append("broken_stem_image")
        else:
            b = image_bytes(img)
            if b is not None and b < 800:
                flags.append("low_quality_stem_image")
    if q.get("type") != "numerical":
        if not opts:
            flags.append("missing_options")
        else:
            empty = sum(
                1
                for o in opts
                if not (o.get("latex") or "").strip() and not o.get("image")
            )
            if empty:
                flags.append("incomplete_options")
            for o in opts:
                latex = (o.get("latex") or "").strip()
                img = o.get("image")
                if img and not asset_exists(img):
                    flags.append("broken_option_image")
                if latex and GLUED_OPTIONS.search(latex) and not latex.startswith("$"):
                    flags.append("glued_option_latex")
                if img and latex and not latex.startswith("$") and len(latex) < 8:
                    flags.append("option_image_with_weak_latex")
    ans = q.get("answer") or {}
    if not ans.get("correct_option") and ans.get("correct_value") is None:
        flags.append("missing_answer")
    return sorted(set(flags))


def confidence_bucket(score: float, stem_r: float, opt_r: float) -> str:
    if score >= 0.92 and (stem_r >= 0.85 or opt_r >= 0.9):
        return "exact"
    if score >= 0.75:
        return "high"
    if score >= 0.55:
        return "possible"
    return "none"


def build_paper_indexes(bank: dict):
    by_id = {}
    by_date = defaultdict(list)
    year_papers = []
    for paper in bank.get("papers") or []:
        year = paper.get("year")
        if year in YEAR_SCOPE:
            year_papers.append(paper)
        for q in paper.get("questions") or []:
            if q.get("subject") != "physics":
                continue
            by_id[q["id"]] = q
            by_date[(paper.get("exam_date"), "physics", paper.get("shift"))].append(
                (paper, q)
            )
    return by_id, by_date, year_papers


def find_paper_match(cq: dict, by_date, bank, paper_by_id) -> tuple[dict | None, float, float, float]:
    year = cq.get("year")
    shift = cq.get("shift")
    ed = parse_session_date(cq.get("session_label"), year) or cq.get("exam_date")
    cands = []
    if ed:
        cands = list(by_date.get((ed, "physics", shift)) or [])
        if not cands:
            for sh in (1, 2, None):
                cands.extend(by_date.get((ed, "physics", sh)) or [])
    # Restrict candidate pool: prefer same year papers (all years for chapter qs)
    if not cands and year:
        for paper in bank.get("papers") or []:
            if paper.get("year") != year:
                continue
            if shift and paper.get("shift") not in (shift, None):
                continue
            for q in paper.get("questions") or []:
                if q.get("subject") == "physics":
                    cands.append((paper, q))

    nstem = norm_text(stem_latex(cq))
    cops = opt_values(cq)
    best = None
    bestsc = 0.0
    best_stem = 0.0
    best_opt = 0.0
    for _paper, pq in cands:
        sstem = SequenceMatcher(None, nstem, norm_text(stem_latex(pq))).ratio() if nstem else 0.0
        sopt = opt_score(cops, opt_values(pq))
        sc = max(sstem, 0.35 * sstem + 0.65 * sopt)
        if sopt >= 0.75:
            sc = max(sc, 0.55 + 0.4 * sopt)
        if OCR_JUNK.search(stem_latex(cq)) and stem_images(pq):
            sc = max(sc, sopt + 0.2)
        # same q_no slight boost when stems close
        if cq.get("q_no") and pq.get("q_no") == cq.get("q_no") and sstem >= 0.5:
            sc = min(1.0, sc + 0.05)
        if sc > bestsc:
            bestsc = sc
            best = pq
            best_stem = sstem
            best_opt = sopt
    return best, bestsc, best_stem, best_opt


def compare_pair(a: dict, b: dict) -> dict:
    """Describe differences between two matched questions."""
    diffs = []
    if stem_latex(a) != stem_latex(b):
        diffs.append("stem_latex_differs")
    sa, sb = stem_images(a), stem_images(b)
    pa = [(i.get("path") if isinstance(i, dict) else i) for i in sa]
    pb = [(i.get("path") if isinstance(i, dict) else i) for i in sb]
    if pa != pb:
        diffs.append("stem_images_differ")
    oa = {
        o.get("label"): (
            (o.get("latex") or "").strip(),
            (o.get("image") or {}).get("path")
            if isinstance(o.get("image"), dict)
            else o.get("image"),
        )
        for o in (a.get("options") or [])
    }
    ob = {
        o.get("label"): (
            (o.get("latex") or "").strip(),
            (o.get("image") or {}).get("path")
            if isinstance(o.get("image"), dict)
            else o.get("image"),
        )
        for o in (b.get("options") or [])
    }
    if oa != ob:
        diffs.append("options_differ")
    aa = (a.get("answer") or {}).get("correct_option") or (a.get("answer") or {}).get(
        "correct_value"
    )
    ab = (b.get("answer") or {}).get("correct_option") or (b.get("answer") or {}).get(
        "correct_value"
    )
    if aa != ab:
        diffs.append("answer_differs")
    return {
        "identical_content": content_hash(a) == content_hash(b),
        "diffs": diffs,
        "quality_chapter": round(quality(a), 2),
        "quality_paper": round(quality(b), 2),
        "prefer": "chapter"
        if quality(a) > quality(b) + 0.4
        else ("paper" if quality(b) > quality(a) + 0.4 else "tie"),
    }


def main():
    REPORT_DIR.mkdir(parents=True, exist_ok=True)
    BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    bank = load_bank()
    paper_by_id, by_date, year_papers = build_paper_indexes(bank)

    physics_chapters = [
        c
        for c in (bank.get("chapters") or [])
        if str(c.get("id", "")).startswith("physics:")
        or (c.get("subject") or "").lower() == "physics"
    ]

    # Year-scope paper physics questions
    year_physics = []
    for paper in year_papers:
        for q in paper.get("questions") or []:
            if q.get("subject") == "physics":
                year_physics.append((paper, q))

    chapter_physics = []
    for ch in physics_chapters:
        for q in ch.get("questions") or []:
            chapter_physics.append((ch, q))

    matches = []
    unmatched_chapter = []
    paper_matched_ids = set()
    flag_counts = Counter()
    conf_counts = Counter()
    prefer_counts = Counter()
    matching_type_ids = []
    needs_source = []
    sync_candidates = []

    for ch, cq in chapter_physics:
        flags_c = defect_flags(cq)
        for f in flags_c:
            flag_counts[f"chapter:{f}"] += 1
        match, score, stem_r, opt_r = find_paper_match(cq, by_date, bank, paper_by_id)
        bucket = confidence_bucket(score, stem_r, opt_r) if match else "none"
        conf_counts[bucket] += 1

        if not match or bucket in ("none", "possible"):
            entry = {
                "chapter_id": cq["id"],
                "chapter_name": ch.get("name") or ch.get("id"),
                "year": cq.get("year"),
                "session_label": cq.get("session_label"),
                "q_no": cq.get("q_no"),
                "confidence": bucket,
                "score": round(score, 3),
                "flags": flags_c,
                "paper_id": match["id"] if match else None,
            }
            if bucket == "possible":
                matches.append(entry)
            else:
                unmatched_chapter.append(entry)
            if flags_c and any(
                x in flags_c
                for x in (
                    "ocr_junk_stem",
                    "broken_math_markers",
                    "likely_missing_stem_figure",
                    "incomplete_options",
                    "matching_possibly_incomplete",
                    "broken_stem_image",
                    "broken_option_image",
                )
            ):
                needs_source.append(
                    {
                        **entry,
                        "reason": "no_high_confidence_paper_peer_and_defects",
                    }
                )
            if "matching_type" in flags_c:
                matching_type_ids.append(cq["id"])
            continue

        paper_matched_ids.add(match["id"])
        flags_p = defect_flags(match)
        for f in flags_p:
            flag_counts[f"paper:{f}"] += 1
        cmp = compare_pair(cq, match)
        prefer_counts[cmp["prefer"]] += 1
        if "matching_type" in flags_c or "matching_type" in flags_p:
            matching_type_ids.append(cq["id"])

        row = {
            "chapter_id": cq["id"],
            "paper_id": match["id"],
            "confidence": bucket,
            "score": round(score, 3),
            "stem_ratio": round(stem_r, 3),
            "opt_ratio": round(opt_r, 3),
            "flags_chapter": flags_c,
            "flags_paper": flags_p,
            "compare": cmp,
            "in_year_scope_paper": any(
                match["id"] == pq["id"] for _p, pq in year_physics
            ),
        }
        matches.append(row)

        if bucket in ("exact", "high") and not cmp["identical_content"]:
            sync_candidates.append(
                {
                    "chapter_id": cq["id"],
                    "paper_id": match["id"],
                    "prefer": cmp["prefer"],
                    "confidence": bucket,
                    "diffs": cmp["diffs"],
                    "only_sync_paper_if_year_2024_2026": bool(
                        (match.get("year") in YEAR_SCOPE)
                        or (
                            next(
                                (
                                    p.get("year")
                                    for p in (bank.get("papers") or [])
                                    for qq in (p.get("questions") or [])
                                    if qq["id"] == match["id"]
                                ),
                                None,
                            )
                            in YEAR_SCOPE
                        )
                    ),
                }
            )

        # Both bad → original source
        both_bad = bool(flags_c) and bool(flags_p)
        both_weak = quality(cq) < 2 and quality(match) < 2
        if both_bad and both_weak:
            needs_source.append(
                {
                    "chapter_id": cq["id"],
                    "paper_id": match["id"],
                    "reason": "both_sections_weak_or_defective",
                    "flags_chapter": flags_c,
                    "flags_paper": flags_p,
                }
            )

    # Year paper physics without chapter match
    unmatched_year_paper = []
    for paper, pq in year_physics:
        if pq["id"] in paper_matched_ids:
            continue
        flags = defect_flags(pq)
        for f in flags:
            flag_counts[f"year_paper_unmatched:{f}"] += 1
        unmatched_year_paper.append(
            {
                "paper_id": pq["id"],
                "exam_date": paper.get("exam_date"),
                "year": paper.get("year"),
                "shift": paper.get("shift"),
                "q_no": pq.get("q_no"),
                "flags": flags,
            }
        )

    year_flagged = []
    for paper, pq in year_physics:
        flags = defect_flags(pq)
        if flags:
            year_flagged.append(
                {
                    "paper_id": pq["id"],
                    "year": paper.get("year"),
                    "exam_date": paper.get("exam_date"),
                    "shift": paper.get("shift"),
                    "q_no": pq.get("q_no"),
                    "flags": flags,
                    "quality": round(quality(pq), 2),
                }
            )

    report = {
        "scope": {
            "subject": "physics",
            "year_papers_years": sorted(YEAR_SCOPE),
            "year_papers_count": len(year_papers),
            "year_physics_questions": len(year_physics),
            "physics_chapters": len(physics_chapters),
            "chapter_physics_questions": len(chapter_physics),
            "chapter_ids": [c.get("id") for c in physics_chapters],
        },
        "matching": {
            "confidence_counts": dict(conf_counts),
            "prefer_counts": dict(prefer_counts),
            "exact_or_high": conf_counts["exact"] + conf_counts["high"],
            "possible": conf_counts["possible"],
            "unmatched_chapter": conf_counts["none"],
            "year_paper_without_chapter_match": len(unmatched_year_paper),
            "sync_candidates": len(sync_candidates),
        },
        "defects": {
            "flag_counts": dict(flag_counts),
            "year_physics_flagged": len(year_flagged),
            "matching_type_chapter_ids_sample": matching_type_ids[:80],
            "matching_type_count": len(set(matching_type_ids)),
            "needs_original_source_count": len(needs_source),
        },
        "samples": {
            "sync_candidates": sync_candidates[:40],
            "needs_original_source": needs_source[:40],
            "possible_matches": [m for m in matches if m.get("confidence") == "possible"][
                :30
            ],
            "unmatched_chapter": unmatched_chapter[:40],
            "unmatched_year_paper": unmatched_year_paper[:40],
            "year_flagged": year_flagged[:40],
        },
        "full_sync_candidates": sync_candidates,
        "full_needs_source": needs_source,
        "full_possible": [m for m in matches if m.get("confidence") == "possible"],
        "full_unmatched_chapter": unmatched_chapter,
        "full_unmatched_year_paper": unmatched_year_paper,
        "full_year_flagged": year_flagged,
        "full_exact_high_matches": [
            m for m in matches if m.get("confidence") in ("exact", "high")
        ],
    }

    # Lightweight backup: hashes for all in-scope questions
    backup = {
        "year_physics": [
            {
                "id": q["id"],
                "paper": p.get("id"),
                "hash": content_hash(q),
                "quality": round(quality(q), 2),
                "flags": defect_flags(q),
            }
            for p, q in year_physics
        ],
        "chapter_physics": [
            {
                "id": q["id"],
                "chapter": ch.get("id"),
                "hash": content_hash(q),
                "quality": round(quality(q), 2),
                "flags": defect_flags(q),
            }
            for ch, q in chapter_physics
        ],
    }
    with gzip.open(BACKUP_DIR / "physics_pre_sync_snapshot.json.gz", "wt", encoding="utf-8") as f:
        json.dump(backup, f)

    out_json = REPORT_DIR / "physics_audit_report.json"
    out_json.write_text(json.dumps(report, indent=2), encoding="utf-8")

    md = []
    md.append("# Physics PYQ Cross-Verification — Initial Audit\n")
    md.append("Read-only inspection. No question records were modified.\n")
    md.append("## Scope\n")
    md.append(
        f"- Year papers (2024–2026): **{len(year_papers)}** papers, "
        f"**{len(year_physics)}** Physics questions\n"
    )
    md.append(
        f"- Chapter-wise Physics: **{len(physics_chapters)}** chapters, "
        f"**{len(chapter_physics)}** questions (all years)\n"
    )
    md.append("## Matching\n")
    md.append(f"- Exact: **{conf_counts['exact']}**\n")
    md.append(f"- High-confidence: **{conf_counts['high']}**\n")
    md.append(f"- Possible (review): **{conf_counts['possible']}**\n")
    md.append(f"- No reliable chapter→paper match: **{conf_counts['none']}**\n")
    md.append(
        f"- 2024–2026 year Physics questions with no chapter match: "
        f"**{len(unmatched_year_paper)}**\n"
    )
    md.append(f"- Sync candidates (exact/high, content differs): **{len(sync_candidates)}**\n")
    md.append("## Prefer direction (among exact/high)\n")
    for k, v in prefer_counts.most_common():
        md.append(f"- {k}: {v}\n")
    md.append("## Top defect flags\n")
    for k, v in flag_counts.most_common(25):
        md.append(f"- `{k}`: {v}\n")
    md.append(
        f"\n## Matching-the-following flagged (chapter side): "
        f"**{len(set(matching_type_ids))}**\n"
    )
    md.append(
        f"## Likely need original PDF (both weak / unmatched+defective): "
        f"**{len(needs_source)}**\n"
    )
    md.append(
        "\nNext step: synchronise exact/high pairs by copying the higher-quality "
        "side (paper↔chapter). Year-paper writes only for 2024–2026. "
        "Do not publish until approved.\n"
    )
    (REPORT_DIR / "physics_audit_summary.md").write_text("".join(md), encoding="utf-8")

    print("".join(md))
    print(f"\nWrote {out_json}")
    print(f"Wrote {REPORT_DIR / 'physics_audit_summary.md'}")
    print(f"Wrote {BACKUP_DIR / 'physics_pre_sync_snapshot.json.gz'}")


if __name__ == "__main__":
    main()
