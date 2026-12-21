"""Text boxes for the donor-list pages found by rb_locate.py.

Usage:
  python -I rb_ocr.py locate <work_dir> [--jobs N]   find list pages in unresolved scans (fast OCR)
  python -I rb_ocr.py boxes  <work_dir> [--jobs N]   boxes for every list page

Box files: <work_dir>/boxes/<id>/p-NNN.json (NNN = page in the original Drucksache),
a list of {text, score, x0, y0, x1, y1, yc, h} in pixels at 300 dpi.
  - born-digital pages: words from `pdftotext -bbox-layout`, joined into column boxes
  - scanned pages: PaddleOCR (PP-OCRv6 medium; `locate` uses the mobile models)

Needs PaddlePaddle 3.2.x: 3.3.x fails on CPU with oneDNN ("ConvertPirAttribute2RuntimeAttribute"),
and without oneDNN the OCR is about 9 times slower.
"""

import html
import json
import multiprocessing as mp
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from rb_locate import AMOUNT, HEAD25, HEAD_WORDS, RUNNING_HEAD, SECTION_END, find_sections, parse_header  # noqa: E402

DPI = 300
PT = DPI / 72


def subset_index(doc, page):
    return doc["subset_pages"].index(page) + 1


def render(pdf, index, dpi, out_dir):
    prefix = Path(out_dir) / f"r{index}"
    subprocess.run(["pdftoppm", "-r", str(dpi), "-gray", "-png", "-singlefile",
                    "-f", str(index), "-l", str(index), str(pdf), str(prefix)], check=True)
    return str(prefix) + ".png"


def digital_boxes(pdf, index):
    """Word boxes of a born-digital page, joined into boxes at column gaps."""
    out = subprocess.run(["pdftotext", "-bbox-layout", "-f", str(index), "-l", str(index), str(pdf), "-"],
                         check=True, capture_output=True, text=True).stdout
    boxes = []
    for line in re.findall(r"<line[^>]*>(.*?)</line>", out, re.S):
        words = [(float(a), float(b), float(c), float(d), html.unescape(t)) for a, b, c, d, t in
                 re.findall(r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">(.*?)</word>', line)]
        seg = []
        for w in words:
            # A gap wider than ~1.2 line heights separates two columns.
            if seg and w[0] - seg[-1][2] > 1.2 * (w[3] - w[1]):
                boxes.append(seg)
                seg = []
            seg.append(w)
        if seg:
            boxes.append(seg)
    result = []
    for seg in boxes:
        x0, y0 = min(w[0] for w in seg) * PT, min(w[1] for w in seg) * PT
        x1, y1 = max(w[2] for w in seg) * PT, max(w[3] for w in seg) * PT
        result.append({"text": " ".join(w[4] for w in seg), "score": 1.0,
                       "x0": round(x0), "y0": round(y0), "x1": round(x1), "y1": round(y1),
                       "yc": (y0 + y1) / 2, "h": y1 - y0})
    return result


_OCR = None


def ocr_boxes(img, fast):
    global _OCR
    if _OCR is None:
        from paddleocr import PaddleOCR
        kw = dict(use_doc_orientation_classify=False, use_doc_unwarping=False,
                  use_textline_orientation=False, enable_mkldnn=True,
                  cpu_threads=int(os.environ.get("RB_CPU_THREADS", "4")))
        if fast:
            kw.update(text_detection_model_name="PP-OCRv5_mobile_det",
                      text_recognition_model_name="latin_PP-OCRv5_mobile_rec")
        _OCR = PaddleOCR(**kw)
    r = _OCR.predict(img)[0].json["res"]
    out = []
    for text, score, (x0, y0, x1, y1) in zip(r["rec_texts"], r["rec_scores"], r["rec_boxes"]):
        out.append({"text": text, "score": round(float(score), 4), "x0": x0, "y0": y0, "x1": x1,
                    "y1": y1, "yc": (y0 + y1) / 2, "h": y1 - y0})
    return out


def lines_of(boxes):
    boxes = sorted(boxes, key=lambda b: (b["yc"], b["x0"]))
    lines = []
    for b in boxes:
        if lines and abs(b["yc"] - lines[-1][0]) < 0.5 * max(b["h"], 1):
            lines[-1][1].append(b)
        else:
            lines.append([b["yc"], [b]])
    return [" ".join(x["text"] for x in sorted(l[1], key=lambda x: x["x0"])) for l in lines]


def task(args):
    kind, work, did, page, is_digital = args
    work = Path(work)
    doc = json.loads((work / "located" / f"{did}.json").read_text(encoding="utf-8"))
    pdf = work / "lists" / f"{did}.pdf"
    index = subset_index(doc, page)
    if kind == "boxes":
        out = work / "boxes" / did / f"p-{page:03d}.json"
        if out.exists():
            return None
        if is_digital:
            boxes = digital_boxes(pdf, index)
        else:
            with tempfile.TemporaryDirectory() as tmp:
                boxes = ocr_boxes(render(pdf, index, DPI, tmp), fast=False)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(boxes, ensure_ascii=False), encoding="utf-8")
        return (did, page, len(boxes))
    # locate: fast OCR, keep only the text lines
    out = work / "ocrlocate" / did / f"p-{page:03d}.json"
    if out.exists():
        return None
    with tempfile.TemporaryDirectory() as tmp:
        boxes = ocr_boxes(render(pdf, index, 150, tmp), fast=True)
    for b in boxes:  # back to 300 dpi coordinates
        for k in ("x0", "y0", "x1", "y1", "yc", "h"):
            b[k] = b[k] * 2
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps({"lines": lines_of(boxes)}, ensure_ascii=False), encoding="utf-8")
    return (did, page, len(boxes))


