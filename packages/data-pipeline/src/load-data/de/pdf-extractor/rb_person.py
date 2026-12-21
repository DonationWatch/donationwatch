"""Parse a printed person name of the annual donor lists into its parts.

Usage: python -I rb_person.py --selftest
       python -I rb_person.py <work_dir>   writes <work_dir>/check/persons-parse-review.tsv

parse_name(printed) -> {surname, given, particles, nobility, titles, marks, suffix, notes, problems, format}
  surname    surname with its particles ("von Storch", "in der Beek", "Schack von Wittenau")
  given      given names ("Christoph Alexander")
  particles  the particles of the surname ("von", "in der")
  nobility   a nobility word that is part of the name ("Graf", "Freiherr")
  titles     academic and other titles, not published ("Dr.", "Prof.", "Dr. h.c.")
  marks      mandate marks, not published ("MdB")
  suffix     "jun." or "sen." (it can tell a father and a son apart, so it stays in the name)
  problems   reasons why the parse is not sure; such a name needs a decision by hand
display_name(parts) -> "Given [Nobility] Surname [suffix]": "Albert Fürst von Thurn und Taxis", "Till Backhaus".
identity_key(parts) -> folded, sorted tokens of given names and surname, so the token order does not matter.

Names without a comma can be "Given Surname" or "Surname Given". The order comes from the given-name and
surname sets of the comma rows (NameSets). If the sets do not decide, the name has the problem "order_unsure";
a section format decided by hand (rb_person_names.json "section_formats") then gives the order:
"surname_first" or "given_first" for names without a comma, "given_comma" for a section that prints
"Given, Surname" (a "Vorname" column before the "Name" column).
"""

import csv
import re
import sys
import unicodedata
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

TITLE = re.compile(r"""(?<![\w-])(?:
    Prof(?:essor)?\.?\s?E\.\s?H\.?,?|Senator(?:\s?E\.\s?h\.)*|Bundespräsident\s+a\.\s?D\.|
    E\.\s?[hH]\.(?:\s?E\.\s?h\.)*|h\.\s?c\.(?:\s?mult\.)?|
    Dr\.?\s?-?\s?Ing\b\.?(?:\s?habil\.)?|Dipl\.?\s?-?\s?(?:Ing|Kfm|Kffr|Volksw|Betriebsw|Psych|Inf|Phys|Chem|Biol)\.?|
    Dipl\.(?=\s)|Dr\.(?:\s?(?:rer\.?\s?(?:nat|pol|oec|soc)|med(?:\.\s?dent)?|phil|jur|oec|theol|vet|dent)\b\.?)*|
    Prof(?:essor)?\b\.?(?:\s?h\.\s?c\.)?|habil\.|mult\.|jur\.|med\.|phil\.|Ing\.(?=\s|,|$)|Kfm\.
)""", re.X)
MARK = re.compile(r"(?<![\w-])(MdB|MdL|MdEP|MdA|MdHB|MdBB|MdBü|MdS)\b\.?(?:\s?a\.\s?D\.)?")
SUFFIX = re.compile(r"(?<![\w-])(jun|jr|junior|sen|senior)\b\.?")
CO = re.compile(r"\s*\bc/o\b.*$", re.I)
NOBILITY = {"graf", "gräfin", "freiherr", "freifrau", "freiin", "frhr.", "fürst", "fürstin", "prinz", "prinzessin",
            "baron", "baronin", "herzog", "herzogin", "erbprinz", "erbgraf", "ritter", "edler", "edle"}
PARTICLES = {"von", "vom", "v.", "zu", "zum", "zur", "und", "der", "den", "dem", "van", "de", "da", "di", "del",
             "della", "dos", "das", "do", "la", "le", "du", "des", "ten", "ter", "op", "in", "auf", "y"}
# Lowercase name parts that are not particles ("Bernard große Broermann").
LOWER_NAME_PARTS = {"große", "groß", "gen."}
# A particle can start a surname; "der", "den", "und" only follow another particle.
LEAD_PARTICLES = {"von", "vom", "v.", "zu", "zum", "zur", "van", "de", "da", "di", "del", "della", "dos", "das",
                  "do", "la", "le", "du", "des", "ten", "ter", "op", "in", "auf"}


def fold(s):
    s = unicodedata.normalize("NFKD", (s or "").lower()).replace("ß", "ss")
    return "".join(ch for ch in s if not unicodedata.combining(ch))


