# German Annual Donor List Extractor (`§ 25 Abs. 3 PartG`)

Audit and reproducibility scripts for extracting the annual donor lists from German parties' _Rechenschaftsberichte_ (Bundestag Drucksachen, scanned PDFs) into `../.donations-cache/annual-list-<year>.json`, which [de-loader.ts](../de-loader.ts) and [annual-list.ts](../annual-list.ts) consume.

These scripts are run offline when new annual reports are published rather than during regular data-pipeline runs. They are not packaged as a general-purpose tool.

## Pipeline

1. **`rb_locate.py`** — Downloads report PDFs from an inventory and locates the `§ 25 Abs. 3 PartG` donor-list pages per party.
2. **`rb_ocr.py`** — Extracts positioned text boxes (`pdftotext -bbox-layout` for born-digital pages, PaddleOCR PP-OCRv6 for scans; requires PaddlePaddle 3.2.x on CPU).
3. **`rb_parse.py`** — Parses donor rows (name, address, amount) across the different party table layouts (`semi`, `columns`, `nameaddr`).
4. **`rb_clean.py`** & **`rb_kind.py`** — Strips OCR/header noise, applies page-image-verified fixes from `rb_corrections.json`, and classifies legal entities vs. natural persons.
5. **`rb_names.py`** — Maps spelling variants of the same legal entity to one canonical display name in `rb_company_names.json` (with manual overrides in `rb_aliases.json`).
6. **`rb_person.py`** & **`rb_person_names.py`** — Parses the name of a natural person (surname, given names, titles, name particles; the order per party section is set in `section_formats`) and maps the spellings of one person to one display name in `rb_person_names.json`. A person who is already a donor in the dated Bundestag notices gets the name of the notice donor. A name that two different people share gets the federal state in parentheses, for example "Michael Müller (Hessen)".
7. **`rb_export.py`** — Writes `../.donations-cache/annual-list-<year>.json` with legal entities and natural persons (`"kind": "person"`), and `../donor-name-variants.json`. A row has the name as printed (a company) or in the form "Given Surname" without titles (a person). The merge of several spellings into one donor is not done in the list files: `donor-name-variants.json` holds every spelling with its display name, and `DeLoader.normalizeDonor` applies it to the annual lists and to the dated notices. So the methodology page lists these merges with the other normalizations. Only a name that depends on more than the name (a split of two people with one name, a notice name of one party and year) is written resolved. The address is only the country and, for German postcodes, the postcode (the loader shows the federal state). Streets and cities are not exported. Rows of parties that `de-loader.ts` does not know are skipped with a log line.
8. **`rb_check.py`** — Runs section/sum checks and compares parsed rows against the dated Bundestag notices (and optional external reference tables) to flag discrepancies for manual verification on the page images.

## Checked Tables

- **`rb_corrections.json`** — Row-specific OCR/layout fixes, each verified against the scanned Bundestag page image.
- **`rb_company_names.json`** — Canonical display name mapping per company spelling variant.
- **`rb_aliases.json`** — Manual donor-name aliases.
- **`rb_person_names.json`** — Person display names. The hand-checked parts are `section_formats` (name order per party section), `manual` (single spellings), `key_display` (the spelling to publish when the lists print one person with and without an accent or a nobility word), `key_apart` (different people whose names differ only in an accent or a nobility word), `same_person` (two spellings of one person, each with evidence), and `keep_apart` (two different people: `not_same_as` pairs, and splits of one name by party and postcode). `generated`, `same_key`, `near`, and `notice_link` (list name -> notice donor name, optional per `"<year> <party>"`) are rebuilt by `rb_person_names.py`.

## Run Order

Run from this folder, with `W=../.donations-cache/rechenschaftsberichte` and `N` = the `by-year` folder of the German web data:

```sh
python3 -I rb_check.py $W $N
python3 -I rb_names.py $W $N
python3 -I rb_person_names.py $W $N
python3 -I rb_export.py $W
```

Then rebuild the German data (`pnpm data:rebuild:cached -- --countries=DE --years=all`, `pnpm data:wikipedia -- --countries=DE`, `pnpm data:postprocess -- --countries=DE`). The outputs must not change with `PYTHONHASHSEED`.
