"""Build the company name table: spelling variant -> one display name.

Usage: python -I rb_names.py <work_dir> <dated_dir>
Writes rb_company_names.json (generated part plus hand-checked part) and
<work_dir>/check/names-review.tsv (near variants that need a look at the page image).

Rules:
- Only legal-entity rows (rb_kind.is_legal_entity).
- Variants with the same spelling key (case, spacing, punctuation, "u."/"&"/"+" = "und",
  long legal forms = short forms) are one company. No similarity guessing in this step.
- The display name is the name of the dated Bundestag notices if one has the same key
  (so the company keeps its existing donor ID), else the most frequent report spelling
  (ties: the newest year). The display name is always a spelling printed in a source.
- Near variants (similar keys, e.g. OCR "Tengeimann" / "Tengelmann") merge automatically ("near") only
  when they share a postcode and have the same legal form; the display name is the more frequent one.
  All other near pairs go to names-review.tsv for a decision by hand ("manual" or "keep_apart").
"""

import collections
import difflib
import json
import re
import subprocess
import sys
import unicodedata
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from rb_check import load_notices, load_rows  # noqa: E402
from rb_kind import is_legal_entity  # noqa: E402

TABLE = Path(__file__).parent / "rb_company_names.json"

LONG_FORMS = [
    (r"gesellschaft mit beschränkter haftung", "gmbh"),
    (r"kommanditgesellschaft auf aktien", "kgaa"),
    (r"aktiengesellschaft", "ag"),
    (r"kommanditgesellschaft", "kg"),
    (r"eingetragener verein", "ev"),
]


def spelling_key(name):
    s = unicodedata.normalize("NFKC", name or "").lower()
    s = re.sub(r"[*,;]+\s*$", "", s.strip())
    for a, b in LONG_FORMS:
        s = re.sub(a, b, s)
    s = re.sub(r"\bu\.\s*|\s*[&+]\s*", " und ", s)
    s = re.sub(r"\bd\.\s", "der ", s)
    s = s.replace("ß", "ss")
    return re.sub(r"[^0-9a-zäöü]+", "", s)


def legal_forms(name):
    s = unicodedata.normalize("NFKC", name).lower()
    for a, b in LONG_FORMS:
        s = re.sub(a, b, s)
    s = re.sub(r"\be\.\s?v\b\.?", "ev", s)
    s = re.sub(r"\be\.\s?k\b\.?", "ek", s)
    s = re.sub(r"m\.\s?b\.\s?h\.", "mbh", s)
    toks = set(re.findall(r"\b(gmbh|mbh|ag|se|kgaa|kg|ohg|gbr|ek|sa|plc|nv|bv|eg|ug)\b", s))
    if "mbh" in toks:
        toks.discard("mbh")
        toks.add("gmbh")
    return frozenset(toks)


def near_merges(rows, table, keep_apart, notice_names):
    """Merge near variants that share a postcode and a legal form. Returns variant -> display name."""
    def display(n):
        return table.get(n, n)
    clusters = collections.defaultdict(list)
    for r in rows:
        clusters[display(r["name_raw"])].append(r)
    names = sorted(clusters)
    keys = {n: spelling_key(n) for n in names}
    plz = {n: {r["plz"] for r in clusters[n] if r.get("plz")} for n in names}
    apart = {frozenset(p) for p in keep_apart}
    parent = {n: n for n in names}

    def find(n):
        while parent[n] != n:
            n = parent[n]
        return n
    for i, a in enumerate(names):
        for b in names[i + 1:]:
            ka, kb = keys[a], keys[b]
            if abs(len(ka) - len(kb)) > 4 or ka[:3] != kb[:3] or frozenset((a, b)) in apart:
                continue
            if difflib.SequenceMatcher(None, ka, kb).ratio() < 0.9:
                continue
            if plz[a] & plz[b] and legal_forms(a) == legal_forms(b):
                ra, rb = find(a), find(b)
                if ra == rb:
                    continue
                # A notice name wins (it keeps the donor ID), then the more frequent spelling.
                # A tie is not decided here; the pair goes to names-review.tsv.
                pa = (ra in notice_names, len(clusters[ra]))
                pb = (rb in notice_names, len(clusters[rb]))
                if pa == pb:
                    continue
                if pa < pb:
                    ra, rb = rb, ra
                parent[rb] = ra
    return {n: find(n) for n in names if find(n) != n}


def _resolve_root(name, manual, near, generated):
    name = manual.get(name) or near.get(name) or generated.get(name) or name
    return manual.get(name) or near.get(name) or name