def _tokens(s):
    return [t for t in re.split(r"\s+", s.strip()) if t]


class NameSets:
    """Given names and surnames of the comma rows ("Surname, Given"), with counts."""

    def __init__(self, printed_names=()):
        self.given, self.surname = Counter(), Counter()
        for n in printed_names:
            p = parse_name(n)
            if p["format"] != "comma" or p["problems"]:
                continue
            for t in _tokens(p["given"]):
                self.given[fold(t)] += 1
            for t in _tokens(p["surname"]):
                if t.lower() not in PARTICLES:
                    self.surname[fold(t)] += 1

    def is_given(self, t):
        g, s = self.given[fold(t)], self.surname[fold(t)]
        return g > 0 and g >= 3 * s

    def is_surname(self, t):
        g, s = self.given[fold(t)], self.surname[fold(t)]
        return s > 0 and s >= 3 * g


def _strip(name, out):
    """Remove c/o, titles, marks, suffix, star and digits. Returns the rest."""
    s = name or ""
    if CO.search(s):
        out["notes"].append("c/o")
        s = CO.sub("", s)
    s = re.sub(r"(Dr|Prof)\.(?=[A-ZÄÖÜ][a-zäöü])", r"\1. ", s)  # "Dr.Carsten"
    if re.search(r"\(.*\)", s):
        out["problems"].append("parenthesis")
        s = re.sub(r"\(.*?\)", " ", s)
    for m in TITLE.finditer(s):
        out["titles"].append(re.sub(r"\s+", " ", m.group(0).strip(" ,")))
    s = TITLE.sub(" ", s)
    for m in MARK.finditer(s):
        out["marks"].append(m.group(1))
    s = MARK.sub(" ", s)
    m = SUFFIX.search(s)
    if m:
        out["suffix"] = "jun." if m.group(1).lower().startswith("j") else "sen."
        s = SUFFIX.sub(" ", s)
    if "*" in s:
        out["notes"].append("star")
        s = s.replace("*", " ")
    if re.search(r"(?<![\w-])\d+(?![\w-])", s):
        out["problems"].append("digits")
        s = re.sub(r"(?<![\w-])\d+(?![\w-])", " ", s)
    if re.search(r"[;:/&+\"]", s):
        out["problems"].append("punctuation")
        s = re.sub(r"[;:/&+\"]", " ", s)
    # "Hollweg. Uwe": OCR read the comma as a period.
    m = re.match(r"^\s*([A-ZÄÖÜ][\w-]{2,})\.\s+([A-ZÄÖÜ].*)$", s)
    if m and "," not in s:
        out["notes"].append("period_as_comma")
        s = f"{m.group(1)}, {m.group(2)}"
    s = re.sub(r"\s*,\s*", ", ", s)
    s = re.sub(r"(,\s*)+", ", ", s).strip(" ,")
    return re.sub(r"\s{2,}", " ", s)


def _split_surname_part(tokens, out):
    """Surname part of a comma name: leading nobility word and particles stay with the surname."""
    toks = list(tokens)
    nobility = []
    # "Graf Schack von Wittenau", "Freiherr von Freyberg": a nobility word before more name tokens.
    while len(toks) >= 2 and toks[0].lower() in NOBILITY:
        nobility.append(toks.pop(0))
    return toks, nobility


def _split_given_part(tokens, out):
    """Given part of a comma name: nobility words and trailing particles move to the surname."""
    toks = list(tokens)
    trailing = []
    while toks and toks[-1].lower() in PARTICLES and len(toks) > 1:
        trailing.insert(0, toks.pop())
    if trailing and trailing[0].lower() not in LEAD_PARTICLES:
        out["problems"].append("particles")
    nobility = []
    if len(toks) >= 2:
        nobility = [t for t in toks if t.lower() in NOBILITY]
        toks = [t for t in toks if t.lower() not in NOBILITY]
    return toks, trailing, nobility


def _particles_of(surname_tokens):
    lead = []
    for t in surname_tokens:
        if t.lower() in PARTICLES and (lead or t.lower() in LEAD_PARTICLES):
            lead.append(t)
        else:
            break
    return lead


def _normalize_particle(t):
    return "von" if t == "v." else t


