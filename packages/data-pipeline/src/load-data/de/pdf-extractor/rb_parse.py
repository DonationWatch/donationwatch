"""Parse the § 25 Abs. 3 PartG donor lists from the boxes of rb_ocr.py.

Usage: python -I rb_parse.py <work_dir> [<id> ...]
Writes <work_dir>/parsed/<id>.json (rows) and prints one quality line per section.

Each party prints its list in its own layout, and layouts change between years.
The parser therefore tries every layout and row rule on a section and keeps the
parse with the best check score (one row per amount, each row with a name and a
PLZ, few flags). rb_layouts.json can force a layout for one section:
  {"<id>|<party label>": {"layout": "columns", "mode": "nearest", ...}}

Layouts:
  semi      "Name, Vorname; Straße; PLZ Ort" in one line (SPD)
  columns   name / first name / title / street / house no. / PLZ / city columns (AfD, Grüne)
  nameaddr  a name column and an address column with street and PLZ lines (CDU, Linke)
  block     one text column: name line(s), then "Straße, PLZ Ort" (CSU, SSW)
Row rules (mode): first, last, nearest, gap (see records_from_lines).
"""

import json
import re
import statistics
import sys
import unicodedata
from pathlib import Path

HERE = Path(__file__).parent
AMOUNT_STRICT = re.compile(r"^\d{1,3}(?:\.\d{3})+,\d{2}$")
AMOUNT_LOOSE = re.compile(r"^\d{1,3}(?:[.,:\s']\d{3})+[.,;]\d{2}$")
AMOUNT_SMALL = re.compile(r"^\d{5,6},\d{2}$")  # "15000,00" without a thousands dot
PLZ_START = re.compile(r"^(?:D-?\s?)?(\d{5})(?!\d)")
PLZ_ANY = re.compile(r"(?<![\d.,])(\d{5})(?![\d.,])")
STREET_LIKE = re.compile(r"(stra(ß|ss)e|str\.|weg\b|platz|allee|ring\b|gasse|damm|ufer|markt|chaussee|"
                         r"steig|pfad|hof\b|berg\b|\d+\s?[a-z]?\s*$)", re.I)
TITLE_LIKE = re.compile(r"^((Prof|Dr|Dipl\.-\w+)\.?\s*((phil|med|rer\.?\s?nat|rer\.?\s?pol|jur|h\.?\s?c|ing|dent|vet|oec)\.?\s*)*)+$")
HEADER_VOCAB = {"name", "vorname", "nachname", "anschrift", "adresse", "betrag", "eur", "€", "in eur",
                "in €", "betrag in €", "betrag in eur", "betrag (eur)", "betrag eur", "plz", "ort", "plz ort",
                "titel", "summe", "strasse", "straße", "hausnummer", "strasse, hausnummer",
                "straße, hausnummer", "name, vorname", "spender", "zuwender", "gesamtbetrag",
                "name des zuwenders", "anschrift des zuwenders", "zuwendungen", "lfd. nr.", "nr.",
                "straße / hausnummer", "postleitzahl", "wohnort", "vor- und zuname", "zuname",
                "spender*in", "spender:in", "spender/in", "spenderin", "zuwender*in", "zuwender:in"}
# The list heading starts a line ("B. Ausweis der Spenden, ..."); auditor notes quote it
# inside a sentence ("Der Ausweis der Spenden ... wurde ...").
SECTION_START = re.compile(r"^\s*(([A-H]|[IVX]{1,4}|\d{1,2})\.\s*)?(Ausweis der Spenden|Spenden, Mitgliedsbeiträge)")
HEAD25 = re.compile(r"(§|S|5|\$)\s?25\s*Abs(\.|atz)?\s?3|^\s*(Abs(\.|atz)?\s?3\s*)?PartG\)?\s*$")
# An amount at the end of a text box: "24223 Schwentinental 20.000,00" (OCR joined two columns).
GLUED_AMOUNT = re.compile(r"^(.*?\S)\s+(\d{1,3}(?:\.\d{3})+,\d{2}\s*(?:€|EUR)?)$")
# A footnote below the list: "* Der Ausweis der Spenden ... wurde ... berichtigt."
FOOTNOTE = re.compile(r"^\s*(\*+|\d\)|¹|²)\s*\S|^\s*Zuwendungen, die den Betrag von .{0,12}übersteigen")
SECTION_END = re.compile(r"^\s*([A-H]|[IVX]{1,4})\.\s+\S|Anzahl\s*der\s*Mitglieder|Sponsoring|Unternehmenstätigkeit|"
                         r"^\s*(Korrekturen|Berichtigungen)(\s+der\s+Vorjahre)?\s*(:|$)")  # corrections of earlier years (CDU 2012)
ORG_WORDS = re.compile(
    r"\b(GmbH|AG|SE|KG|KGaA|OHG|mbH|e\.\s?V\.?|eV|Verband|Verein|Stiftung|Gesellschaft|Holding|Bank|"
    r"Versicherung|Group|Gruppe|Ltd|LLC|Inc|Co\.|& Co|Beteiligung\w*|Verwaltung\w*|Fraktion|"
    r"Industrie|Vereinigung|Kammer|Werke?|Campact|GbR|UG|Partnerschaft|Genossenschaft|eG|"
    r"Ministerium|Kulturministeriet|Sydslesvig\w*|Aktiengesellschaft|Kommanditgesellschaft)\b",
    re.I)
PERSON_ROLE = re.compile(r"\s+(MdB|MdL|MdEP|MdA|MdHB|MdBB|MdBü)\b\.?")
PAGE_H = 3508  # A4 at 300 dpi


