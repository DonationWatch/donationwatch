"""Quality checks for the parsed donor lists, and the LobbyControl comparison.

Usage: python -I rb_check.py <work_dir> <dated_by_year_dir>
  <dated_by_year_dir>: apps/web/public/data/germany/donations/by-year (the dated >35k/50k notices)
  <work_dir>/lobbycontrol/lc-<year>.json: LobbyControl rows (comparison only, never copied into our data)

Writes to <work_dir>/check/:
  sections.tsv      one line per list section: rows, flags, layout, sum
  notices.tsv       every dated notice against the annual list of its party
  lc_compare.tsv    every report row against LobbyControl
  lc_findings.tsv   rows where LobbyControl most likely differs from the report, with the reason
"""

import csv
import difflib
import json
import re
import sys
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

TITLES = re.compile(r"\b(dr|prof|dipl|ing|h\s?c|mdb|mdl|mdep|herr|frau|phil|med|rer|nat|jur)\b\.?", re.I)
LEGAL = re.compile(r"\b(gmbh|ag|se|kg|co|mbh|ohg|e\s?v|ev|kgaa|und|aktiengesellschaft|kommanditgesellschaft)\b", re.I)

# Header labels and LobbyControl party names -> DonationWatch party codes (de-loader.ts).
PARTY_RULES = [
    (r"GR(Ü|UE)NE|BÜNDNIS 90", "GRUENE"), (r"\bCSU\b|CHRISTLICH-SOZIALE", "CSU"),
    (r"\bCDU\b|CHRISTLICH DEMOKRATISCHE", "CDU"), (r"\bSPD\b|SOZIALDEMOKRATISCHE", "SPD"),
    (r"\bFDP\b|FREIE DEMOKRATISCHE", "FDP"), (r"LINKE|\bPDS\b", "LINKE"), (r"\bAFD\b|ALTERNATIVE FÜR", "AFD"),
    (r"\bSSW\b|SÜDSCHLESWIG", "SSW"), (r"\bBSW\b|SAHRA WAGENKNECHT", "BSW"),
    (r"BVB.*FREIE W", "BVB_FW"), (r"FREIE W(Ä|AE)HLER", "FREIEWAEHLER"), (r"\bVOLT\b", "VOLT"),
    (r"DIE ?BASIS|BASISDEMOKRATISCHE", "BASIS"), (r"\bÖDP\b|ÖKOLOGISCH-DEMOKRATISCHE", "OEDP"),
    (r"PARTEI FÜR ARBEIT.*|DIE PARTEI\b|^PARTEI$", "PARTEI"), (r"PIRATEN", "PIRATEN"),
    (r"TODENH", "TODENHOEFER"), (r"WERTEUNION", "WU"), (r"\bMLPD\b|MARXISTISCH-LENIN", "MLPD"),
    (r"\bNPD\b|NATIONALDEMOKRATISCHE|DIE HEIMAT", "NPD"), (r"\bDKP\b|DEUTSCHE KOMMUNISTISCHE", "DKP"),
    (r"BAYERNPARTEI|^BP$", "BP"), (r"FREIE SACHSEN", "FREIESACHSEN"), (r"FAMILIE", "FAMILIE"),
    (r"TIERSCHUTZ", "TIERSCHUTZ"), (r"\bLKR\b|LIBERAL-KONSERVATIVE", "LKR"), (r"BÜSO|BÜRGERRECHTSBEWEGUNG SOLI", "BUESO"),
    (r"BÜNDNIS DEUTSCHLAND", "BD"), (r"\bPRO NRW\b", "PRONRW"), (r"VERJÜNGUNGSFORSCHUNG", "VERJUENGUNG"),
]


sys.path.insert(0, str(Path(__file__).parent))
from rb_clean import clean_rows  # noqa: E402


def party_code(label):
    up = (label or "").upper().strip()
    for pat, code in PARTY_RULES:
        if re.search(pat, up):
            return code
    return "OTHER:" + up