def parse_name(printed, sets=None, section_format=None):
    out = {"printed": printed, "surname": "", "given": "", "particles": "", "nobility": "", "titles": [],
           "marks": [], "suffix": "", "notes": [], "problems": [], "format": ""}
    s = _strip(printed, out)
    if not s:
        out["problems"].append("empty")
        return out
    segs = [x.strip() for x in s.split(",") if x.strip()]
    if len(segs) > 2:
        # "Guttenberg, Freiherr zu, Karl-Theodor": a middle part with only nobility words and particles.
        mid = [x for x in segs[1:-1] if all(t.lower() in NOBILITY | PARTICLES for t in _tokens(x))]
        if len(mid) == len(segs) - 2:
            segs = [segs[0], " ".join([segs[-1]] + mid)]
        else:
            out["problems"].append("commas")
            segs = [segs[0], " ".join(segs[1:])]
    if len(segs) == 2 and section_format == "given_comma":
        # MLPD and BSW lists with a "Vorname" column before the "Name" column: "Thomas, Stanger".
        segs = [segs[1], segs[0]]
    if len(segs) == 2:
        out["format"] = "comma"
        sur, nob1 = _split_surname_part(_tokens(segs[0]), out)
        given, trailing, nob2 = _split_given_part(_tokens(segs[1]), out)
        sur = trailing + sur
        nobility = nob1 + nob2
    else:
        toks = _tokens(segs[0])
        if re.search(r"\bund\b", segs[0]) and not re.search(r"\bvon und zu\b|\bThurn und Taxis\b", segs[0]):
            # "Conrad und Dorit von Pentz": two persons in one row; keep the printed order.
            out["format"] = "two_persons"
            out["notes"].append("two_persons")
            out["given"], out["surname"] = "", " ".join(toks)
            _finish(out)
            return out
        sur, given, nobility, fmt = _order_no_comma(toks, sets, section_format, out)
        out["format"] = fmt
    sur = [_normalize_particle(t) for t in sur]
    out["surname"] = " ".join(sur)
    out["given"] = " ".join(given)
    out["particles"] = " ".join(_particles_of(sur))
    out["nobility"] = " ".join(nobility)
    if not given:
        out["problems"].append("no_given_name")
    if not [t for t in sur if t.lower() not in PARTICLES]:
        out["problems"].append("no_surname")
    _finish(out)
    if sets and out["format"] == "comma" and not out["problems"] and section_format != "given_comma":
        # "Thomas, Stanger": a given name before the comma and a surname after it.
        g, sn = _tokens(out["given"]), [t for t in sur if t.lower() not in PARTICLES]
        if (len(g) == 1 and len(sn) == 1 and sets.is_given(sn[0]) and not sets.is_given(g[0])
                and sets.is_surname(g[0])):
            out["problems"].append("comma_swapped")
    return out


def _order_no_comma(toks, sets, section_format, out):
    """Order of a name without a comma. Returns surname, given, nobility, format."""
    nobility = [t for t in toks if t.lower() in NOBILITY and len(toks) > 2]
    toks = [t for t in toks if t not in nobility]
    if len(toks) < 2:
        out["problems"].append("single_token")
        return toks, [], nobility, "single"
    # "von Seidlein Maria-Theresia", "in der Beek Olaf": a leading particle starts the surname.
    if toks[0].lower() in LEAD_PARTICLES:
        n = len(_particles_of(toks))
        return toks[:n + 1], toks[n + 1:], nobility, "surname_first"
    # "Christopher Freiherr von Mengersen", "Krischan v. Möller": a particle after the given names.
    for i in range(1, len(toks) - 1):
        if toks[i].lower() in LEAD_PARTICLES:
            return toks[i:], toks[:i], nobility, "given_first"
    guess = None
    if sets:
        first, last, mid = toks[0], toks[-1], toks[1:-1]
        mid_given = all(sets.is_given(t) for t in mid)
        sf = sets.is_surname(first) and not sets.is_given(first) and sets.is_given(last) and mid_given
        gf = sets.is_given(first) and not sets.is_given(last) and sets.is_surname(last) and mid_given
        if sf != gf:
            guess = "surname_first" if sf else "given_first"
    fmt = guess
    if section_format in ("surname_first", "given_first"):
        if guess and guess != section_format:
            out["problems"].append("order_conflict")
        fmt = section_format
    if not fmt:
        out["problems"].append("order_unsure")
        fmt = "surname_first"
    if fmt == "surname_first":
        return toks[:1], toks[1:], nobility, fmt
    return toks[-1:], toks[:-1], nobility, fmt


