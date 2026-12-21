# German Annual Donor List Extractor (`§ 25 Abs. 3 PartG`)

Audit and reproducibility scripts for extracting the annual donor lists from German parties' _Rechenschaftsberichte_ (Bundestag Drucksachen, scanned PDFs) into `../.donations-cache/annual-list-<year>.json`, which [de-loader.ts](../de-loader.ts) and [annual-list.ts](../annual-list.ts) consume.

These scripts are run offline when new annual reports are published rather than during regular data-pipeline runs. They are not packaged as a general-purpose tool.

## Pipeline

1. **`rb_locate.py`** — Downloads report PDFs from an inventory and locates the `§ 25 Abs. 3 PartG` donor-list pages per party.
2. **`rb_ocr.py`** — Extracts positioned text boxes (`pdftotext -bbox-layout` for born-digital pages, PaddleOCR PP-OCRv6 for scans; requires PaddlePaddle 3.2.x on CPU).
3. **`rb_parse.py`** — Parses donor rows (name, address, amount) across the different party table layouts (`semi`, `columns`, `nameaddr`).
4. **`rb_clean.py`** & **`rb_kind.py`** — Strips OCR/header noise, applies page-image-verified fixes from `rb_corrections.json`, and classifies legal entities vs. natural persons.
5. **`rb_names.py`** — Maps spelling variants of the same legal entity to one canonical display name in `rb_company_names.json` (with manual overrides in `rb_aliases.json`).
6. **`rb_export.py`** — Writes `../.donations-cache/annual-list-<year>.json` (currently legal entities only; no street addresses).
7. **`rb_check.py`** — Runs section/sum checks and compares parsed rows against the dated Bundestag notices (and optional external reference tables) to flag discrepancies for manual verification on the page images.

## Checked Tables

- **`rb_corrections.json`** — Row-specific OCR/layout fixes, each verified against the scanned Bundestag page image.
- **`rb_company_names.json`** — Canonical display name mapping per company spelling variant.
- **`rb_aliases.json`** — Manual donor-name aliases.