# ---------------------------------------------------------------- amounts

def norm_amount(text):
    if re.fullmatch(r"\s*\d{1,3},\d{2}\s*€\s*", text) and not re.fullmatch(r"\s*0,00\s*€\s*", text):
        # a small part amount with a currency sign ("312,00 €", DKP: one donor, several party units)
        return float(text.strip(" €").replace(",", ".")), None
    t = re.sub(r"\.?\s*(€|EUR|Euro|E|£|e)\s*$", "", text.strip()).strip()
    t = t.lstrip("€ ").strip()
    if AMOUNT_STRICT.match(t):
        return float(t.replace(".", "").replace(",", ".")), None
    if AMOUNT_LOOSE.match(t):
        return int(re.sub(r"\D", "", t)) / 100, f"amount_repaired:{text}"
    if AMOUNT_SMALL.match(t):
        return float(t.replace(",", ".")), None
    return None, None


# ---------------------------------------------------------------- lines

def group_lines(boxes):
    boxes = sorted(boxes, key=lambda b: (b["yc"], b["x0"]))
    lines = []
    for b in boxes:
        if lines and abs(b["yc"] - lines[-1]["yc"]) < 0.5 * max(b["h"], 10):
            lines[-1]["boxes"].append(b)
            items = lines[-1]["boxes"]
            lines[-1]["yc"] = sum(i["yc"] for i in items) / len(items)
        else:
            lines.append({"yc": b["yc"], "boxes": [b]})
    for line in lines:
        line["boxes"].sort(key=lambda b: b["x0"])
        line["text"] = " ".join(b["text"] for b in line["boxes"])
    return lines


def is_header_line(line):
    texts = [re.sub(r"[:*]", "", b["text"]).strip().lower() for b in line["boxes"]]
    if all(t in HEADER_VOCAB for t in texts):
        return True
    joined = " ".join(texts)
    return bool(re.match(r"^(name|nachname|zuwender|spender)\b", joined)) and bool(
        re.search(r"\b(betrag|summe|spendensumme|eur|€)\b", joined)) and not any(norm_amount(b["text"])[0] for b in line["boxes"])


def split_glued_amounts(boxes):
    """Split a trailing amount off a text box into its own box (marked "glued")."""
    out = []
    for b in boxes:
        m = GLUED_AMOUNT.match(b["text"].strip())
        if m and b["x1"] > 1400 and norm_amount(m.group(2))[0] is not None and norm_amount(m.group(1))[0] is None \
                and PLZ_ANY.search(m.group(1)) and len(m.group(1)) < 120:
            cut = b["x0"] + (b["x1"] - b["x0"]) * (len(m.group(1)) + 1) / len(b["text"].strip())
            out.append({**b, "text": m.group(1), "x1": round(cut) - 10})
            out.append({**b, "text": m.group(2), "x0": round(cut), "glued": True})
        else:
            out.append(b)
    return out


TOTAL_LABEL = re.compile(r"^\s*(Summe|Gesamt(summe|betrag)?|insgesamt|(Zuwendungen|Spenden)\s+über\s+10\.000(,\s?00)?\s+Euro)\s*:?\s*$",
                         re.I)


def drop_sum_lines(lines):
    """Drop a line with only an amount that equals the sum of the amounts above it (a total),
    and a line with a total label ("Summe") and one amount."""
    out, total, n = [], 0.0, 0
    for l in lines:
        vals = [norm_amount(b["text"])[0] for b in l["boxes"]]
        labels = [b["text"] for b, v in zip(l["boxes"], vals) if v is None]
        if sum(v is not None for v in vals) == 1 and labels and all(TOTAL_LABEL.match(t) for t in labels):
            total, n = 0.0, 0
            continue
        if len(vals) == 1 and vals[0] is not None and n >= 2 and abs(vals[0] - total) < 1.0:
            total, n = 0.0, 0
            continue
        for v in vals:
            if v is not None:
                total, n = total + v, n + 1
        out.append(l)
    return out


def drop_cost_centres(lines):
    """Drop the "Kostenstelle" column (the party unit that got the donation, DKP)."""
    head = next((l for l in lines if re.match(r"^\s*Kostenstelle\b", l["text"])), None)
    if head is None:
        return lines
    kx = head["boxes"][0]["x0"]
    for l in lines:
        if len(l["boxes"]) > 1 and abs(l["boxes"][0]["x0"] - kx) < 60 and l is not head:
            l["boxes"] = l["boxes"][1:]
            l["text"] = " ".join(b["text"] for b in l["boxes"])
    return [l for l in lines if l is not head]


def drop_footnotes(lines):
    """Drop a footnote (a long "* ..." line without an amount) and the lines below it on the page."""
    for i, l in enumerate(lines):
        if FOOTNOTE.match(l["text"]) and len(l["text"]) > 60 and not any(norm_amount(b["text"])[0] for b in l["boxes"]):
            return lines[:i]
    return lines


def in_body(b):
    """Below the page head ("Drucksache …", "SPD 2020") and above the page foot. A first row may start
    a little above y0 = 470; the party line ("SPD 2020 (Erläuterungen …)") may reach yc = 472."""
    if b["y0"] >= 0.955 * PAGE_H:
        return False
    if b["y0"] > 470:
        return True
    return b["yc"] > 440 and not re.match(r"^\s*\D+?\s+(19|20)\d\d\b", b["text"]) \
        and not re.search(r"Drucksache|Wahlperiode", b["text"])


