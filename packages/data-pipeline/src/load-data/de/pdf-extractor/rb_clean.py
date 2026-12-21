"""Clean parsed rows: strip known noise from names, apply hand-checked corrections, add the donor kind.

Used by rb_check.load_rows, so all later steps see the cleaned rows.
Noise rules are generic text patterns (page heads, column headers, footnote marks).
Row-specific fixes live in rb_corrections.json; each was checked against the page image.
"""

import json
import re
from pathlib import Path

from rb_kind import is_legal_entity

NOISE = [
    # Page head glued to the first name of a page: "Erläuterungsteil Daimler AG", "(§ 25 Abs. 3 PartG) Sydslesvig…"
    re.compile(r"^\s*Erläuterungsteil\s+"),
    re.compile(r"^\s*\((s|§)\s*25\s*Abs\.\s*3\s*PartG\)\s*"),
    # Address part of the Danish ministry: "Sydslesvigudvalget/Undervisningsministeriet, Fredriksholmskanal 25,"
    re.compile(r",\s*Fredriksholmskanal\s+\d+\s*,?\s*$"),
    # Running page head glued to the first name of a page: "CSU (Erläuterungen , Spenden – Forts. –) Becker, …"
    re.compile(r"^\s*[A-ZÄÖÜ/ ]{2,12}\s*\(Erläuterungen\s*,?\s*Spenden\s*[–-]\s*Forts\.?\s*[–-]?\)\s*"),
    # Column header glued to the first row: "Name, Vorname / Firma Dr. Albers, Carsten"
    re.compile(r"^\s*Name,\s*Vorname\s*/\s*Firma\s+"),
    # Footnote mark and text: "Bunge, Dr. Stephan * Nachträgliche Korrektur der Angabe der Anschriften."
    re.compile(r"\s*\*\s*Nachträgliche Korrektur der Angabe der Anschrift(en)?\.?\s*$"),
]


# A street with a house number inside the name, when the street field is empty (name and address in one column).
# "Rhenaniastr. 130", "Max-Joseph-Str. 5", "Mainzer Landstraße 55", "Uerdinger Straße 58-62".
# Only an adjective ending in "-er" may come before the street word, so "Metall-" or "KG" stay in the name.
STREET_IN_NAME = re.compile(r"\s*\b(?:[A-ZÄÖÜ]\w*er\s)?(?:[A-ZÄÖÜ][\w-]*?(?:straße|strasse|str\.)|(?:Straße|Str\.))\s*"
                            r"\d+[a-z]?(?:\s*-\s*\d+[a-z]?)?\b", re.I)


# A parliament address after a person's name ("in der Beek, Olaf* Platz der Republik 1": Bundestag;
# "Täck, Ulrike Prof. Dr.Düsternbrooker Weg 70": Landtag Schleswig-Holstein).
PARLIAMENT_IN_NAME = re.compile(r"\s*(?<![\w-])(?:Platz der Republik|Düsternbrooker Weg)\s*\d+\w?\s*$")


def clean_name(name):
    name = name or ""
    for rx in NOISE:
        name = rx.sub("", name)
    # A trailing comma is punctuation of the report layout ("Daimler AG,").
    name = re.sub(r"\s*,\s*$", "", name)
    return re.sub(r"\s{2,}", " ", name).strip()


def move_street(r):
    """Move a street out of the name into the empty street field."""
    m = PARLIAMENT_IN_NAME.search(r["name_raw"])
    if m and m.start() > 0:
        r["street"] = (r.get("street") or "").strip() or m.group(0).strip()
        r["name_raw"] = r["name_raw"][:m.start()].strip()
        r["flags"] = list(r.get("flags", [])) + ["street_moved_from_name"]
    if (r.get("street") or "").strip():
        return
    m = STREET_IN_NAME.search(r["name_raw"])
    if m and m.start() > 0:
        r["street"] = m.group(0).strip()
        r["name_raw"] = re.sub(r"\s{2,}", " ", r["name_raw"][:m.start()] + " " + r["name_raw"][m.end():]).strip()
        r["flags"] = list(r.get("flags", [])) + ["street_moved_from_name"]


def _matches(r, m):
    if r["drucksache"] != m["drucksache"] or r["page"] != m["page"] or abs(r["amount"] - m["amount"]) > 0.005:
        return False
    if "name_raw" in m and r["name_raw"] != m["name_raw"]:
        return False
    if "name_prefix" in m and not r["name_raw"].startswith(m["name_prefix"]):
        return False
    return True


def apply_corrections(rows, path=None):
    path = path or Path(__file__).parent / "rb_corrections.json"
    corrections = json.loads(Path(path).read_text(encoding="utf-8"))["corrections"]
    drop = set()
    for c in corrections:
        # This file is public and the published data has no street.
        if "street" in c.get("set", {}) or "street" in c.get("row", {}):
            raise SystemExit(f"rb_corrections.json: remove the street from {c.get('match') or c.get('row')}")
        if c["action"] == "add":
            rows.append({**c["row"], "flags": ["added_by_hand"], "correction": c["reason"]})
            continue
        hits = [i for i, r in enumerate(rows) if _matches(r, c["match"])]
        if len(hits) != 1:
            raise SystemExit(f"rb_corrections.json: {len(hits)} rows match {c['match']}")
        r = rows[hits[0]]
        if c["action"] == "drop":
            drop.add(hits[0])
        else:
            r.update(c.get("set", {}))
            r["correction"] = c["reason"]
            r["flags"] = list(r.get("flags", [])) + [f"corrected_by_hand:{c['action']}"]
    return [r for i, r in enumerate(rows) if i not in drop]


def clean_rows(rows):
    for r in rows:
        r["name_raw"] = clean_name(r["name_raw"])
        move_street(r)
    rows = apply_corrections(rows)
    for r in rows:
        r["legal_entity"] = is_legal_entity(r["name_raw"])
    return rows