def update_located(work, did):
    """Add OCR-found sections for the unresolved parties of one document."""
    path = work / "located" / f"{did}.json"
    doc = json.loads(path.read_text(encoding="utf-8"))
    by_page = {f["page"]: f for f in doc["features"]}
    new_sections = []
    for u in doc["unresolved"]:
        feats = []
        for page in u["pages"]:
            lines = json.loads((work / "ocrlocate" / did / f"p-{page:03d}.json").read_text(encoding="utf-8"))["lines"]
            text = "\n".join(lines)
            f = dict(by_page[page])
            f.update({
                "amount_lines": sum(1 for l in lines if AMOUNT.search(l)),
                "head25": bool(HEAD25.search(text) and HEAD_WORDS.search(text)),
                "list_heading": "Ausweis der Spenden" in text or "Spenden, Mitgliedsbeiträge" in text,
                "section_end": bool(SECTION_END.search(text)),
                "party": u["party"],
            })
            if not u["party"]:
                # Read party and section from the scanned page header.
                head = next((l for l in lines[:4] if not RUNNING_HEAD.search(l)), "")
                party, section = parse_header(head)
                f["party"], f["header_section"] = party or (feats[-1]["party"] if feats else ""), section
            feats.append(f)
        for s in find_sections(feats):
            s["signal"] = "ocr"
            new_sections.append(s)
    doc["sections"] += new_sections
    doc["list_pdf_pages"] = sorted({p for s in doc["sections"] for p in s["pages"]})
    doc["status"] = "located"
    path.write_text(json.dumps(doc, ensure_ascii=False, indent=1), encoding="utf-8")
    return new_sections


def main():
    if len(sys.argv) < 3 or sys.argv[1] not in ("locate", "boxes"):
        raise SystemExit(__doc__)
    kind, work, *rest = sys.argv[1:]
    jobs = int(rest[rest.index("--jobs") + 1]) if "--jobs" in rest else 3
    work = Path(work)
    docs = [json.loads(p.read_text(encoding="utf-8")) for p in sorted((work / "located").glob("*.json"))]
    tasks = []
    for doc in docs:
        if kind == "locate":
            if doc["status"] != "needs_ocr_locate":
                continue
            tasks += [(kind, str(work), doc["id"], p, False) for u in doc["unresolved"] for p in u["pages"]]
        else:
            if doc["status"] != "located":
                continue
            feats = {f["page"]: f for f in doc["features"]}
            for p in doc["list_pdf_pages"]:
                digital = not feats[p]["scanned"] and feats[p]["chars"] > 400
                tasks.append((kind, str(work), doc["id"], p, digital))
    print(f"{kind}: {len(tasks)} pages", flush=True)
    done = 0
    with mp.get_context("spawn").Pool(jobs) as pool:
        for r in pool.imap_unordered(task, tasks):
            done += 1
            if done % 50 == 0:
                print(f"  {done}/{len(tasks)}", flush=True)
    if kind == "locate":
        for doc in docs:
            if doc["status"] == "needs_ocr_locate":
                secs = update_located(work, doc["id"])
                print(f"{doc['year']} {doc['drucksache']}: "
                      + (" ".join(f"{s['party'][:14]}:{len(s['pages'])}" for s in secs) or "no lists found"))


if __name__ == "__main__":
    main()
