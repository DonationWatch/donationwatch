# CODING_STANDARDS.md

Judgement-call standards for writing and reviewing UI copy, i18n strings, page layouts, and shared components. Mechanical checks (`oxfmt`, `oxlint`, `tsc`, `test:i18n`) already enforce formatting, imports, package boundaries, types, and translation key parity.

## Editorial & Copy

- **US English:** Use US spelling (`normalized`, `visualization`, `organization`, `color`) consistently across `apps/web/src/messages/en.json` and English docs.
- **Neutral & Verifiable:** Serve students, journalists, watchdogs, data scientists, and voters with plain, factual copy free of partisan framing or speculation about donor intent. Cite official government sources, state inclusion/exclusion rules, and distinguish raw records from enriched fields (Wikipedia links, donor relations).
- **Scannable Prose:** Write short sentences with concrete examples, tables, and clear headings. Use commas, colons, or parentheses for clause breaks, and render currency sums in regular font weight inside prose paragraphs.

## UI & Semantics

- **Heading Hierarchy:** Ensure every route renders a single semantic `<h1>`. Shared section components reused across overview and subpages must parameterize the heading level (e.g., `headingAs?: "h1" | "h2"`).
- **Section Anchors & Colors:** Give `ArticleSection` blocks explicit ASCII `id`s so non-Latin locales anchor cleanly. Render non-interactive text and lists in the default foreground color.
- **Control Placement:** Place static introductory copy above interactive controls and dynamic or filtered content below.

## Types & Cross-File Consistency

- **Domain Types:** Prefer existing enums and union types (`TrackedCountry`, `ConstLocale`, `Features`, or narrow string unions for region/category codes) over unconstrained `string` in data modules.
- **Label-to-Data Parity:** When adding or removing items in curated lists (citations, methodology notes, feature tables), verify section titles and descriptions still match the actual entries.
- **Cross-Page Anchors:** Keep deep-link fragments (e.g., `/about#sec-citations`) synchronized with their target section `id`s.