def _finish(out):
    for t in _tokens(out["given"]) + _tokens(out["surname"]):
        if t[0].islower() and t.lower() not in PARTICLES | LOWER_NAME_PARTS:
            out["problems"].append("lowercase")
            break
    if re.search(r"[^\w\s.'’-]", out["given"] + out["surname"]):
        out["problems"].append("characters")


def display_name(p):
    if p["format"] == "two_persons":
        return p["surname"]
    parts = [p["given"], p["nobility"], p["surname"], p["suffix"]]
    return " ".join(x for x in parts if x)


def identity_key(p):
    toks = _tokens(p["given"]) + _tokens(p["surname"]) + ([p["suffix"]] if p["suffix"] else [])
    return " ".join(sorted(fold(t) for t in toks))


def _selftest():
    cases = [
        # printed, display, extra expectations
        ("Kahl, Christoph Alexander", "Christoph Alexander Kahl", {}),
        ("Abel, Valentin*", "Valentin Abel", {"notes": ["star"]}),
        ("Dr. Brandenburg, Jens*", "Jens Brandenburg", {"titles": ["Dr."]}),
        ("Langmann, Prof. Dr. Hans-Joachim", "Hans-Joachim Langmann", {}),
        ("Ott, Hermann E. Dr. jur.", "Hermann E. Ott", {}),
        ("Thurn und Taxis, Fürst Albert von", "Albert Fürst von Thurn und Taxis", {}),
        ("Lerchenfeld, Graf Philipp von und zu MdB", "Philipp Graf von und zu Lerchenfeld", {"marks": ["MdB"]}),
        ("Guttenberg, Freiherr zu, Karl-Theodor MdB", "Karl-Theodor Freiherr zu Guttenberg", {}),
        ("Graf Schack von Wittenau, Philipp Magnus Alexander", "Philipp Magnus Alexander Graf Schack von Wittenau", {}),
        ("Schack von Wittenau, Philipp Graf", "Philipp Graf Schack von Wittenau", {}),
        ("Seidlein, Maria-Theresia von", "Maria-Theresia von Seidlein", {}),
        ("von Seidlein Maria-Theresia", "Maria-Theresia von Seidlein", {"format": "surname_first"}),
        ("Groeben, Graf Friedrich von der", "Friedrich Graf von der Groeben", {}),
        ("Graf, Florian", "Florian Graf", {"nobility": ""}),
        ("Prinz, Prof. Detlef W.", "Detlef W. Prinz", {}),
        ("Ferber Markus MdEP", "Markus Ferber", {"marks": ["MdEP"], "format": "surname_first"}),
        ("Bausback Prof. Dr., Winfried MdL", "Winfried Bausback", {}),
        ("11 Maikranz, Siegbert", "Siegbert Maikranz", {"problems": ["digits"]}),
        ("Marguerre, Wolfgang 1", "Wolfgang Marguerre", {"problems": ["digits"]}),
        ("Borgwardt 2, Sonja", "Sonja Borgwardt", {"problems": ["digits"]}),
        ("Hollweg. Uwe", "Uwe Hollweg", {"notes": ["period_as_comma"]}),
        ("Christ, Harald c/o Christ & Company Consulting GmbH", "Harald Christ", {"notes": ["c/o"]}),
        ("Conrad und Dorit von Pentz", "Conrad und Dorit von Pentz", {"format": "two_persons"}),
        ("in der Beek, Olaf Karl Wilhelm", "Olaf Karl Wilhelm in der Beek", {"particles": "in der"}),
        ("Christopher Freiherr von Mengersen", "Christopher Freiherr von Mengersen", {"format": "given_first"}),
        ("Krischan v. Möller", "Krischan von Möller", {}),
        ("Inselkammer jun., Franz", "Franz Inselkammer jun.", {"suffix": "jun."}),
        ("Mittelsten Scheid, Dr. Werner Georg (genannt Jörg)", "Werner Georg Mittelsten Scheid",
         {"problems": ["parenthesis"]}),
        ("Kühne, Prof. Dr. h.c. Klaus-Michael", "Klaus-Michael Kühne", {}),
        ("Herrenknecht, Dr.-Ing. E. h. Martin", "Martin Herrenknecht", {}),
        ("Pohl, Prof. Dr. jur. Dr. h.c. mult. Reinfried", "Reinfried Pohl", {}),
        ("Stöcker, Prof. Prof.h.c. Dr. Winfried", "Winfried Stöcker", {}),
        ("Wulff, Bundespräsident a.D. Christian", "Christian Wulff", {}),
        ("Linnemann, Dr.Carsten", "Carsten Linnemann", {}),
        ("Gümbel, Dr.phil. Eva Corina", "Eva Corina Gümbel", {}),
        ("Meyer zur Heide,, Dr. Cornelia", "Cornelia Meyer zur Heide", {}),
        ("Prof.E.H.,Senator E.h.E.h. Dipl. Fischer Klaus", "Klaus Fischer", {}),
        ("Kupfer, Frank Laepple, Klaus", "Frank Laepple Klaus Kupfer", {"problems": ["commas"]}),
        ("Wackernagel", "Wackernagel", {"problems": ["single_token", "no_given_name"]}),
        ("Hahn Svenja llona", None, {"problems": ["lowercase"]}),
    ]
    sets = NameSets(["Fahrenschon, Georg", "Müller, Georg", "Brinkmann, Patrik", "Brinkmann, Hans",
                     "Stanger, Thomas", "Meier, Thomas", "Vida, Hans", "Backhaus, Till", "Schulz, Till",
                     "Fahrenschon, Hans", "Laumer, Josef", "Huber, Josef", "Ferber, Hans", "Meier, Markus",
                     "Fischer, Hans", "Meier, Klaus"])
    cases += [
        ("Fahrenschon Georg", "Georg Fahrenschon", {"format": "surname_first"}),
        ("Patrik Brinkmann", "Patrik Brinkmann", {"format": "given_first"}),
        ("Péter Vida", None, {"problems": ["order_unsure"]}),
        ("Backhaus Dr. Till", "Till Backhaus", {"format": "surname_first"}),
        ("Thomas, Stanger", None, {"problems": ["comma_swapped"]}),
    ]
    fails = 0
    for printed, display, extra in cases:
        p = parse_name(printed, sets)
        errs = []
        if display is not None and display_name(p) != display:
            errs.append(f"display {display_name(p)!r} != {display!r}")
        for k, v in extra.items():
            if isinstance(v, list):
                if not all(x in p[k] for x in v):
                    errs.append(f"{k} {p[k]!r} lacks {v!r}")
            elif p[k] != v:
                errs.append(f"{k} {p[k]!r} != {v!r}")
        if display is not None and not extra.get("problems") and p["problems"]:
            errs.append(f"unexpected problems {p['problems']}")
        if errs:
            fails += 1
            print(f"FAIL {printed!r}: " + "; ".join(errs))
    assert identity_key(parse_name("Backhaus Dr. Till", sets)) == identity_key(parse_name("Till Backhaus", sets))
    assert identity_key(parse_name("Péter Vida")) == "peter vida"
    print(f"selftest: {len(cases) - fails}/{len(cases)} ok")
    return fails == 0


