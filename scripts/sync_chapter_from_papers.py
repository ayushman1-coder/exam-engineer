#!/usr/bin/env python3
"""Sync broken chapter questions from better full-paper peers (fast token index)."""
from __future__ import annotations

import gzip
import json
import re
import subprocess
from collections import defaultdict
from copy import deepcopy
from difflib import SequenceMatcher
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

PRIORITY_CHAPTERS = {
    "chemistry:biomolecules",
    "chemistry:practical-chemistry",
    "chemistry:coordination-compounds",
    "chemistry:d-and-f-block-elements",
    "chemistry:p-block-elements-group-15-16-17-18",
    "chemistry:haloalkanes-and-haloarenes",
    "chemistry:amines",
    "chemistry:alcohols-phenols-and-ethers",
    "chemistry:aldehydes-and-ketones",
    "mathematics:matrices",
    "mathematics:determinants",
    "mathematics:vector-algebra",
    "mathematics:probability",
    "physics:capacitance",
    "physics:current-electricity",
    "physics:ray-optics-and-optical-instruments",
}

STOP = {
    "the", "and", "for", "with", "from", "that", "this", "which", "given",
    "below", "above", "correct", "answer", "options", "choose", "following",
    "statement", "statements", "list", "match", "then", "equal", "equals",
}


