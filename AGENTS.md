# AGENTS.md

[DonationWatch](https://donation.watch/) is an open-source Next.js monorepo (`pnpm` workspaces + Turborepo) tracking political party donations across countries. Country loaders (`packages/data-pipeline/src/load-data/`) pre-generate all web data into static files under `packages/data/src/countries/` and `apps/web/public/data/` (no runtime web database).

## Architecture Invariants

- **UI Primitives:** Add `@donationwatch/ui` components (`packages/ui/src/components/*`) via `pnpm dlx shadcn@latest add <component>`. Active states use `@base-ui/react` attributes (`data-pressed`, `aria-pressed`, `data-checked`).
- **Article Pages:** Use `ArticleWithToc`, `ArticleHeader`, `ArticleTitle`, `ArticleLead`, and `ArticleSection` from `apps/web/src/components/layout/article.tsx` for multi-section prose, docs, and tool pages.
- **Country Features:** Gate country-specific behavior with `Features` (`packages/core/src/utils/features.ts`) and `hasFeature(country, Features.<Flag>)` configured in `packages/core/src/utils/country-config.ts`.
- **Server-Loaded Country Data:** Dynamically `import()` optional per-country datasets inside Server Components (`page.tsx`) gated by `hasFeature(...)`, then pass data as props so client bundles stay country-agnostic.
- **Server-Rendered Filter Text:** When adding or changing page text that depends on loaded or filtered donations, read "Text That Follows the Filters" in [CONTRIBUTING.md](CONTRIBUTING.md) so the server renders it via `useRouteStats`.
- **Scoped Client Translations & Locales:** When a Client Component reads a non-layout namespace, list it in `<ScopedIntl namespaces={[...]}>` (or `<CountryScopedIntl>` below `CountryScope`) from `apps/web/src/components/i18n/scoped-intl.tsx` in the route's `layout.tsx` or `page.tsx`—`tsrs` will not catch a missing route scope. Use `useLocale()` for URL paths and `useBrowserBasedLocale()` for number, currency, and date formatting.
- **Stable Entity IDs:** Party, donor and donation IDs (`pty_`/`dnr_`/`txn_<cc>_<16 chars>`) come only from `packages/core/src/utils/entity-id.ts`; `txn_` IDs are computed, never stored (their only stored input is `DonationField.DuplicateIndex`). Never change its `dw1:` hash inputs, `normalizeName`, the base32 encoding or a country's ID code; a new scheme needs a new version tag. The legacy SHA-1 donor table (`/data/{country}/legacy-donor-ids/`) and old `donors/<40-hex>.png` thumbnails back permanent redirects of shared links and must never be removed.
- **Dataset Paths:** Pipeline code reads and writes generated data through `packages/data-pipeline/src/paths.ts` (`DATA_COUNTRIES_DIR`, `TASK_DATA_DIR`, `WEB_PUBLIC_DATA_DIR`, `taskDataFile`), so a `--dataset=fake` run (`pnpm data:fake`, which `pnpm test:e2e` runs itself) lands in the `*-fake` sibling directories and leaves real data untouched.
- **Data Pipeline CLI Flags:** Pass per-run inputs to `packages/data-pipeline` scripts via CLI flags (`--countries`, `--country`, `--years`, `--year`, `--quarter`, `--mode`, `--top`, `--force`), reserving env vars for runtime state (`CI`, `FETCH_FROM_REMOTE`, API keys).

## Context Pointers

- **Building or restyling UI (pages, sections, cards, charts, colors, spacing, dark mode):** Read [DESIGN.md](DESIGN.md).
- **Writing or reviewing UI copy, i18n strings, page layouts, shared components, or middleware rewrites:** Read [CODING_STANDARDS.md](CODING_STANDARDS.md).
- **Project setup, workspace structure, or data pipeline overview:** Read [README.md](README.md).
- **Data loader maintenance, adding a server-loaded dataset, donor metadata, or Wikipedia sync:** Read [CONTRIBUTING.md](CONTRIBUTING.md).