def key(name):
    n = re.sub(r"(\w)- (\w)", r"\1-\2", (name or "").lower())  # line-break hyphen "Elektro- Industrie"
    n = n.replace("nordrhein-westfalen", "nrw")
    n = unicodedata.normalize("NFKD", n)
    n = "".join(ch for ch in n if not unicodedata.combining(ch)).replace("ß", "ss")
    n = TITLES.sub(" ", n)
    n = LEGAL.sub(" ", re.sub(r"[^a-z0-9 ]", " ", n))
    return " ".join(sorted(n.split()))


def sim(a, b):
    ta, tb = set(a.split()), set(b.split())
    if ta and tb and (ta <= tb or tb <= ta):
        small = ta if len(ta) <= len(tb) else tb
        # "marquardt" in "marquardt": one distinctive word is enough for companies.
        if len(small) >= 2 or len(next(iter(small))) >= 6:
            return 1.0
    return difflib.SequenceMatcher(None, a, b).ratio()


def ds_order(ds):
    wp, num = ds.split("/")
    return int(wp), int(num)


COMPANY = re.compile(r"\b(GmbH|AG|KG|SE|e\.\s?V|mbH|OHG|GbR|Verband|Holding|Gruppe|Bank|Stiftung|Partei|Union|Verein)\b", re.I)


def other_person(ours, theirs):
    """True if both names are persons ("Surname, First") and the surnames clearly differ."""
    if COMPANY.search(ours) or COMPANY.search(theirs) or "," not in ours or "," not in theirs:
        return False
    a, b = key(ours.split(",")[0]), key(theirs.split(",")[0])
    return difflib.SequenceMatcher(None, a, b).ratio() < 0.6