def name_sets(rows, section_formats):
    """NameSets of the rows in sections with the usual "Surname, Given" order."""
    return NameSets(r["name_raw"] for r in rows if section_formats.get(section_id(r)) != "given_comma")


def section_id(r):
    return f"{r['drucksache']}|{r['party']}|{r['section']}"


def main():
    if len(sys.argv) > 1 and sys.argv[1] == "--selftest":
        raise SystemExit(0 if _selftest() else 1)
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    from rb_check import load_rows
    from rb_person_names import load_table
    work = Path(sys.argv[1])
    rows = [r for r in load_rows(work) if not r["legal_entity"]]
    table = load_table()
    sets = name_sets(rows, table["section_formats"])
    out = []
    for r in rows:
        if r["name_raw"] in table["manual"]:
            continue
        p = parse_name(r["name_raw"], sets, table["section_formats"].get(section_id(r)))
        if p["problems"]:
            out.append((section_id(r), r["year"], r["page"], r["amount"], r["name_raw"], display_name(p),
                        ",".join(p["problems"])))
    path = work / "check" / "persons-parse-review.tsv"
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, delimiter="\t", lineterminator="\n")
        w.writerow(["section", "year", "page", "amount", "printed", "parsed_display", "problems"])
        w.writerows(sorted(out))
    print(f"person rows {len(rows)}, review rows {len(out)}: {path}")
    print(Counter(p for o in out for p in o[-1].split(",")).most_common())


if __name__ == "__main__":
    main()
