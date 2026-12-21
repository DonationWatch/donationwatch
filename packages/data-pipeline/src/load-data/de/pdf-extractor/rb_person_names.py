"""Build the person name table: printed name -> one display name per person.

Usage: python -I rb_person_names.py <work_dir> <dated_dir>
Writes rb_person_names.json (hand-checked parts plus generated parts) and, in <work_dir>/check/:
  persons-names-review.tsv    near variants without enough evidence, and spelling ties (decide by the page images)
  persons-notice-links.tsv    every person cluster linked to a dated notice donor, with the evidence
  persons-homonyms.tsv        split candidates: one name, maybe two people (decide by hand, "keep_apart")
  persons-names.tsv           every final display name with its rows (for the top lists and spot checks)

Rules (issue #548, step 6.4-6.6):
- Natural persons only (rb_kind). A donor ID is a hash of the published name, so a published name is permanent.
- Display name "Given [Nobility] Surname [jun.]" from rb_person.py, without titles and mandate marks.
- Identity key: the folded tokens of the display name in any order ("Backhaus Till" = "Till Backhaus").
  Same key -> one person. Display name: the most frequent form (ties: the newest year; a tie goes to review).
- Near variants merge only with evidence: the same party and a shared postcode (not a parliament address),
  and one of: key similarity >= 0.9, the given names of one are a subset of the other's, hyphen against space.
  A tie in the number of rows is not decided here; the pair goes to review. Different given names stay apart.
- A person with dated notices gets the notice donor name exactly (as normalized by de-loader.ts), so the annual
  rows and the notices share one donor ID and the remainder calculation does not count the notices twice.
- "manual" (printed name -> display name) is hand-checked and wins. "keep_apart" splits one name into two people
  when the reports show two people (the federal state goes into the name of the person without notices).
"""

import collections
import csv
import difflib
import json
import re
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

TABLE = Path(__file__).parent / "rb_person_names.json"
ZIP_DATA = Path(__file__).parent.parent / "zip-data.ts"

# Parliament addresses: an MP uses the home address in one year and the parliament address in another,
# so these postcodes are no evidence for or against a person, and the loader must not derive a state from them.
PARLIAMENT_STREET = re.compile(r"""(
    Platz\s+der\s+Republik|Platz\s+des\s+Landtags|Hannah-Arendt-Platz\s*1\b|Düsternbrooker\s+Weg|
    Konrad-Adenauer-Str(aße|\.)\s*(3|12)\b|Max-Planck-Str(aße|\.)\s*1\b|Maximilianeum|Schlo(ss|ß)platz\s*1\s*-\s*3|
    Platz\s+der\s+Mainzer\s+Republik|Bernhard-von-Lindenau-Platz|Jürgen-Fuchs-Str|Domplatz\s*6|
    Alter\s+Markt\s*1\b|Lennéstr(aße|\.)\s*1\b|Rathausmarkt\s*1\b|Franz-Josef-Röder-Str(aße|\.)\s*7\b|
    Niederkirchnerstr|Unter\s+den\s+Linden\s*(50|71)\b|Wilhelmstr(aße|\.)\s*(60|65)\b|Dorotheenstr(aße|\.)\s*\d|
    Jakob-Kaiser-Haus|Paul-Löbe-Haus|Marie-Elisabeth-Lüders-Haus|Am\s+Markt\s*20\b
)""", re.X | re.I)
PARLIAMENT_ZIP = {"11011", "40002"}


def is_parliament(r):
    return (r.get("plz") or "") in PARLIAMENT_ZIP or bool(PARLIAMENT_STREET.search(r.get("street") or ""))


def german_zip(r):
    """The 5-digit German postcode of a row, or None (foreign, broken or a parliament address)."""
    z = (r.get("plz") or "").strip()
    return z if re.fullmatch(r"\d{5}", z) and not is_parliament(r) else None


_ZIP_RANGES = None