def page_party(boxes):
    for b in sorted(boxes, key=lambda b: b["y0"]):
        if b["y0"] > 520:
            break
        m = re.match(r"^\s*(\D+?)\s+((?:19|20)\d\d)\b", b["text"])
        if m and "Drucksache" not in b["text"] and "Wahlperiode" not in b["text"]:
            return m.group(1).strip()
    return ""


def section_lines(work, did, section):
    pages = section["pages"]
    out = []
    party_label = section.get("party") or ""
    started = False
    for k, page in enumerate(pages):
        path = work / "boxes" / did / f"p-{page:03d}.json"
        if not path.exists():
            continue
        boxes = json.loads(path.read_text(encoding="utf-8"))
        if not party_label:
            party_label = page_party(boxes)
        body = split_glued_amounts([b for b in boxes if in_body(b)])
        lines = group_lines(body)
        if not started:
            # Skip everything up to the list heading ("Ausweis der Spenden ... § 25 Abs. 3 ...").
            head = next((i for i, l in enumerate(lines) if SECTION_START.search(l["text"])), None)
            if head is not None:
                # The heading ends before the first row with an amount (a later "(§ 24 Abs. 10 PartG)"
                # belongs to the next heading).
                window = range(head, min(head + 6, len(lines)))
                first_row = next((i for i in window if i > head and any(
                    norm_amount(b["text"])[0] for b in lines[i]["boxes"])), len(lines))
                end_head = max((i for i in window if i < first_row and (
                    HEAD25.search(lines[i]["text"]) or "übersteig" in lines[i]["text"])), default=head)
                lines = lines[end_head + 1:]
                # Prose before the rows ends with a colon: "Daneben wurden folgende Spenden ... geleistet:"
                first_amt = next((i for i, l in enumerate(lines) if any(norm_amount(b["text"])[0] for b in l["boxes"])), 0)
                colon = max((i for i in range(first_amt) if lines[i]["text"].rstrip().endswith(":")), default=None)
                if colon is not None:
                    lines = lines[colon + 1:]
                started = True
            elif k == 0 and section.get("signal") == "header":
                started = True
            elif k > 0 and any(norm_amount(b["text"])[0] for l in lines for b in l["boxes"]):
                # The heading was on an earlier page without rows.
                started = True
            else:
                continue
        end = None
        for i, l in enumerate(lines):
            if SECTION_END.search(l["text"]) and not any(norm_amount(b["text"])[0] for b in l["boxes"]) \
                    and not re.match(r"^\s*[A-H]\.\s+[A-ZÄÖÜ][a-zäöü]+\s*(GmbH|AG|SE|KG|&)", l["text"]):
                # "B. Braun SE" is a donor; "C. Anzahl der Mitglieder" is a heading.
                if re.match(r"^\s*([A-H]|[IVX]{1,4})\.\s+[A-ZÄÖÜ][a-zäöü]+", l["text"]) and \
                        not re.search(r"Anzahl|Sponsoring|Unternehmen|Zuschüsse|Erläuterung|Ausweis|"
                                      r"Politische|Gesondert|Mitglieder|Darlehen|Einnahmen|Ausgaben",
                                      l["text"]):
                    continue
                end = i
                break
        if end is not None:
            lines = lines[:end]
        lines = [l for l in drop_footnotes(lines) if not is_header_line(l)]
        for l in lines:
            l["page"] = page
        out.extend(lines)
        if end is not None:
            break
    if any(re.search(r"Betrag \(alt\)", l["text"]) for l in out):
        # A correction table of earlier reports ("Betrag (alt) | Betrag (neu)"), not a donor list.
        return [], party_label
    return drop_sum_lines(drop_cost_centres(out)), party_label


# ---------------------------------------------------------------- layout detection

