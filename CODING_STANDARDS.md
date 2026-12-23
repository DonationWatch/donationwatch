# CODING_STANDARDS.md

Judgement-call standards for writing and reviewing UI copy, i18n strings, page layouts, shared components, and tests. Mechanical checks (`oxfmt`, `oxlint`, `tsrs`, `test:i18n`) already enforce formatting, imports, package boundaries, types, and translation key parity. To read a page's server HTML as a crawler without JavaScript does, run `pnpm ssr:check <path-or-url>`.

## Editorial & Copy

- **US English:** Use US spelling (`normalized`, `visualization`, `organization`, `color`) consistently across `apps/web/src/messages/en.json` and English docs.
- **Neutral & Verifiable:** Serve students, journalists, watchdogs, data scientists, and voters with plain, factual copy free of partisan framing or speculation about donor intent. Cite official government sources, state inclusion/exclusion rules, and distinguish raw records from enriched fields (Wikipedia links, donor relations).
- **Disclosure Threshold:** A sentence that states a donation total or count names the country's disclosure threshold, `minPublicDonationAmount` ("… from 1,904 disclosed donations over €35K"). A total without it reads as all money received. Countries without `Features.Donors` publish one total per party and year: use the `_total` message there, which has no donation count and names the threshold as a yearly party total.
- **Plurals:** A number next to a noun goes through an ICU `plural` in every locale. The caller passes the raw number to select the form and a browser-locale string to show it, because `#` formats with the route locale: `{count, plural, one {{formattedCount} donor} other {{formattedCount} donors}}`. Each plural has every form the locale needs for whole numbers (Czech and Croatian `few`, Ukrainian `few` and `many`, Latvian `zero`, plus fractional `many` for decimal counts like `mean`). `test:i18n` (`apps/web/scripts/i18n/check-plurals.ts`) checks all three: it flags a number or `#` before a countable noun outside a `plural` on that number in `en.json`, requires every other locale to keep every `plural` from `en.json`, and flags any `plural` that lacks a required form in any locale.
- **Rich-Text Tags:** A tag in a message is written as a pair, `<party></party>`, also when it has no content. `next-intl` renders a self-closing `<party/>` as literal text. `test:i18n` (`apps/web/scripts/i18n/check-rich-tags.ts`) flags self-closing tags in every locale.
- **Scannable Prose:** Write short sentences with concrete examples, tables, and clear headings. Use commas, colons, or parentheses for clause breaks, and render currency sums in regular font weight inside prose paragraphs.

## UI & Semantics

- **Heading Hierarchy:** Every route renders one `<h1>` and a lead paragraph in its server HTML; `server-html.spec.ts` checks this for every route. Shared section components reused across overview and subpages must parameterize the heading level (e.g., `headingAs?: "h1" | "h2"`).
- **Section Anchors & Colors:** Give `ArticleSection` blocks explicit ASCII `id`s so non-Latin locales anchor cleanly. Render non-interactive text and lists in the default foreground color.
- **Control Placement:** Place static introductory copy above interactive controls and dynamic or filtered content below.

## Types & Cross-File Consistency

- **Domain Types:** Prefer existing enums and union types (`TrackedCountry`, `ConstLocale`, `Features`, or narrow string unions for region/category codes) over unconstrained `string` in data modules.
- **Label-to-Data Parity:** When adding or removing items in curated lists (citations, methodology notes, feature tables), verify section titles and descriptions still match the actual entries.
- **Cross-Page Anchors:** Keep deep-link fragments (e.g., `/about#sec-citations`) synchronized with their target section `id`s.

## Tests

- **Rewrite Outcome:** A middleware rewrite that hands a value to a route (locale, id, format) is covered by a Playwright test that requests the public URL and asserts the response. The route receives the URL from before the rewrite, so a unit test on the rewrite target passes while the route never sees the value (`/de/donation/{id}?format=json` served the English record this way).