def zip_state(z):
    global _ZIP_RANGES
    if _ZIP_RANGES is None:
        _ZIP_RANGES = [(int(a), int(b), s) for a, b, s in re.findall(
            r"from:\s*(\d+),\s*till:\s*(\d+),\s*region:\s*\"(\w+)\"", ZIP_DATA.read_text(encoding="utf-8"))]
    n = int(z)
    return next((s for a, b, s in _ZIP_RANGES if a <= n <= b), None)


def load_table(path=TABLE):
    t = json.loads(Path(path).read_text(encoding="utf-8")) if Path(path).exists() else {}
    for k in ("section_formats", "manual", "same_key", "near", "notice_link", "generated"):
        t.setdefault(k, {})
    t.setdefault("keep_apart", [])
    t.setdefault("key_display", [])
    t.setdefault("key_apart", [])
    t.setdefault("same_person", [])
    return t


def display_key(display):
    """Identity key of a display name: folded tokens without nobility words, in any order."""
    from rb_person import NOBILITY, fold
    toks = re.sub(r"\(.*?\)", " ", display).replace(",", " ").split()
    return " ".join(sorted(fold(t) for t in toks if t.lower() not in NOBILITY))


def _merged(t, display):
    """Same-key merge, then near merge."""
    display = t["same_key"].get(display, display)
    return t["near"].get(display, display)


def _resolve(t, display, r):
    """Same-key and near merge, then notice link. A notice link is a name, or {"YYYY PARTY": name, "*": name} when the notices
    use two names for one person: a list row takes the notice name of its own party-year."""
    display = _merged(t, display)
    link = t["notice_link"].get(display, display)
    if isinstance(link, dict):
        return link.get(f"{r['year']} {r['party']}", link["*"])
    return link


def context_free_display(t, display):
    """The published name of a display name when nothing but the name is known: same-key and near merge, then
    the notice link (its "*" name). No split and no notice name of one party-year. The loader
    applies this part (donor-name-variants.json); rb_export.py writes the other rows resolved."""
    display = _merged(t, display)
    link = t["notice_link"].get(display, display)
    return link["*"] if isinstance(link, dict) else link


def _split(t, name, r):
    for e in t["keep_apart"]:
        if e["name"] != name:
            continue
        for s in e["split"]:
            m = s["match"]
            if ((not m.get("party") or r["party"] in m["party"]) and (not m.get("zip") or r.get("plz") in m["zip"])
                    and (not m.get("years") or r["year"] in m["years"])):
                return s["name"]
    return name


def base_display(t, r, sets=None):
    """Display name of a row before near merges, notice links and splits."""
    from rb_person import display_name, parse_name, section_id
    printed = r["name_raw"]
    if printed in t["manual"]:
        return t["manual"][printed]
    fmt = t["section_formats"].get(section_id(r), "")
    gen = t["generated"].get(fmt, {})
    if sets is None and printed in gen:
        return gen[printed]
    return display_name(parse_name(printed, sets, fmt or None))


def load_person_display(path=TABLE):
    """Function: cleaned person row -> published donor name, from the finished rb_person_names.json."""
    t = load_table(path)

    def display(r):
        from rb_person import section_id
        fmt = t["section_formats"].get(section_id(r), "")
        if r["name_raw"] not in t["manual"] and r["name_raw"] not in t["generated"].get(fmt, {}):
            raise SystemExit(f"rb_person_names.json: no entry for {r['name_raw']!r} ({section_id(r)}); "
                             "run rb_person_names.py")
        return _split(t, _resolve(t, base_display(t, r), r), r)
    return display


def _given_subset(a, b):
    """'Christoph Kahl' / 'Christoph Alexander Kahl': same last token, the other tokens of one are a subset."""
    ta, tb = a.split(), b.split()
    if not ta or not tb or ta[-1] != tb[-1]:
        return False
    ga, gb = set(ta[:-1]), set(tb[:-1])
    return bool(ga and gb) and ga != gb and (ga <= gb or gb <= ga)