def main():
    if len(sys.argv) < 3:
        raise SystemExit(__doc__)
    work, dated_dir = Path(sys.argv[1]), sys.argv[2]
    rows = [r for r in load_rows(work) if is_legal_entity(r["name_raw"])]
    notice_names = collections.Counter(d for v in load_notices(dated_dir).values() for d, *_ in v)

    by_key = collections.defaultdict(list)
    for r in rows:
        by_key[spelling_key(r["name_raw"])].append(r)
    notice_by_key = collections.defaultdict(collections.Counter)
    for n, c in notice_names.items():
        notice_by_key[spelling_key(n)][n] += c

    generated = {}
    for k, rs in sorted(by_key.items()):
        spellings = collections.Counter(r["name_raw"] for r in rs)
        if k in notice_by_key:
            canonical = notice_by_key[k].most_common(1)[0][0]
        else:
            newest = {n: max(r["year"] for r in rs if r["name_raw"] == n) for n in spellings}
            canonical = max(spellings, key=lambda n: (spellings[n], newest[n], n))
        for n in spellings:
            if n != canonical:
                generated[n] = canonical

    old = json.loads(TABLE.read_text(encoding="utf-8")) if TABLE.exists() else {}
    manual = old.get("manual", {})
    keep_apart = old.get("keep_apart", [])
    near = near_merges(rows, {**generated, **manual}, keep_apart, set(notice_names))

    # A company with a matched dated notice (check/notices.tsv from rb_check.py) gets the notice name,
    # so the annual-list rows and the notices share one donor ID.
    def root(n):
        return _resolve_root(n, manual, near, generated)
    linked = collections.defaultdict(collections.Counter)
    with open(work / "check" / "notices.tsv", encoding="utf-8") as f:
        for line in list(f)[1:]:
            y, party, donor, _, status, list_name, *_ = line.rstrip("\n").split("\t")
            if status in ("ok", "annual_lower") and is_legal_entity(list_name):
                linked[root(list_name)][donor] += 1
    conflicts = {k: v for k, v in linked.items() if len(v) > 1}
    notice_link = {k: v.most_common(1)[0][0] for k, v in linked.items() if len(v) == 1 and k != next(iter(v))}
    out = {
        "_doc": "Company spelling variant -> display name. 'generated' comes from rb_names.py (same spelling key). "
                "'manual' is hand-checked against the page images (OCR errors, real spelling variants); it wins.",
        "manual": manual,
        "keep_apart": keep_apart,
        "near": dict(sorted(near.items())),
        "notice_link": dict(sorted(notice_link.items())),
        "notice_link_conflicts": {k: dict(v) for k, v in sorted(conflicts.items())},
        "generated": dict(sorted(generated.items())),
    }
    with open(TABLE, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
        f.write("\n")
    # The repository formatter (pnpm run fmt:check) puts short arrays on one line.
    try:
        subprocess.run(["npx", "oxfmt", str(TABLE)], check=True, capture_output=True, cwd=Path(__file__).parent)
    except (OSError, subprocess.CalledProcessError) as e:
        print(f"warning: could not run oxfmt on {TABLE.name}: {e}")

    # Near variants between clusters (after applying the table).
    def display(n):
        n = root(n)
        return notice_link.get(n, n)
    clusters = collections.defaultdict(list)
    for r in rows:
        clusters[display(r["name_raw"])].append(r)
    names = sorted(clusters)
    keys = {n: spelling_key(n) for n in names}
    review = []
    apart = {frozenset(p) for p in keep_apart}
    for i, a in enumerate(names):
        for b in names[i + 1:]:
            ka, kb = keys[a], keys[b]
            if abs(len(ka) - len(kb)) > 4 or ka[:3] != kb[:3]:
                continue
            ratio = difflib.SequenceMatcher(None, ka, kb).ratio()
            if ratio >= 0.9 and frozenset((a, b)) not in apart:
                review.append((round(ratio, 3), a, b))
    with open(work / "check" / "names-review.tsv", "w", encoding="utf-8", newline="") as f:
        f.write("ratio\tname_a\tn_a\tyears_a\tname_b\tn_b\tyears_b\tlocations\n")
        for ratio, a, b in sorted(review, key=lambda x: -x[0]):
            def info(n):
                rs = clusters[n]
                return str(len(rs)), ",".join(sorted({f"{r['year']}{r['party']}:{r['drucksache']}:p{r['page']}" for r in rs}))
            na, la = info(a)
            nb, lb = info(b)
            f.write(f"{ratio}\t{a}\t{na}\t\t{b}\t{nb}\t\t{la} | {lb}\n")
    print(f"legal rows {len(rows)}, spellings {len({r['name_raw'] for r in rows})}, "
          f"companies {len(clusters)}, generated variants {len(generated)}, "
          f"display names from notices {sum(1 for k in by_key if k in notice_by_key)}, "
          f"notice links {len(notice_link)}, notice link conflicts {len(conflicts)}, review pairs {len(review)}")


def load_display_name(path=TABLE):
    """Function: printed company name -> display name, from the finished rb_company_names.json."""
    t = json.loads(Path(path).read_text(encoding="utf-8"))
    manual, near, generated, link = t["manual"], t["near"], t["generated"], t["notice_link"]

    def display(n):
        n = _resolve_root(n, manual, near, generated)
        return link.get(n, n)
    return display


if __name__ == "__main__":
    main()
