"""Find the § 25 Abs. 3 PartG donor-list pages in each Rechenschaftsbericht.

Usage: python -I rb_locate.py <inventory.json> <work_dir> [--keep-pdf]

For each document in the inventory:
  1. download the PDF to <work_dir>/pdf/ (skipped if the result exists),
  2. read the text layer and the page images of each page,
  3. find the list sections per party,
  4. write <work_dir>/lists/<id>.pdf (only the list pages) and
     <work_dir>/located/<id>.json (page map and per-page features),
  5. delete the full PDF unless --keep-pdf is given (the full reports use ~10 GB).

A section is found by one of three signals:
  heading   the text layer has "§ 25 Abs. 3 ... übersteigt" next to rows with amounts
  header    the page header names the section, e.g. "CDU 2010 (Erläuterungen, Spenden)"
  none      no signal: the document needs OCR before its pages can be found
"""

import json
import re
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

# The cents separator is sometimes read as a dot ("16.000.00 €").
AMOUNT = re.compile(r"(?<![\d.,])\d{1,3}(?:[.\s]\d{3})+[.,]\d{2}(?!\d)")
HEAD25 = re.compile(r"25\s*Abs(?:\.|atz)\s*3")
HEAD_WORDS = re.compile(r"übersteig|Ausweis der Spenden|Gesamtwert", re.I)
SECTION_END = re.compile(r"Anzahl der Mitglieder|Unternehmenstätigkeit|Sponsoring")
# "CDU 2010 (Erläuterungen, Spenden)", "SPD 2016SPD 2016 (Erläuterungen)   SPD"
PARTY_HEADER = re.compile(r"^\s*(\D+?)\s*((?:19|20)\d\d)[^(]*(\([^)]*\))?")
# Some headers have no year: "DIE LINKE (Vermögensbilanz – Besitzposten –)"
PARTY_HEADER_NO_YEAR = re.compile(r"^\s*([A-ZÄÖÜ][^\d()]{1,60}?)\s*(\([^)]*\))\s*$")
RUNNING_HEAD = re.compile(r"Drucksache|Wahlperiode|^\s*[–-]\s*\d+\s*[–-]\s*$")
# Some fonts map every character 29 code points too low ("&'8\x03\x15\x13\x14\x18" = "CDU 2015").
SHIFT_SPECIAL = {"l": "ä", "|": "ö", "h": "Ü", "\x81": "ü", "±": "–", "\x89": "ä", "\x93": "ö", "\x99": "ü"}


def _shift(text, k):
    out = []
    for ch in text:
        if ch in "\n\f ":
            out.append(ch)
        elif k == 29 and ch in SHIFT_SPECIAL:
            out.append(SHIFT_SPECIAL[ch])
        elif 0x20 <= ord(ch) + k < 0x7F:
            out.append(chr(ord(ch) + k))
        else:
            out.append("?")
    return "".join(out)


def _plausible(text):
    return (5 * len(re.findall(r"(?:19|20)\d\d", text)) + len(re.findall(r"[aeinrstu]", text))
            + 3 * len(re.findall(r"\b(?:Spenden|Erläuterungen|Forts|CDU|SPD|FDP|AfD|NPD)\b", text)))


def unshift(text):
    """Decode text of a font with a shifted character map (shift detected), if it looks like one."""
    if len(re.findall(r"[\x00-\x1f]", text.replace("\n", "").replace("\f", ""))) < 3:
        return text
    return max((_shift(text, k) for k in range(20, 40)), key=_plausible)


def parse_header(header):
    """Return (party, section) of a page header line."""
    m = PARTY_HEADER.match(header)
    if m:
        return m.group(1).strip(), m.group(3) or header[m.end(2):].strip()
    m = PARTY_HEADER_NO_YEAR.match(header)
    if m:
        return m.group(1).strip(), m.group(2)
    return "", ""


def run(cmd):
    return subprocess.run(cmd, check=True, capture_output=True, text=True).stdout


def doc_id(drucksache):
    return drucksache.replace("/", "-")


def page_features(pdf):
    text = run(["pdftotext", "-layout", str(pdf), "-"])
    pages = text.split("\f")
    if pages and not pages[-1].strip():
        pages = pages[:-1]
    big_images = set()
    for line in run(["pdfimages", "-list", str(pdf)]).splitlines()[2:]:
        cols = line.split()
        if len(cols) > 4 and cols[3].isdigit() and int(cols[3]) >= 1000:
            big_images.add(int(cols[0]))
    feats = []
    for i, page in enumerate(pages, start=1):
        page = "\n".join(unshift(l) for l in page.splitlines())
        lines = [l for l in page.splitlines() if l.strip()]
        header = next((l.strip() for l in lines[:4] if not RUNNING_HEAD.search(l)), "")
        party, section = parse_header(header)
        amount_lines = sum(1 for l in lines if AMOUNT.search(l))
        feats.append({
            "page": i,
            "header": header[:120],
            "party": party,
            "header_section": section,
            "scanned": i in big_images,
            "chars": len("".join(lines)),
            "amount_lines": amount_lines,
            "head25": bool(HEAD25.search(page) and HEAD_WORDS.search(page)),
            "list_heading": "Ausweis der Spenden" in page or "Spenden, Mitgliedsbeiträge" in page,
            "section_end": bool(SECTION_END.search(page)),
        })
    return feats


