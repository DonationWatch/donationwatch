"""Export the cleaned annual lists (§ 25 Abs. 3 PartG) as loader input files.

Usage: python -I rb_export.py <work_dir>
Writes ../.donations-cache/annual-list-<year>.json (committed, read by de-loader.ts).

Phase 1 (decision 2026-12-20): only legal entities. A legal entity cannot be a party member,
so its annual total is donations only. Natural persons follow in phase 2.
No street is written. The loader derives the federal state from the postcode (German addresses only).
"""

import json
import re
import sys
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from rb_check import load_rows  # noqa: E402
from rb_names import load_display_name  # noqa: E402

OUT_DIR = Path(__file__).parent.parent / ".donations-cache"
FOREIGN = [
    (re.compile(r"^DK-|København|Dänemark"), "DK"),
    (re.compile(r"^A-|Österreich|\bWien\b"), "AT"),
    (re.compile(r"^CH-|Schweiz"), "CH"),
    (re.compile(r"^NL-|\bNL\b|Niederlande"), "NL"),
    (re.compile(r"\(UK\)|London|England"), "UK"),
]


def country(r):
    text = f"{r.get('plz') or ''} {r.get('city') or ''}"
    for rx, code in FOREIGN:
        if rx.search(text):
            return code
    return "DE"


def main():
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    work = Path(sys.argv[1])
    display = load_display_name()
    rows = load_rows(work)
    parties = defaultdict(set)
    for r in rows:
        parties[r["year"]].add(r["party"])
    out = defaultdict(list)
    for r in rows:
        if not r["legal_entity"]:
            continue
        # Some Bundestag notice names (a display-name source) contain soft hyphens,
        # which stop the de-loader name rules from matching.
        name = display(r["name_raw"]).replace("\u00ad", "")
        c = country(r)
        row = {
            "party": r["party"],
            "name": name,
            **({"printedName": r["name_raw"]} if r["name_raw"] != name else {}),
            "amount": round(r["amount"], 2),
            "country": c,
            **({"zip": r["plz"]} if c == "DE" and re.fullmatch(r"\d{5}", r.get("plz") or "") else {}),
            "drucksache": r["drucksache"],
            "page": r["page"],
            **({"correction": r["correction"]} if r.get("correction") else {}),
        }
        out[r["year"]].append(row)
    OUT_DIR.mkdir(exist_ok=True)
    for year in sorted(parties):
        rs = sorted(out[year], key=lambda x: (x["party"], x["name"], x["amount"], x["page"]))
        doc = {
            "_doc": "Annual donor lists (§ 25 Abs. 3 PartG) from the Rechenschaftsberichte, extracted with PaddleOCR "
                    "by pdf-extractor/. Legal entities only. 'name' is the display name "
                    "(rb_company_names.json); 'printedName' is the spelling in the report when it differs. "
                    "'parties' lists every party with a parsed list in this year.",
            "year": year,
            "parties": sorted(parties[year]),
            "rows": rs,
        }
        path = OUT_DIR / f"annual-list-{year}.json"
        with open(path, "w", encoding="utf-8") as f:
            json.dump(doc, f, ensure_ascii=False, indent=1)
            f.write("\n")
        print(f"{path.name}: {len(rs)} rows, {sum(x['amount'] for x in rs):,.0f} EUR, parties {len(parties[year])}")


if __name__ == "__main__":
    main()