def norm(s: str) -> str:
    s = (s or "").lower()
    s = re.sub(r"\\[a-zA-Z]+", " ", s)
    s = re.sub(r"[^a-z0-9]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def stem_of(q) -> str:
    return ((q.get("stem") or {}).get("latex") or "")


def is_match(st: str) -> bool:
    return bool(re.search(r"Match\s+List|List-I\b|List\s*I\b.*List\s*II", st or "", re.I))


def looks_broken(q) -> bool:
    st = stem_of(q)
    opts = q.get("options") or []
    if not st.strip():
        return True
    if is_match(st) and "\\begin{array}" not in st and "\\begin{tabular}" not in st:
        return True
    compact = st.replace(" ", "")
    if re.search(r"\\end\{array\}Choose|Choosethecorrect", compact, re.I):
        return True
    for o in opts:
        ol = o.get("latex") or ""
        if re.search(r"Choose the correct|List-I|List-II", ol, re.I):
            return True
        if re.search(r"A-I,\s*B-.*C-.*D-.*\(B\)|A-I,\s*B-.*A-", ol):
            return True
    if re.search(r"[A-Za-z]{22,}", st.replace("\\", "")):
        return True
    if re.search(r"[a-zA-Z]\$[A-Za-z]|\$[a-z]{3,}", st):
        return True
    if st.count("$") % 2 == 1:
        return True
    usable = sum(
        1
        for o in opts
        if (o.get("latex") or "").strip() or o.get("image") or o.get("image_url")
    )
    if q.get("type") != "numerical" and len(opts) >= 4 and usable <= 1:
        return True
    return False


def polish_match_stem(stem):
    stem = deepcopy(stem) if isinstance(stem, dict) else {"latex": stem or "", "images": []}
    latex = (stem.get("latex") or "").strip()
    latex = re.sub(r"\\end\{array\}\s*Choose", r"\\end{array}\n\nChoose", latex)
    latex = re.sub(r"(Match List-I with List-II\.?)\s*\\begin", r"\1\n\n\\begin", latex)
    latex = re.sub(r"List[- ]*Iwith\s*List[- ]*I[l1]", "List-I with List-II", latex, flags=re.I)
    latex = (
        latex.replace("Vitamin B 1", "Vitamin B1")
        .replace("Vitamin B 2", "Vitamin B2")
        .replace("Vitamin B 6", "Vitamin B6")
    )
    stem["latex"] = latex
    return stem


def key_tokens(n: str) -> list[str]:
    toks = [t for t in n.split() if len(t) >= 4 and t not in STOP]
    return toks[:18]


def main() -> None:
    bank = json.load(gzip.open(ROOT / "seed/bank.json.gz", "rt", encoding="utf-8"))

    # subject -> token -> [paper entries]
    inv: dict[str, dict[str, list[dict]]] = defaultdict(lambda: defaultdict(list))
    paper_count = 0
    for p in bank["papers"]:
        for q in p.get("questions") or []:
            n = norm(stem_of(q))
            if len(n) < 40:
                continue
            subject = (q.get("subject") or "").lower()
            entry = {
                "q": q,
                "norm": n,
                "year": q.get("year") or p.get("year"),
                "tokens": set(key_tokens(n)),
            }
            paper_count += 1
            for t in list(entry["tokens"])[:12]:
                inv[subject][t].append(entry)
    print("paper index", paper_count, flush=True)

    synced = []
    skipped = []

    for ch in bank["chapters"]:
        cid = ch.get("id") or ""
        subject = cid.split(":")[0] if ":" in cid else (ch.get("subject") or "")
        priority = cid in PRIORITY_CHAPTERS
        for cq in ch.get("questions") or []:
            st = stem_of(cq)
            broken = looks_broken(cq)
            if not broken and not (priority and is_match(st)):
                continue

            n = norm(st)
            if len(n) < 30:
                skipped.append((cq["id"], "short"))
                continue

            ctokens = key_tokens(n)
            candidates = {}
            for t in ctokens[:12]:
                for entry in inv.get(subject, {}).get(t, []):
                    candidates[id(entry)] = entry

            best = None
            bestsc = 0.0
            for entry in candidates.values():
                overlap = len(set(ctokens) & entry["tokens"]) / max(1, min(len(ctokens), 16))
                if overlap < 0.3:
                    continue
                sc = SequenceMatcher(None, n[:420], entry["norm"][:420]).ratio()
                if cq.get("year") and entry["year"] and int(cq["year"]) == int(entry["year"]):
                    sc += 0.03
                if sc > bestsc:
                    bestsc = sc
                    best = entry["q"]

            if not best or bestsc < 0.72:
                if is_match(st):
                    cq["stem"] = polish_match_stem(cq.get("stem") or {})
                    synced.append((cq["id"], None, round(bestsc, 3), "polish_only"))
                else:
                    skipped.append((cq["id"], f"low:{bestsc:.2f}"))
                continue

            pq = best
            cq["stem"] = polish_match_stem(pq.get("stem") or cq.get("stem") or {})
            if not (cq["stem"].get("images") or []) and ((pq.get("stem") or {}).get("images")):
                cq["stem"]["images"] = deepcopy(pq["stem"]["images"])
            cq["options"] = deepcopy(pq.get("options") or cq.get("options") or [])
            if pq.get("answer"):
                cq["answer"] = deepcopy(pq["answer"])
            if pq.get("solution"):
                cq["solution"] = deepcopy(pq["solution"])
            if pq.get("type"):
                cq["type"] = pq["type"]
            if pq.get("assets") and not cq.get("assets"):
                cq["assets"] = deepcopy(pq["assets"])
            synced.append((cq["id"], pq.get("id"), round(bestsc, 3), "synced"))

    print(
        "synced",
        sum(1 for s in synced if s[3] == "synced"),
        "polish",
        sum(1 for s in synced if s[3] == "polish_only"),
        "skipped",
        len(skipped),
        flush=True,
    )

    with gzip.open(ROOT / "seed/bank.json.gz", "wt", encoding="utf-8") as f:
        json.dump(bank, f, ensure_ascii=False, separators=(",", ":"))

    rel = ROOT / "seed/repairs/all_subjects_changed_questions.json"
    try:
        old = json.loads(
            subprocess.check_output(
                ["git", "show", "HEAD:pyq-forge-app/seed/repairs/all_subjects_changed_questions.json"],
                text=True,
            )
        )
    except Exception:
        old = {"version": 1, "questions": json.loads(rel.read_text()).get("questions", []) if rel.exists() else []}

    by = {q["id"]: q for q in old.get("questions") or []}
    index = {}
    for p in bank["papers"]:
        for q in p.get("questions") or []:
            index[q["id"]] = q
    for ch in bank["chapters"]:
        for q in ch.get("questions") or []:
            index[q["id"]] = q

    changed_ids = [s[0] for s in synced] + [s[1] for s in synced if s[1]]
    for i in changed_ids:
        if i and i in index:
            by[i] = index[i]

    rel.write_text(json.dumps({"version": 1, "count": len(by), "questions": list(by.values())}, ensure_ascii=False, separators=(",", ":")))

    need = sorted({i for i in changed_ids if i})
    for fname in ["seed/all-subjects-repair-ids.json", "seed/repair-ids.json"]:
        path = ROOT / fname
        data = json.loads(path.read_text())
        s = set(data)
        added = 0
        for i in need:
            if i not in s:
                data.append(i)
                s.add(i)
                added += 1
        path.write_text(json.dumps(data, indent=2) + "\n")
        print(fname, "added", added, "total", len(data), flush=True)

    report = {
        "synced_count": sum(1 for s in synced if s[3] == "synced"),
        "polish_count": sum(1 for s in synced if s[3] == "polish_only"),
        "skipped_count": len(skipped),
        "synced_sample": synced[:50],
        "skipped_sample": skipped[:30],
        "payload_count": len(by),
        "priority_chapters": sorted(PRIORITY_CHAPTERS),
    }
    (ROOT / "seed/reports/chapter_practice_fix.json").write_text(json.dumps(report, indent=2))
    print(json.dumps({k: report[k] for k in ("synced_count", "polish_count", "skipped_count", "payload_count")}, indent=2), flush=True)


if __name__ == "__main__":
    main()