def _two_given_names(ka, kb, sets):
    """'andrea schwarz' / 'andreas schwarz': the names differ in a given name, and both forms are common
    given names. That is no OCR error but maybe two people (spouses share a postcode)."""
    ta, tb = ka.split(), kb.split()
    da = set(ta[:-1]) - set(tb[:-1])
    db = set(tb[:-1]) - set(ta[:-1])
    return bool(da and db) and all(sets.given[t] >= 3 for t in da | db)


def main():
    if len(sys.argv) < 3:
        raise SystemExit(__doc__)
    from rb_check import load_notices, load_rows
    from rb_kind import is_legal_entity
    from rb_person import display_name, fold, name_sets, parse_name, section_id

    work, dated_dir = Path(sys.argv[1]), sys.argv[2]
    check = work / "check"
    t = load_table()
    rows = [r for r in load_rows(work) if not r["legal_entity"]]
    sets = name_sets(rows, t["section_formats"])

    # ---- generated: printed name -> display name (per section format)
    generated = collections.defaultdict(dict)
    problems = []
    for r in rows:
        if r["name_raw"] in t["manual"]:
            continue
        fmt = t["section_formats"].get(section_id(r), "")
        p = parse_name(r["name_raw"], sets, fmt or None)
        generated[fmt][r["name_raw"]] = display_name(p)
        if p["problems"]:
            problems.append((r["name_raw"], p["problems"]))
    t["generated"] = {k: dict(sorted(v.items())) for k, v in sorted(generated.items())}
    for r in rows:
        r["disp0"] = base_display(t, r)
        r["zip"] = german_zip(r)

    # ---- clusters by identity key; display = the most frequent form
    # Hand-checked: "key_apart" names are different people with one key; a "key_display" name wins in its cluster.
    own_key = {n for e in t["key_apart"] for n in e["names"]}
    chosen = {e["name"] for e in t["key_display"]}
    cluster_key = lambda d: d if d in own_key else display_key(d)
    by_key = collections.defaultdict(list)
    for r in rows:
        by_key[cluster_key(r["disp0"])].append(r)
    review = []
    key_display = {}
    for k, rs in by_key.items():
        forms = collections.Counter(r["disp0"] for r in rs)
        newest = {f: max(r["year"] for r in rs if r["disp0"] == f) for f in forms}
        best = sorted(forms, key=lambda f: (f not in chosen, -forms[f], -newest[f], f))
        key_display[k] = best[0]
        if len([f for f in forms if f in chosen]) > 1:
            raise SystemExit(f"rb_person_names.json key_display: two names for one person: {sorted(forms)}")
        if len(best) > 1 and best[0] not in chosen and forms[best[0]] == forms[best[1]]:
            review.append(("tie", best[0], best[1], "same key, same count; the newest year wins for now"))
    seen = {r["disp0"] for r in rows}
    for n in sorted((own_key | chosen) - seen):
        raise SystemExit(f"rb_person_names.json key_display / key_apart: no person {n!r}")
    for r in rows:
        r["disp1"] = key_display[cluster_key(r["disp0"])]
    t["same_key"] = dict(sorted({r["disp0"]: r["disp1"] for r in rows if r["disp0"] != r["disp1"]}.items()))

    # ---- near merges (same party and a shared postcode)
    clusters = collections.defaultdict(list)
    for r in rows:
        clusters[r["disp1"]].append(r)
    names = sorted(clusters)
    fkey = {n: " ".join(fold(x) for x in n.split()) for n in names}
    groups = collections.defaultdict(set)
    for n in names:
        for r in clusters[n]:
            if r["zip"]:
                groups[(r["party"], r["zip"])].add(n)
    parent = {n: n for n in names}

    def find(n):
        while parent[n] != n:
            n = parent[n]
        return n
    near_pairs = set()
    for g in groups.values():
        g = sorted(g)
        for i, a in enumerate(g):
            for b in g[i + 1:]:
                ka, kb = fkey[a], fkey[b]
                why = None
                if ka.replace("-", " ") == kb.replace("-", " "):
                    why = "hyphen"
                elif _given_subset(ka, kb):
                    why = "given_subset"
                elif difflib.SequenceMatcher(None, ka, kb).ratio() >= 0.9:
                    why = "similar" if not _two_given_names(ka, kb, sets) else None
                    if not why:
                        review.append(("near_given", a, b, "similar, but the given names differ (both common)"))
                if why:
                    near_pairs.add((a, b, why))
    apart = {frozenset((e["name"], o)) for e in t["keep_apart"] for o in e.get("not_same_as", [])}
    apart |= {frozenset((a, b)) for e in t["key_apart"] for a in e["names"] for b in e["names"] if a != b}
    for a, b, why in sorted(near_pairs):
        if frozenset((a, b)) in apart:
            continue
        ra, rb = find(a), find(b)
        if ra == rb:
            continue
        na, nb = len(clusters[ra]), len(clusters[rb])
        if na == nb:
            review.append(("near_tie", ra, rb, f"{why}; same party and postcode, same number of rows"))
            continue
        if na < nb:
            ra, rb = rb, ra
        parent[rb] = ra
    # Hand-checked merges (rb_person_names.json "same_person"): the form with more rows wins, then the newer one.
    newest = {n: max(r["year"] for r in clusters[n]) for n in names}
    for e in t.get("same_person", []):
        a, b = e["names"]
        for x in (a, b):
            if x not in parent:
                raise SystemExit(f"rb_person_names.json same_person: no person {x!r}")
        ra, rb = find(a), find(b)
        if ra == rb:
            continue
        size = lambda n: sum(len(clusters[m]) for m in names if find(m) == n)
        if (size(ra), newest[ra], len(ra)) < (size(rb), newest[rb], len(rb)):
            ra, rb = rb, ra
        parent[rb] = ra
    same = {frozenset(e["names"]) for e in t.get("same_person", [])}
    review = [x for x in review if frozenset((x[1], x[2])) not in same and frozenset((x[1], x[2])) not in apart]
    near = {n: find(n) for n in names if find(n) != n}
    t["near"] = dict(sorted(near.items()))
    for r in rows:
        r["disp2"] = near.get(r["disp1"], r["disp1"])

    # Other near pairs (no shared party and postcode): review by the page images.
    finals = collections.defaultdict(list)
    for r in rows:
        finals[r["disp2"]].append(r)
    fnames = sorted(finals)
    by_last = collections.defaultdict(list)
    for n in fnames:
        by_last[fold(n.split()[-1])[:4]].append(n)
    for bucket in by_last.values():
        for i, a in enumerate(bucket):
            for b in bucket[i + 1:]:
                ka, kb = " ".join(fold(x) for x in a.split()), " ".join(fold(x) for x in b.split())
                if frozenset((a, b)) in apart or find(a) == find(b):
                    continue
                if (ka.replace("-", " ") == kb.replace("-", " ") or _given_subset(ka, kb)
                        or difflib.SequenceMatcher(None, ka, kb).ratio() >= 0.9):
                    review.append(("near", a, b, "no shared party and postcode"))

    # ---- notice links
    notices = load_notices(dated_dir)
    notice_names = sorted({d for v in notices.values() for d, *_ in v if not is_legal_entity(d)})
    aliases = json.loads((Path(__file__).parent / "rb_aliases.json").read_text(encoding="utf-8"))
    by_dkey = collections.defaultdict(list)
    for n in fnames:
        by_dkey[display_key(n)].append(n)
    printed_to_final = collections.defaultdict(set)
    for r in rows:
        printed_to_final[(r["year"], r["party"], r["name_raw"])].add(r["disp2"])
    links = collections.defaultdict(lambda: collections.defaultdict(set))  # final name -> notice name -> evidence
    for nn in notice_names:
        p = parse_name(nn, None, "given_first")
        k = display_key(display_name(p))
        for n in by_dkey.get(k, []):
            links[n][nn].add("same_key")
        for a in aliases.get(nn, []):
            for (y, pa, printed), fs in printed_to_final.items():
                if printed == a:
                    for f in fs:
                        links[f][nn].add("alias")
    with open(check / "notices.tsv", encoding="utf-8") as f:
        for line in list(f)[1:]:
            y, party, donor, _, status, list_name, *_ = line.rstrip("\n").split("\t")
            if status not in ("ok", "annual_lower") or is_legal_entity(list_name) or is_legal_entity(donor):
                continue
            for fn in printed_to_final.get((int(y), party, list_name), ()):
                links[fn][donor].add(f"notice {y} {party}")
    notice_count = collections.Counter(d for v in notices.values() for d, *_ in v)
    notice_yp = collections.defaultdict(set)  # notice name -> {"YYYY PARTY"}
    for (y, pa), v in notices.items():
        for d, *_ in v:
            notice_yp[d].add(f"{y} {pa}")
    notice_link, conflicts = {}, {}
    for n, cands in sorted(links.items()):
        if len(cands) > 1:
            # The notices use two names for one person: each party-year with notices keeps its own name, other
            # rows take the most frequent notice name. A tie goes to the open questions.
            # On a tie, the name that the list itself prints wins.
            order = sorted(cands, key=lambda c: (-notice_count[c], c != n, c))
            if notice_count[order[0]] == notice_count[order[1]] and n not in order[:2]:
                conflicts[n] = order
                continue
            per = {"*": order[0]}
            for r in finals[n]:
                yp = f"{r['year']} {r['party']}"
                hits = [c for c in cands if yp in notice_yp[c]]
                if len(hits) == 1 and hits[0] != order[0]:
                    per[yp] = hits[0]
                elif len(hits) > 1:
                    conflicts[n] = order
            if n not in conflicts:
                notice_link[n] = dict(sorted(per.items()))
            continue
        nn = next(iter(cands))
        if nn != n:
            notice_link[n] = nn
    t["notice_link"] = dict(sorted(notice_link.items()))
    t["notice_link_conflicts"] = conflicts
    with open(check / "persons-notice-links.tsv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, delimiter="\t", lineterminator="\n")
        w.writerow(["list_name", "notice_name", "evidence", "printed", "parties", "years"])
        for n, cands in sorted(links.items()):
            rs = finals[n]
            for nn, ev in sorted(cands.items()):
                w.writerow([n, nn, ",".join(sorted(ev)), " | ".join(sorted({r["name_raw"] for r in rs})),
                            ",".join(sorted({r["party"] for r in rs})), ",".join(str(y) for y in sorted({r["year"] for r in rs}))])
    for r in rows:
        r["disp3"] = _split(t, _resolve({"same_key": {}, "near": {}, "notice_link": notice_link}, r["disp2"], r), r)
    split_names = {s["name"] for e in t["keep_apart"] for s in e["split"]}

    # ---- homonym candidates
    persons = collections.defaultdict(list)
    for r in rows:
        persons[r["disp3"]].append(r)
    linked_names = {v for x in notice_link.values() for v in ([x] if isinstance(x, str) else x.values())} | {n for n, c in links.items() if n in c}
    hom = []
    for n, rs in sorted(persons.items()):
        reasons = set()
        py = collections.Counter((r["year"], r["party"]) for r in rs)
        if any(c > 1 for c in py.values()):
            reasons.add("twice_in_one_list")
        zips_by_party = collections.defaultdict(set)
        states_by_party = collections.defaultdict(set)
        for r in rs:
            if r["zip"]:
                zips_by_party[r["party"]].add(r["zip"])
                states_by_party[r["party"]].add(zip_state(r["zip"]))
        parties = sorted({r["party"] for r in rs})
        if len(parties) > 1:
            zp = [zips_by_party[p] for p in parties if zips_by_party[p]]
            if len(zp) > 1 and not set.intersection(*zp):
                reasons.add("parties_without_shared_postcode")
        for p in parties:
            if len(states_by_party[p] - {None}) > 1:
                reasons.add("one_party_several_states")
        if reasons and n in split_names | {e["name"] for e in t["keep_apart"] if e["split"]}:
            reasons.add("checked_split")
        if reasons:
            def where(r):
                if r["zip"]:
                    return f"{r['zip']} {zip_state(r['zip'])}"
                return (r.get("plz") or "-") + (" (parliament)" if is_parliament(r) else "")
            detail = "; ".join(f"{r['year']} {r['party']} {where(r)} {r['amount']:.0f} [{r['name_raw']}]"
                               for r in sorted(rs, key=lambda r: (r["year"], r["party"])))
            hom.append((n, ",".join(sorted(reasons)), "notice" if n in linked_names else "", len(rs), detail))
    with open(check / "persons-homonyms.tsv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, delimiter="\t", lineterminator="\n")
        w.writerow(["name", "reasons", "notice_donor", "rows", "rows_detail"])
        w.writerows(hom)

    with open(check / "persons-names-review.tsv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, delimiter="\t", lineterminator="\n")
        w.writerow(["kind", "name_a", "name_b", "note", "rows_a", "rows_b"])
        for kind, a, b, note in sorted(set(review)):
            def info(n):
                rs = finals.get(n) or clusters.get(n) or []
                return "; ".join(sorted({f"{r['year']} {r['party']} {r.get('plz') or '-'} {r['drucksache']} p{r['page']} [{r['name_raw']}]"
                                         for r in rs}))
            w.writerow([kind, a, b, note, info(a), info(b)])
    with open(check / "persons-names.tsv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, delimiter="\t", lineterminator="\n")
        w.writerow(["name", "rows", "sum", "parties", "years", "states", "spellings"])
        for n, rs in sorted(persons.items(), key=lambda x: -sum(r["amount"] for r in x[1])):
            w.writerow([n, len(rs), round(sum(r["amount"] for r in rs), 2), ",".join(sorted({r["party"] for r in rs})),
                        ",".join(str(y) for y in sorted({r["year"] for r in rs})),
                        ",".join(sorted({zip_state(r["zip"]) for r in rs if r["zip"]} - {None})),
                        len({r["name_raw"] for r in rs})])

    out = {
        "_doc": "Person (natural person) printed name -> display name, for the annual donor lists. "
                "'section_formats', 'manual', 'key_display', 'key_apart', 'same_person' and 'keep_apart' are "
                "hand-checked; 'generated', 'same_key', 'near' and 'notice_link' are rebuilt by rb_person_names.py. "
                "Resolution: manual or generated -> same_key -> near -> notice_link -> keep_apart.",
        "section_formats": dict(sorted(t["section_formats"].items())),
        "manual": dict(sorted(t["manual"].items())),
        "key_display": t["key_display"],
        "key_apart": t["key_apart"],
        "same_person": t.get("same_person", []),
        "keep_apart": t["keep_apart"],
        "same_key": t["same_key"],
        "near": t["near"],
        "notice_link": t["notice_link"],
        "notice_link_conflicts": t["notice_link_conflicts"],
        "generated": t["generated"],
    }
    with open(TABLE, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
        f.write("\n")
    try:
        subprocess.run(["npx", "oxfmt", str(TABLE)], check=True, capture_output=True, cwd=Path(__file__).parent)
    except (OSError, subprocess.CalledProcessError) as e:
        print(f"warning: could not run oxfmt on {TABLE.name}: {e}")
    print(f"person rows {len(rows)}, spellings {len({r['name_raw'] for r in rows})}, keys {len(by_key)}, "
          f"near merges {len(near)}, persons {len(persons)}, notice links {len(notice_link)} "
          f"(linked persons {len(links)}), conflicts {len(conflicts)}, review {len(set(review))}, "
          f"homonym candidates {len(hom)}, parse problems {len(problems)}")
    for n, p in problems:
        print("  parse problem:", n, p)


if __name__ == "__main__":
    main()