def load_rows(work):
    """Rows of all parsed reports. A newer Drucksache with the same year and party list
    (a corrected or re-submitted report) replaces the older one."""
    rows = []
    for p in sorted((work / "parsed").glob("*.json")):
        for r in json.loads(p.read_text(encoding="utf-8")):
            r["party"] = party_code(r["party_label"])
            r["k"] = key(r["name_raw"])
            rows.append(r)
    docs = defaultdict(set)
    for r in rows:
        docs[(r["year"], r["party"])].add(r["drucksache"])
    newest = {k: max(v, key=ds_order) for k, v in docs.items()}
    superseded = [r for r in rows if r["drucksache"] != newest[(r["year"], r["party"])]]
    (work / "check").mkdir(parents=True, exist_ok=True)
    with open(work / "check" / "superseded.tsv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, delimiter="\t", lineterminator="\n")
        w.writerow(["year", "party", "old_drucksache", "new_drucksache", "rows"])
        cnt = defaultdict(int)
        for r in superseded:
            cnt[(r["year"], r["party"], r["drucksache"])] += 1
        for (y, pa, ds), n in sorted(cnt.items()):
            w.writerow([y, pa, ds, newest[(y, pa)], n])
    rows = clean_rows([r for r in rows if r["drucksache"] == newest[(r["year"], r["party"])]])
    for r in rows:
        r["k"] = key(r["name_raw"])
    return rows


def load_notices(dated_dir):
    out = defaultdict(list)  # (year, party) -> [(donor, key, date, amount)]
    for p in sorted(Path(dated_dir).glob("*.json")):
        d = json.loads(p.read_text(encoding="utf-8"))
        for x in d["donations"]:
            if len(x["1"]) <= 4:
                # A year-only row is an annual-list remainder from this pipeline, not a dated notice.
                continue
            donor = d["donors"][x["7"]][0]
            out[(int(x["1"][:4]), x["5"])].append((donor, key(donor), x["1"], x["4"]))
    return out


def main():
    if len(sys.argv) < 3:
        raise SystemExit(__doc__)
    work, dated_dir = Path(sys.argv[1]), sys.argv[2]
    aliases = json.loads((Path(__file__).parent / "rb_aliases.json").read_text(encoding="utf-8"))
    check = work / "check"
    check.mkdir(exist_ok=True)
    rows = load_rows(work)
    notices = load_notices(dated_dir)
    by_yp = defaultdict(list)
    for r in rows:
        by_yp[(r["year"], r["party"])].append(r)

    # ---- sections
    sec = defaultdict(list)
    for r in rows:
        sec[(r["year"], r["drucksache"], r["party_label"], r["section"])].append(r)
    with open(check / "sections.tsv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, delimiter="\t", lineterminator="\n")
        w.writerow(["year", "drucksache", "party_label", "party", "pages", "rows", "flagged", "severe",
                    "layout", "sum"])
        for (y, ds, label, s), rs in sorted(sec.items()):
            severe = sum(1 for r in rs if any(x.startswith(("amount_boxes", "no_name", "semicolon", "address_in",
                                                              "no_postcode", "no_address")) for x in r["flags"]))
            w.writerow([y, ds, label, party_code(label), f"{min(r['page'] for r in rs)}-{max(r['page'] for r in rs)}",
                        len(rs), sum(1 for r in rs if r["flags"]), severe, f"{rs[0]['layout']}/{rs[0]['mode']}",
                        round(sum(r["amount"] for r in rs), 2)])

    # ---- notices: every dated notice must be in the annual list (same year and party)
    n_stats = Counter()
    notice_sum = defaultdict(float)  # (year, party, row id) -> sum of matched notices
    with open(check / "notices.tsv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, delimiter="\t", lineterminator="\n")
        w.writerow(["year", "party", "donor", "dated_sum", "status", "list_name", "list_amount", "page"])
        for (y, party), items in sorted(notices.items()):
            if not by_yp.get((y, party)):
                n_stats["party_not_parsed"] += len(items)
                continue
            per_donor = defaultdict(list)
            for donor, k, date, amt in items:
                per_donor[(donor, k)].append((date, amt))
            for (donor, k), its in per_donor.items():
                total = sum(a for _, a in its)
                alias_keys = [key(a) for a in aliases.get(donor, [])]
                cands = sorted(((max([sim(k, r["k"])] + [1.0 for ak in alias_keys if ak == r["k"]]), r)
                                for r in by_yp[(y, party)]),
                               key=lambda t: (-t[0], -difflib.SequenceMatcher(None, k, t[1]["k"]).ratio()))
                s, r = cands[0]
                if s < 0.85:
                    n_stats["missing"] += 1
                    w.writerow([y, party, donor, total, "missing", r["name_raw"], r["amount"], r["page"]])
                    continue
                notice_sum[(y, party, id(r))] += total
                status = "ok" if r["amount"] + 0.5 >= total else "annual_lower"
                n_stats[status] += 1
                w.writerow([y, party, donor, total, status, r["name_raw"], r["amount"], r["page"]])

    # ---- LobbyControl
    lc_rows = defaultdict(list)
    for p in sorted((work / "lobbycontrol").glob("lc-*.json")):
        for x in json.loads(p.read_text(encoding="utf-8")):
            x["party"] = party_code(x["donatee"])
            x["k"] = key(x["donator"])
            lc_rows[(x["year"], x["party"])].append(x)
    cmp_rows, findings = [], []
    c_stats = Counter()
    for (y, party), ours in sorted(by_yp.items()):
        theirs = lc_rows.get((y, party), [])
        if not theirs:
            c_stats["party_year_not_in_lc"] += len(ours)
            continue
        used, match = set(), {}
        for r in ours:  # pass 1: same name key
            x = next((x for x in theirs if x["id"] not in used and x["k"] == r["k"]), None)
            if x:
                used.add(x["id"])
                match[id(r)] = (1.0, x)
        for r in ours:  # pass 2: similar names
            if id(r) in match:
                continue
            cands = sorted(((sim(r["k"], x["k"]), x) for x in theirs if x["id"] not in used), key=lambda t: -t[0])
            if cands and cands[0][0] >= 0.85:
                used.add(cands[0][1]["id"])
                match[id(r)] = cands[0]
        for r in ours:  # pass 3: same whole-euro amount, unique on both sides -> spelling differs
            if id(r) in match:
                continue
            same = [x for x in theirs if x["id"] not in used and abs(int(r["amount"]) - x["amount"]) <= 1]
            mine = [o for o in ours if id(o) not in match and abs(int(o["amount"]) - int(r["amount"])) <= 1]
            if len(same) == 1 and len(mine) == 1:
                used.add(same[0]["id"])
                match[id(r)] = (sim(r["k"], same[0]["k"]), same[0])
        # Order of rows within each report section, to detect shifted amounts.
        order = defaultdict(list)
        for r in ours:
            order[(r["drucksache"], r["section"])].append(r)
        neighbours = {}
        for seq in order.values():
            for i, r in enumerate(seq):
                neighbours[id(r)] = [seq[j]["amount"] for j in (i - 1, i + 1) if 0 <= j < len(seq)]
        for r in ours:
            ns = notice_sum.get((y, party, id(r)))
            if id(r) not in match:
                cat = "lc_missing_over_35k_no_notice" if r["amount"] > 35000 and not ns else "lc_missing"
                c_stats[cat] += 1
                cmp_rows.append([y, party, r["drucksache"], r["page"], r["name_raw"], r["amount"], "", "", "", cat])
                findings.append([y, party, r["drucksache"], r["page"], r["name_raw"], r["amount"], "", "", "", cat,
                                 "annual total above 35,000 EUR without a dated notice; not in LobbyControl"
                                 if cat == "lc_missing_over_35k_no_notice" else "report row not in LobbyControl"])
                continue
            s, x = match[id(r)]
            a, b = r["amount"], x["amount"]
            if abs(a - b) < 1:
                cat = "same"
            elif ns is not None and abs(ns - b) < 1:
                cat = "lc_uses_notice_sum"
            elif any(abs(n - b) < 1 for n in neighbours.get(id(r), [])):
                cat = "lc_shifted"
            else:
                cat = "amount_differs"
            if cat == "same" and s < 1.0 and r["k"] != x["k"]:
                ratio = difflib.SequenceMatcher(None, r["k"], x["k"]).ratio()
                cat = "name_wrong" if (ratio < 0.75 and sim(r["k"], x["k"]) < 1.0
                                       and other_person(r["name_raw"], x["donator"])) else "name_spelling"
            c_stats[cat] += 1
            cmp_rows.append([y, party, r["drucksache"], r["page"], r["name_raw"], a, x["id"], x["donator"], b, cat])
            if cat in ("lc_shifted", "amount_differs", "name_wrong"):
                reason = {"lc_shifted": "LobbyControl has the amount of the row above or below in the report",
                          "amount_differs": "amount differs from the report (verify in the image)",
                          "name_wrong": "LobbyControl has another name for this row (verify in the image)"}[cat]
                findings.append([y, party, r["drucksache"], r["page"], r["name_raw"], a, x["id"], x["donator"], b,
                                 cat, reason])
        for x in theirs:
            if x["id"] not in used:
                c_stats["only_lc"] += 1
                cmp_rows.append([y, party, "", "", "", "", x["id"], x["donator"], x["amount"], "only_lc"])
    head = ["year", "party", "drucksache", "page", "report_name", "report_amount", "lc_id", "lc_name", "lc_amount",
            "category"]
    for name, data, cols in (("lc_compare.tsv", cmp_rows, head), ("lc_findings.tsv", findings, head + ["reason"])):
        with open(check / name, "w", newline="", encoding="utf-8") as f:
            w = csv.writer(f, delimiter="\t", lineterminator="\n")
            w.writerow(cols)
            w.writerows(data)
    print("rows:", len(rows), "years:", sorted({r["year"] for r in rows}))
    print("notices:", dict(n_stats))
    print("lobbycontrol:", dict(c_stats))
    by_year = Counter((r["year"]) for r in rows)
    print("rows per year:", dict(sorted(by_year.items())))


if __name__ == "__main__":
    main()
