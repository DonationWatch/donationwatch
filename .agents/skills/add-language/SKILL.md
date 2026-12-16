---
name: add-language
description: Add a new UI language (locale) to donationwatch — chunking en.json for parallel subagent translation with a shared glossary, wiring the locale across core, web, and data-pipeline, and passing i18n/type/unit checks. Use when adding a new translation language or locale to donationwatch. Does not cover adding or editing keys in already-supported locales.
---

# Adding a Language

`apps/web/src/messages/en.json` exceeds 100 KB, so translating it in one agent turn burns quadratic input tokens and risks truncation. Instead, split by top-level namespace, translate chunks in parallel with a shared glossary, merge in `en.json` key order, and wire the locale across the monorepo.

Editorial tone, ICU plural rules, and rich-text tag rules live in [`CODING_STANDARDS.md`](../../../CODING_STANDARDS.md) — read its Editorial & Copy section before step 2.

## Steps

### 1. Confirm locale code and plural categories

Choose the 2-letter BCP 47 code matching `packages/core/src/utils/locales.ts` (e.g. `pt`, `it`, `fi`; `useBrowserBasedLocale()` handles regional formatting at runtime). If the language has regional variants (e.g. Brazilian vs. European Portuguese), confirm the target variant with the user.

Query `Intl.PluralRules` for the exact categories `check-plurals.ts` requires:

```bash
node -e 'const pr = new Intl.PluralRules("<locale>"); const s = new Set(); for (let i = 0; i <= 1000; i++) s.add(pr.select(i)); console.log([...s], "1.5:", pr.select(1.5));'
```

Completion criterion: you have the confirmed 2-letter locale code, regional variant (if any), and the exact list of required plural categories (`one`, `few`, `many`, `zero`, `other`).

### 2. Split `en.json` and define a shared glossary

Write 4–5 balanced chunks (~20–25 KB each) to a scratch directory by top-level key (`home` alone, `party` alone, `methodology`/`donor`/`donors`/`interests`/`origin`, `privacy`/`transparency`/`enterprise`/`about`/`page_title`/`root`/`state`/`compare_parties`/`countries`/`ref_countries`, and remaining keys).

Draft a 12–20 term domain glossary for the target language (_political party_, _party donation_, _donor_, _legislative period_, _preliminary data_, _disclosure threshold_, _in-kind donation_, _monetary donation_, _donor interests_, _party committees_, _official source_, _bulk export_).

Completion criterion: every top-level key of `en.json` appears in exactly one chunk file, and the glossary covers all recurring domain terms.

### 3. Translate chunks in parallel subagents

Spawn one subagent per chunk using the **same model family** across all chunks of a language so tone stays uniform. Give each subagent its input/output chunk path, the shared glossary, the required plural categories from step 1, and these invariants:

- Keep every JSON key, ICU placeholder (`{count}`, `{formattedCount}`, `{country}`, `{minAmount}`, etc.), and brand/source name unchanged.
- Keep every ICU `plural` and `select` block from `en.json` with all required categories from step 1.
- Keep placeholders at the same nesting level inside `select` branches as `en.json` (`i18n-check` compares top-level arguments per `select` branch against `en.json`).
- Write every rich-text tag as a matching open/close pair (`<party></party>`), matching `en.json`.
- Validate the output chunk parses cleanly as JSON.

Completion criterion: every chunk file exists, parses as valid JSON, and preserves every key from its English chunk.

### 4. Merge chunks into `apps/web/src/messages/<locale>.json`

Merge all translated chunks deterministically using `Object.keys(en)` to preserve `en.json` key order, writing `JSON.stringify(ordered, null, 2) + "\n"` to `apps/web/src/messages/<locale>.json`.

Completion criterion: `apps/web/src/messages/<locale>.json` exists with the exact top-level key set and order of `en.json`.

### 5. Wire the locale across the monorepo

Find every locale-keyed map and test in the workspace rather than relying on memory:

```bash
rg -n "CONST_LOCALES|Record<.*Locale|\"fr\"|'fr'|fr:" packages/ apps/ --glob '!**/messages/**' --glob '!**/data/**' --glob '!**/public/**'
```

Update every hit, including:

- `packages/core/src/utils/locales.ts` — add `<locale>` to `LOCALES` and `CONST_LOCALES`.
- `apps/web/src/components/layout/lang-switch.tsx` — add the language's autonym (e.g. `Português`, `Italiano`).
- Inline locale maps such as `apps/web/src/app/[locale]/other-countries/page.tsx` and `apps/web/src/app/[locale]/fun/page.tsx`.
- `packages/data-pipeline/src/social-media/generate-social-media-posts.ts` — add `messageTranslations.<locale>` and point any matching tracked country in `countryTranslations` to `<locale>`.
- `apps/web/public/sitemap_index.xml` — add `<loc>https://donation.watch/sitemap/<locale>.xml</loc>`.
- `apps/web/src/utils/meta.test.ts` — add `<locale>` to expected `generateAlternates` maps.

Completion criterion: every locale-keyed record and test returned by the search includes `<locale>`.

### 6. Verify and format

Run, in order:

```bash
pnpm --filter @donationwatch/web test:i18n
pnpm --filter @donationwatch/web test:unit
pnpm --filter @donationwatch/core typecheck && pnpm --filter @donationwatch/data-pipeline typecheck && pnpm --filter @donationwatch/web typecheck
pnpm exec oxfmt --check <modified-and-added-files>
```

If `test:i18n` reports `Error in select: Expected argument to contain ...`, move the named placeholder out of the nested `plural` block (or into it) to match `en.json`'s nesting in that `select` branch.

Completion criterion: all four commands exit `0` with no missing keys, invalid translations, plural errors, self-closing tags, type errors, or formatting diffs.