def find_sections(feats):
    """Return [{party, pages, signal}] for each list section."""
    sections = []
    n = len(feats)
    i = 0
    while i < n:
        f = feats[i]
        header_hit = "Spenden" in f["header_section"]
        heading_hit = f["head25"] and (f["list_heading"] or f["amount_lines"] >= 5) and (
            f["amount_lines"] >= 2 or (i + 1 < n and feats[i + 1]["amount_lines"] >= 3))
        if not (header_hit or heading_hit):
            i += 1
            continue
        signal = "header" if header_hit else "heading"
        party = f["party"]
        pages = [f["page"]]
        j = i + 1
        while j < n:
            g = feats[j]
            if g["party"] and party and g["party"] != party:
                break
            if signal == "header":
                if "Spenden" not in g["header_section"]:
                    break
            else:
                if g["amount_lines"] < 2:
                    break
            pages.append(g["page"])
            if signal == "heading" and g["section_end"]:
                break
            j += 1
        # The last page of a list often has a single row before the next section.
        if (signal == "heading" and j < n and pages[-1] == feats[j - 1]["page"]
                and feats[j]["party"] == party and feats[j]["amount_lines"] >= 1
                and not feats[j - 1]["section_end"]):
            pages.append(feats[j]["page"])
            j += 1
        sections.append({"party": party, "pages": pages, "signal": signal})
        i = j
    return sections


def page_ranges(pages):
    out, start, prev = [], None, None
    for p in pages:
        if start is None:
            start = prev = p
        elif p == prev + 1:
            prev = p
        else:
            out.append(f"{start}-{prev}")
            start = prev = p
    if start is not None:
        out.append(f"{start}-{prev}")
    return out


def main():
    if len(sys.argv) < 3:
        raise SystemExit(__doc__)
    inv_path, work, *flags = sys.argv[1:]
    keep = "--keep-pdf" in flags
    work = Path(work)
    for sub in ("pdf", "lists", "located"):
        (work / sub).mkdir(parents=True, exist_ok=True)
    inventory = json.loads(Path(inv_path).read_text(encoding="utf-8"))
    seen = set()
    for doc in inventory:
        did = doc_id(doc["drucksache"])
        if did in seen:
            continue
        seen.add(did)
        out_json = work / "located" / f"{did}.json"
        if out_json.exists():
            continue
        pdf = work / "pdf" / f"{did}.pdf"
        if not pdf.exists():
            tmp_pdf = pdf.with_suffix(".pdf.tmp")
            req = urllib.request.Request(doc["url"], headers={"User-Agent": "Mozilla/5.0"})
            with urllib.request.urlopen(req, timeout=600) as r, open(tmp_pdf, "wb") as f:
                while chunk := r.read(1 << 20):
                    f.write(chunk)
            tmp_pdf.replace(pdf)
            time.sleep(1)
        feats = page_features(pdf)
        sections = find_sections(feats)
        found_parties = {s["party"] for s in sections}
        # Parties whose pages are scans without a text layer: their list can only
        # be found by OCR. Keep those pages for the OCR locate pass.
        unresolved = {}
        for f in feats:
            # Scans with a bad text layer also count: its amounts are often unreadable.
            if f["party"] and f["party"] not in found_parties and f["scanned"]:
                unresolved.setdefault(f["party"], []).append(f["page"])
        unresolved = {p: pages for p, pages in unresolved.items() if len(pages) >= 2}
        # No party in the text layer at all (headers only in the scan image): OCR every scan
        # page; the OCR locate pass reads the party from the scanned header.
        if sum(not f["party"] for f in feats) >= 0.5 * len(feats):
            unresolved[""] = [f["page"] for f in feats if not f["party"] and f["scanned"] and f["chars"] < 400]
        list_pages = sorted({p for s in sections for p in s["pages"]})
        keep_pages = sorted(set(list_pages) | {p for pages in unresolved.values() for p in pages})
        subset = work / "lists" / f"{did}.pdf"
        if keep_pages:
            run(["qpdf", "--warning-exit-0", "--empty", "--pages", str(pdf), ",".join(page_ranges(keep_pages)), "--", str(subset)])
        result = {
            **doc, "id": did, "pages": len(feats),
            "scanned_pages": sum(f["scanned"] for f in feats),
            "text_pages": sum(f["chars"] > 400 for f in feats),
            "sections": sections,
            "unresolved": [{"party": p, "pages": pages} for p, pages in unresolved.items()],
            "list_pdf_pages": list_pages,
            # Page i of lists/<id>.pdf is original page subset_pages[i - 1].
            "subset_pages": keep_pages,
            "status": ("needs_ocr_locate" if unresolved else "located") if keep_pages else "no_lists",
            "features": feats,
        }
        out_json.write_text(json.dumps(result, ensure_ascii=False, indent=1), encoding="utf-8")
        if not keep:
            pdf.unlink()
        print(f"{doc['year']} {doc['kind'][:4]} {doc['drucksache']:9s} pages={len(feats):4d} "
              f"scanned={result['scanned_pages']:4d} sections={len(sections):2d} "
              f"list_pages={len(list_pages):4d} unresolved={sum(len(p) for p in unresolved.values()):4d} "
              f"{result['status']} "
              + " ".join(f"{s['party'][:14]}:{len(s['pages'])}{'H' if s['signal'] == 'header' else 'T'}" for s in sections),
              flush=True)


if __name__ == "__main__":
    main()