def amount_x(lines):
    xs = sorted(b["x0"] for l in lines for b in l["boxes"]
                if norm_amount(b["text"])[0] is not None and b["x0"] > 1100 and not b.get("glued"))
    if not xs:
        return None
    return xs[max(0, len(xs) // 20)] - 60


def column_starts(lines, ax):
    """Cluster the x0 of non-amount boxes into column starts."""
    xs = sorted(b["x0"] for l in lines for b in l["boxes"] if b["x0"] < ax and not b.get("glued"))
    if not xs:
        return []
    clusters = [[xs[0]]]
    for x in xs[1:]:
        if x - clusters[-1][-1] > 45:
            clusters.append([x])
        else:
            clusters[-1].append(x)
    n_lines = len(lines)
    strong = [c for c in clusters if len(c) >= max(3, 0.12 * n_lines)]
    return [min(c) - 25 for c in strong]


def in_amount_col(b, ax):
    return b["x0"] >= ax or bool(b.get("glued"))


def is_amount_box(b, ax):
    return in_amount_col(b, ax) and norm_amount(b["text"])[0] is not None


def records_from_lines(lines, ax, mode, gap):
    has_amount = [any(is_amount_box(b, ax) for b in l["boxes"]) for l in lines]
    groups = []
    if mode == "first":
        lead = []
        for line, amt in zip(lines, has_amount):
            if amt:
                groups.append([line])
            elif groups:
                groups[-1].append(line)
            else:
                lead.append(line)
        if lead:
            groups.insert(0, lead)
        left = min((b["x0"] for l in lines for b in l["boxes"]), default=0)
        # Start of the second column: the leftmost box start right of the name column
        # that is on at least 30% of the amount lines.
        anchor_lines = [l for l in lines if any(is_amount_box(b, ax) for b in l["boxes"])]
        xs = [round(b["x0"] / 20) * 20 for l in anchor_lines
              for b in l["boxes"] if left + 100 < b["x0"] and not is_amount_box(b, ax)]
        second = min((x for x in set(xs) if xs.count(x) >= max(3, 0.3 * len(anchor_lines))), default=None)
        groups = move_misplaced_tails(groups, ax, left, second)
    elif mode == "last":
        pending = []
        for line, amt in zip(lines, has_amount):
            pending.append(line)
            if amt:
                groups.append(pending)
                pending = []
        if pending:
            groups.append(pending)
    elif mode == "gap":
        for line in lines:
            if groups and groups[-1][-1]["page"] == line["page"] and line["yc"] - groups[-1][-1]["yc"] <= gap:
                groups[-1].append(line)
            else:
                groups.append([line])
    else:  # nearest
        anchors = [i for i, a in enumerate(has_amount) if a]
        by_anchor = {i: [lines[i]] for i in anchors}
        for i, (line, amt) in enumerate(zip(lines, has_amount)):
            if amt:
                continue
            same = [a for a in anchors if lines[a]["page"] == line["page"]]
            if not same:
                by_anchor.setdefault(-1 - i, [line])
                continue
            best = min(same, key=lambda a: abs(lines[a]["yc"] - line["yc"]))
            by_anchor[best].append(line)
        groups = [sorted(g, key=lambda l: (l["page"], l["yc"]))
                  for _, g in sorted(by_anchor.items(), key=lambda kv: (kv[1][0]["page"], kv[1][0]["yc"]))]
    return groups


def join_wrapped(parts):
    text = ""
    for p in parts:
        p = p.strip()
        if not p:
            continue
        if text.endswith("-") and not text.endswith(" -"):
            text = text[:-1] + p if p[:1].islower() and not p.startswith(("und ", "oder ")) else text + p
        else:
            text = f"{text} {p}" if text else p
    return text


def split_plz_city(text):
    text = re.sub(r"\s+", " ", text).strip()
    m = PLZ_ANY.search(text)
    if m:
        city = (text[: m.start()] + " " + text[m.end():]).strip(" ,")
        return m.group(1), re.sub(r"\s+", " ", city), None
    m = re.match(r"^([1-9]\d{3})\s+(\D.*)$", text)
    if m:
        return "0" + m.group(1), m.group(2).strip(), "plz_zero_padded"
    m = re.search(r"\b([A-Z]{1,2}-?\s?\d{4,5}|\d{4})\b", text)
    if m:
        return m.group(1), (text[m.end():].strip() or text[: m.start()].strip()), "foreign_postcode"
    # UK postcodes: "UK-EC1V 1AD London", or split around the city: "EC1V London (UK) 1AF"
    m = re.search(r"\b(?:UK-)?([A-Z]{1,2}\d[A-Z\d]?\s\d[A-Z]{2})\b", text)
    if m:
        return m.group(1), re.sub(r"\s+(,|$)", r"\1", re.sub(r"\s+", " ", text[: m.start()] + " " + text[m.end():])).strip(" ,"), \
            "foreign_postcode"
    m = re.match(r"^([A-Z]{1,2}\d[A-Z\d]?)\s+(.*\S)\s+(\d[A-Z]{2})$", text)
    if m:
        return f"{m.group(1)} {m.group(3)}", m.group(2), "foreign_postcode"
    return None, text, "no_postcode"


def join_lines(lines):
    """Join address lines with ", ", but hyphenated breaks without a separator."""
    out = ""
    for l in lines:
        if out.endswith("-") and not out.endswith(" -"):
            out = out[:-1] + l if l[:1].islower() else out + l
        else:
            out = f"{out}, {l}" if out else l
    return out


def split_address(lines):
    lines = [l.strip() for l in lines if l and l.strip()]
    for i in range(len(lines) - 1, -1, -1):
        m = PLZ_START.match(lines[i])
        if m:
            rest = lines[i][m.end():].strip(" ,")
            tail = " ".join(lines[i + 1:])
            return join_lines(lines[:i]), m.group(1), (rest + (" " + tail if tail else "")).strip(), None
    # "Straße 5, 12345 Ort" in one line
    for i in range(len(lines) - 1, -1, -1):
        m = re.match(r"^(.*?)[,;]?\s*(?:D-)?(\d{5})\s*(\D.*)$", lines[i])
        if m:
            return join_lines(lines[:i] + [m.group(1).strip(" ,")]).strip(", "), m.group(2), m.group(3).strip(), None
    # house number and PLZ without a space: "An der Vogelhege 1276846 Hauenstein"
    m = re.match(r"^(.*?\D)(\d{1,3})(\d{5})\s+([A-ZÄÖÜ]\D*)$", lines[-1]) if lines else None
    if m:
        return join_lines(lines[:-1] + [f"{m.group(1)}{m.group(2)}".strip(" ,")]), m.group(3), m.group(4).strip(), \
            "plz_split_from_house_number"
    if lines:
        plz, city, flag = split_plz_city(lines[-1])
        return join_lines(lines[:-1]), plz, city, flag
    return "", None, "", "no_address"


def split_inline_name(boxes):
    """Split one line that holds name and address. Returns (name, address) or None."""
    texts = [b["text"].strip() for b in boxes]
    plz_re = re.compile(r"(?<![\d.,])(\d{5})(?!\d|[.,]\d)")  # "20148, Hamburg" too
    for i in range(1, len(texts)):
        head, tail = " ".join(texts[:i]), " ".join(texts[i:])
        if plz_re.search(tail) and not re.search(r"\d", head) \
                and (re.search(r"\d", texts[i]) or STREET_LIKE.search(texts[i])):
            return head.strip(" ,;"), tail
    parts = [p.strip() for p in " ".join(texts).split(",")]
    pi = max((i for i, p in enumerate(parts) if plz_re.search(p)), default=None)
    if pi is None or pi == 0:
        return None
    before = parts[pi][:plz_re.search(parts[pi]).start()]
    if re.search(r"[A-Za-zÄÖÜäöüß].*\d", before) and not re.search(r"\d", ", ".join(parts[:pi])):
        return ", ".join(parts[:pi]), ", ".join(parts[pi:])  # "Name, Vorname, Straße 1 12345 Ort"
    if pi >= 2 and re.search(r"\d", parts[pi - 1]) and not re.search(r"\d", ", ".join(parts[:pi - 1])):
        return ", ".join(parts[:pi - 1]), ", ".join(parts[pi - 1:])
    return None


def person_name(raw):
    raw = re.sub(r"\s+", " ", raw).strip().rstrip(",;")
    clean = PERSON_ROLE.sub("", raw).strip()
    if ORG_WORDS.search(clean) or "," not in clean:
        return clean, False
    surname, rest = [s.strip() for s in clean.split(",", 1)]
    if len(surname.split()) > 4 or len(rest.split()) > 6 or not rest or re.search(r"\d", rest):
        return clean, False
    # "Dr. Herz, Leopold" -> "Dr. Leopold Herz"
    m = re.match(r"^((?:(?:Prof|Dr)\.\s*)+)(\S.*)$", surname)
    if m:
        return f"{m.group(1).strip()} {rest} {m.group(2)}", True
    return f"{rest} {surname}", True


def by_line(items):
    out = {}
    for li, b in items:
        out.setdefault(li, []).append(b)
    return [" ".join(b["text"] for b in sorted(out[li], key=lambda b: b["x0"])) for li in sorted(out)]


# ---------------------------------------------------------------- record builders

def build(group, layout, ax, cols):
    flags = []
    amount_items, rest = [], []
    for li, line in enumerate(group):
        for b in line["boxes"]:
            if in_amount_col(b, ax):
                (amount_items if norm_amount(b["text"])[0] is not None else rest).append((li, b))
            else:
                rest.append((li, b))
    amounts = [norm_amount(b["text"]) for _, b in amount_items]
    amount = amounts[0][0] if amounts else None
    if amounts and amounts[0][1]:
        flags.append(amounts[0][1])
    if len(amounts) != 1:
        flags.append(f"amount_boxes:{len(amounts)}")
    amount_li = amount_items[0][0] if amount_items else None
    texts_all = by_line(rest)
    surname = first = title = None
    street, plz, city = "", None, ""

    if layout == "semi":
        joined = join_wrapped(texts_all)
        parts = [p.strip() for p in re.split(r";", joined) if p.strip()]
        if len(parts) >= 3:
            name_raw, street = parts[0], ", ".join(parts[1:-1])
            plz, city, f = split_plz_city(parts[-1])
        elif len(parts) == 2 and re.match(r"^(.+),\s*([^,\d]+\d+\s?[a-zA-Z]?)$", parts[0]):
            # a comma for a semicolon: "Schröder, Gerhard, Adolf-Ey-Straße 9; 30519 Hannover",
            # or no first name: "Kaczmarek, Platz der Republik 1; 11011 Berlin"
            m = re.match(r"^(.+),\s*([^,\d]+\d+\s?[a-zA-Z]?)$", parts[0])
            name_raw, street = m.group(1).strip(), m.group(2).strip()
            plz, city, f = split_plz_city(parts[1])
            if "," not in name_raw:
                flags.append("no_first_name")
        elif len(parts) == 2:
            name_raw = parts[0]
            street, plz, city, f = split_address([parts[1]])
            flags.append("semicolon_parts:2")
        else:
            name_raw, f = joined, "semicolon_parts:1"
        if f:
            flags.append(f)
    elif layout == "block":
        lines = {}
        for li, b in rest:
            lines.setdefault(li, []).append(b)
        text = {li: " ".join(x["text"] for x in sorted(bs, key=lambda x: x["x0"])) for li, bs in lines.items()}
        plz_lines = [li for li, t in text.items() if PLZ_ANY.search(t) or re.search(r"\b[A-Z]{1,2}-\d{4}", t)]
        addr_li = max(plz_lines) if plz_lines else (amount_li if amount_li in text else (max(text) if text else None))
        name_lines = [text[li] for li in sorted(text) if li != addr_li and (not plz_lines or li < addr_li)]
        extra = [text[li] for li in sorted(text) if plz_lines and li > addr_li]
        if extra:
            # The "PLZ Ort" line ends a block row; a later line belongs to the next row.
            flags.append("lines_after_address")
        # A street line may sit between name and PLZ line.
        inline_split = False
        if not name_lines and addr_li is not None:
            # Name and address in one line: "Name, Vorname, Straße 1, 12345 Ort" (NPD, Freie Wähler)
            # or a name box and an address box (Volt, ÖDP).
            inline = split_inline_name(sorted(lines[addr_li], key=lambda x: x["x0"]))
            if inline:
                name_lines, text[addr_li] = [inline[0]], inline[1]
                inline_split = True
        elif addr_li is not None and len(name_lines) == 1 and re.search(r",[^,]*\d", name_lines[0]) \
                and not PLZ_ANY.search(name_lines[0]):
            # "Name, Straße 24b," on the line above "12345 Ort" (BVB/FREIE WÄHLER)
            inline = split_inline_name([{"text": f"{name_lines[0].rstrip(' ,')}, {text[addr_li]}"}])
            if inline and not re.search(r"\d", inline[0]):
                name_lines, text[addr_li] = [inline[0]], inline[1]
        streetish = [t for t in name_lines[1:] if STREET_LIKE.search(t) and not ORG_WORDS.search(t)]
        name_lines = [t for t in name_lines if t not in streetish]
        name_raw = join_wrapped(name_lines)
        street, plz, city, f = split_address(streetish + ([text[addr_li]] if addr_li is not None else []) + extra)
        if inline_split:
            city = city.lstrip(" ,")  # "20148, Hamburg"
        if f:
            flags.append(f)
    elif layout == "nameaddr":
        name_items = [(li, b) for li, b in rest if b["x0"] < cols[1]]
        addr_items = [(li, b) for li, b in rest if b["x0"] >= cols[1]]
        name_raw = join_wrapped(by_line(name_items))
        street, plz, city, f = split_address(by_line(addr_items))
        if f:
            flags.append(f)
    else:  # columns
        roles = cols  # list of (x_start, role)
        parts = {}
        for li, b in rest:
            role = [r for x, r in roles if b["x0"] >= x - 5]
            role = role[-1] if role else roles[0][1]
            if role in ("street", "house") and PLZ_START.match(b["text"]):
                role = "plzcity"
            if role in ("first", "surname") and TITLE_LIKE.match(b["text"].strip()):
                role = "title"
            parts.setdefault(role, []).append((li, b))
        def txt(role):
            return join_wrapped(t for t in by_line(parts.get(role, [])))
        if "surname" in parts or "first" in parts:
            surname, first, title = txt("surname"), txt("first"), txt("title") or None
            m = re.match(r"^(.*?),\s*(.+)$", surname or "")
            if m:
                surname, title = m.group(1), (title + " " if title else "") + m.group(2)
            name_raw = f"{surname}, {(title + ' ') if title else ''}{first}".strip(", ")
        else:
            name_raw = txt("name")
        street = txt("street")
        house = txt("house")
        if house:
            street = f"{street} {house}".strip()
        pc_lines = by_line(parts.get("plzcity", [])) + by_line(parts.get("plz", []))
        cityt = txt("city")
        if not street and len(pc_lines) >= 2 and not cityt:
            # street and "PLZ Ort" on two lines of one column (Linke)
            street, plz, c2, f = split_address(pc_lines)
        else:
            plz, c2, f = split_plz_city(f"{' '.join(pc_lines)} {cityt}".strip())
        city = c2
        if f:
            flags.append(f)
        if not street and city and re.search(r"\d", city) and STREET_LIKE.search(city):
            # street and PLZ/city in one box: "Kaiserstraße 17 74072 Heilbronn"
            street, plz2, city2, _ = split_address([f"{city} {plz or ''}".strip()])
            if plz2:
                plz, city = plz2, city2
        if not plz and street and (PLZ_ANY.search(street) or re.search(r"\d{6,8}\s+[A-ZÄÖÜ]", street)):
            # the street column holds "Straße 17 01324 Dresden"
            street2, plz2, city2, f2 = split_address([f"{street} {city}".strip()])
            if plz2:
                street, plz, city = street2, plz2, city2
                flags[:] = [x for x in flags if x != "no_postcode"] + ([f2] if f2 else [])

    if not street and plz:
        # the street at the end of the name cell: "Dr. O.K. Wack Chemie GmbH Bunsenstr. 6"
        m = re.match(r"^(.*\S)\s+(\S*(?:stra(?:ß|ss)e|str\.|weg|platz|allee|gasse|ring)\s*\d+\s?[a-z]?)$", name_raw, re.I)
        if m and surname is None and layout == "columns":
            name_raw, street = m.group(1), m.group(2)
    city = re.sub(r"\s+\*+$", "", city or "")  # footnote mark
    if surname is not None and first:
        donor_name, is_person = f"{(title + ' ') if title else ''}{first} {surname}", True
    else:
        donor_name, is_person = person_name(name_raw)
    if not name_raw.strip():
        flags.append("no_name")
    elif PLZ_ANY.search(name_raw) or (STREET_LIKE.search(name_raw) and re.search(r"\d", name_raw)
                                         and not ORG_WORDS.search(name_raw)):
        flags.append("address_in_name")
    if amount is not None and amount <= 10000:
        flags.append("amount_not_above_10000")
    if plz and not re.fullmatch(r"\d{5}", plz) and "foreign_postcode" not in flags:
        flags.append("plz_not_5_digits")
    scores = [b["score"] for l in group for b in l["boxes"]]
    if scores and min(scores) < 0.9:
        flags.append(f"low_confidence:{min(scores):.2f}")
    return {
        "page": group[0]["page"], "y": round(group[0]["yc"]),
        "name_raw": re.sub(r"\s+", " ", name_raw).strip(), "donor_name": donor_name,
        "donor_kind": "person" if is_person else "organization_or_unknown",
        "street": street, "plz": plz, "city": city, "amount": amount, "flags": flags,
        "min_score": round(min(scores), 3) if scores else None,
    }


SEVERE = ("amount_boxes", "no_name", "semicolon_parts", "address_in_name", "no_postcode", "no_address")


def spread(groups, ax):
    """Mean vertical distance of a row's lines to its amount line."""
    total, n = 0.0, 0
    for g in groups:
        amt = [l for l in g if any(is_amount_box(b, ax) for b in l["boxes"])]
        if not amt:
            continue
        for l in g:
            if l["page"] == amt[0]["page"]:
                total += abs(l["yc"] - amt[0]["yc"])
                n += 1
    return total / max(n, 1)


def amount_line(group, ax):
    return next((l for l in group if any(is_amount_box(b, ax) for b in l["boxes"])), None)


def move_misplaced_tails(groups, ax, left, second):
    """Mode "first": give trailing lines of a row to the next row when they clearly belong there.

    Example: a two-line company name centered on its address line starts above its own amount line,
    so mode "first" gives that first line to the row above. A line moves only when it is more than
    1.5 times as close to the next row's amount line as to its own, only the last lines of a row move,
    and the line must start in the name column. Also, the next row's amount line has no name text,
    or the line is wider than the name column (a company name; a surname never crosses the next column).
    """
    def in_name_col(l):
        return any(abs(b["x0"] - left) < 40 for b in l["boxes"])

    def crosses(l):
        return second is not None and any(abs(b["x0"] - left) < 40 and b["x1"] > second + 20 for b in l["boxes"])

    for i in range(len(groups) - 1):
        own, nxt = amount_line(groups[i], ax), amount_line(groups[i + 1], ax)
        if own is None or nxt is None or own["page"] != nxt["page"]:
            continue
        moved = []
        while groups[i] and groups[i][-1] is not own:
            l = groups[i][-1]
            d_own, d_next = abs(l["yc"] - own["yc"]), abs(l["yc"] - nxt["yc"])
            if (l["page"] != own["page"] or not in_name_col(l) or not (not in_name_col(nxt) or crosses(l))
                    or not (d_own > 1.5 * d_next and d_own > 10)):
                break
            moved.insert(0, groups[i].pop())
        groups[i + 1][:0] = moved
    return groups


DANGLING = re.compile(r"\b(der|die|des|und|u\.|für|f\.|von|zur|zum|im|in|am|an|Deutscher|Deutschen|Bayerischen|"
                      r"Verband|Bundesverband|Landesverband|Arbeitgeberverband|Verein|Gesellschaft|&)$")


def score(records, n_amounts):
    s = 0.0
    for r in records:
        if r["amount"] is None:
            s -= 3
            continue
        s += 2
        s += 1 if r["plz"] and re.fullmatch(r"\d{5}", r["plz"]) else 0
        s += 1 if r["name_raw"] and len(r["name_raw"]) >= 3 else 0
        s += 0.5 if r["street"] else 0
        s -= 1.0 if "lines_after_address" in r["flags"] else 0
        # A name that ends in a connector word continues on a line of another row.
        s -= 1.0 if DANGLING.search(r["name_raw"] or "") else 0
        # A field that ends in a hyphen lost its continuation line to another row.
        s -= sum(1.0 for f in ("name_raw", "street", "city") if re.search(r"\w-$", r[f] or ""))
        s -= sum(1.5 for f in r["flags"] if f.startswith(SEVERE))
    # Every amount should be its own row.
    s -= 3 * abs(sum(1 for r in records if r["amount"] is not None) - n_amounts)
    return s


def assign_column_roles(lines, ax, starts):
    """Guess the role of each column start from its contents."""
    cols = {x: [] for x in starts}
    for l in lines:
        for b in l["boxes"]:
            if in_amount_col(b, ax):
                continue
            x = max([s for s in starts if b["x0"] >= s - 5] or [starts[0]])
            cols[x].append(b["text"].strip())
    stats = []
    for x in starts:
        t = cols[x]
        n = max(len(t), 1)
        stats.append({
            "x": x, "n": len(t),
            "plz5": sum(bool(re.fullmatch(r"(D-)?\d{5}", s)) for s in t) / n,
            "plzstart": sum(bool(PLZ_START.match(s)) for s in t) / n,
            "street": sum(bool(STREET_LIKE.search(s)) and not PLZ_START.match(s)
                          and len(re.findall(r"[A-Za-zÄÖÜäöüß]", s)) >= 4 for s in t) / n,
            "house": sum(bool(re.fullmatch(r"\d{1,4}\s?[a-zA-Z]?(\s?[-/]\s?\d{1,4}[a-zA-Z]?)?", s)) for s in t) / n,
            "title": sum(bool(TITLE_LIKE.match(s)) for s in t) / n,
            "alpha": sum(bool(re.fullmatch(r"[A-ZÄÖÜ][\w'\-. ]*", s)) and not re.search(r"\d", s) for s in t) / n,
        })
    return stats


def column_layouts(stats):
    """Candidate role assignments for a multi-column layout."""
    if len(stats) < 2:
        return []
    cands = []
    plz_i = max(range(len(stats)), key=lambda i: stats[i]["plzstart"] + stats[i]["plz5"])
    if stats[plz_i]["plzstart"] + stats[plz_i]["plz5"] < 0.3:
        return []
    roles = [None] * len(stats)
    roles[plz_i] = "plzcity"
    if stats[plz_i]["plz5"] > 0.5 and plz_i + 1 < len(stats):
        roles[plz_i + 1] = "city"
    before = list(range(plz_i))
    if not before:
        return []
    street_i = max(before, key=lambda i: stats[i]["street"]) if len(before) > 1 else None
    if street_i is not None and stats[street_i]["street"] > 0.3 and street_i > 0:
        roles[street_i] = "street"
        for i in range(street_i + 1, plz_i):
            roles[i] = "house" if stats[i]["house"] > 0.4 else "street"
        name_cols = list(range(street_i))
    else:
        name_cols = before[:1]
        for i in before[1:]:
            roles[i] = "street"
    if len(name_cols) == 1:
        roles[name_cols[0]] = "name"
    else:
        roles[name_cols[0]] = "surname"
        for i in name_cols[1:]:
            roles[i] = "title" if stats[i]["title"] > 0.5 else "first"
    for i in range(len(stats)):
        if roles[i] is None:
            roles[i] = "city" if i > plz_i else "street"
    cands.append([(stats[i]["x"], roles[i]) for i in range(len(stats))])
    return cands


def parse_section(lines, override=None):
    ax = (override or {}).get("amount_x") or amount_x(lines)
    if ax is None:
        return None
    multi = [sum(1 for b in l["boxes"] if norm_amount(b["text"])[0] is not None) for l in lines]
    if sum(1 for m in multi if m >= 3) > 0.3 * max(1, sum(1 for m in multi if m)):
        # A table with several amount columns (income statement, balance sheet), not a donor list.
        return None
    n_amounts = sum(1 for l in lines for b in l["boxes"] if is_amount_box(b, ax))
    spacing = [b["yc"] - a["yc"] for a, b in zip(lines, lines[1:]) if a["page"] == b["page"] and b["yc"] > a["yc"]]
    med = statistics.median(spacing) if spacing else 60
    gap = (override or {}).get("gap") or med * 1.45
    starts = column_starts(lines, ax)
    stats = assign_column_roles(lines, ax, starts) if starts else []
    semi_share = sum(1 for l in lines if l["text"].count(";") >= 2) / max(1, len(lines))

    candidates = []
    layouts = []
    if semi_share > 0.3:
        layouts.append(("semi", None))
    for c in column_layouts(stats):
        layouts.append(("columns", c))
    if len(starts) >= 2:
        # name column | address column (street and PLZ lines in one column)
        addr_x = next((s["x"] for s in stats[1:] if s["plzstart"] > 0.1 and s["street"] > 0.1), None)
        if addr_x:
            layouts.append(("nameaddr", [starts[0], addr_x]))
    layouts.append(("block", None))
    if override and override.get("layout"):
        layouts = [(l, c) for l, c in layouts if l == override["layout"]] or [(override["layout"], override.get("cols"))]
    modes = [override["mode"]] if override and override.get("mode") else ["first", "last", "nearest", "gap"]
    for layout, cols in layouts:
        for mode in modes:
            groups = records_from_lines(lines, ax, mode, gap)
            recs = [build(g, layout, ax, cols) for g in groups]
            candidates.append((score(recs, n_amounts), layout, mode, cols, recs, spread(groups, ax)))
    # Equal scores: prefer reading order (first), then nearest, last, gap.
    rank = {"first": 3, "nearest": 2, "last": 1, "gap": 0}
    best = max(candidates, key=lambda c: (round(c[0], 3), rank[c[2]], -c[5]))
    return {"score": best[0], "layout": best[1], "mode": best[2], "cols": best[3], "records": best[4],
            "n_amounts": n_amounts, "amount_x": ax,
            "runner_up": sorted({(round(c[0], 1), c[1], c[2]) for c in candidates}, reverse=True)[1:3]}


def sort_key(name):
    n = unicodedata.normalize("NFKD", name.lower())
    return "".join(c for c in n if c.isalnum() or c == " ")


def main():
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    work, *ids = sys.argv[1:]
    work = Path(work)
    overrides_path = HERE / "rb_layouts.json"
    overrides = json.loads(overrides_path.read_text(encoding="utf-8")) if overrides_path.exists() else {}
    (work / "parsed").mkdir(exist_ok=True)
    for path in sorted((work / "located").glob("*.json")):
        doc = json.loads(path.read_text(encoding="utf-8"))
        if ids and doc["id"] not in ids:
            continue
        if doc["status"] != "located":
            continue
        rows, report = [], []
        for si, section in enumerate(doc["sections"]):
            lines, party = section_lines(work, doc["id"], section)
            key = f"{doc['id']}|{party}"
            if not lines:
                report.append((party, section["pages"], None))
                continue
            res = parse_section(lines, overrides.get(key))
            if res is None:
                report.append((party, section["pages"], None))
                continue
            recs = [r for r in res["records"] if r["amount"] is not None]
            prev = ""
            for r in recs:
                k = sort_key(r["name_raw"])
                if prev and k[:2] < prev[:2]:
                    r["flags"].append("out_of_order")
                prev = k
                r.update({"year": doc["year"], "drucksache": doc["drucksache"], "party_label": party,
                          "section": si, "layout": res["layout"], "mode": res["mode"]})
            rows += recs
            report.append((party, section["pages"], res))
        (work / "parsed" / f"{doc['id']}.json").write_text(json.dumps(rows, ensure_ascii=False, indent=1), encoding="utf-8")
        for party, pages, res in report:
            where = f"{doc['year']} {doc['drucksache']:9s} {party[:22]:22s} p{pages[0]}-{pages[-1]}"
            if res is None:
                print(f"{where}  NO ROWS")
                continue
            recs = [r for r in res["records"] if r["amount"] is not None]
            bad = sum(1 for r in recs if any(f.startswith(SEVERE) for f in r["flags"]))
            print(f"{where}  rows={len(recs):4d}/{res['n_amounts']:4d} severe={bad:3d} "
                  f"layout={res['layout']}/{res['mode']} sum={sum(r['amount'] for r in recs):,.0f}")


if __name__ == "__main__":
    main()
