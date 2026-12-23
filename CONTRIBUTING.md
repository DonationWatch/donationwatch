# Contributing to DonationWatch

Thank you for your interest in contributing to DonationWatch! This guide will help you understand how to work on different parts of the project.

## Contributor License Agreement

To ensure the project's long-term sustainability and our ability to fund infrastructure through a premium API, we require all contributors to sign a Contributor License Agreement (CLA).

Don't worry, **you retain full copyright to your work**. The CLA simply grants us the necessary rights to keep the project's free web version alive and sustainable.

When you open your first Pull Request, the `@cla-assistant` bot will automatically comment with a link to review and sign the agreement. You can also preview the CLA text here: [https://gist.github.com/CLAassistant/bd1ea8ec8aa0357414e8](https://gist.github.com/CLAassistant/bd1ea8ec8aa0357414e8).

TL;DR: You still own your code. You're just giving us permission to use it, including in our premium services, so we can pay the Cloudflare bills.

## Implementing Fixes & Features in the App

The main application is a [Next.js](https://nextjs.org/) app located in `apps/web/`.

1.  **Setup**: Follow the [README](./README.md) to install dependencies.
2.  **Run**: Use `pnpm dev:turbo` to start the development server.
3.  **Data**: The app relies on generated modules in `packages/data/src/countries/` and JSON files in `apps/web/public/data/`. Without real data, run `pnpm data:fake` and start the app with `FAKE=true pnpm dev:turbo` to work on a fake dataset.
4.  **Standards**: Follow [CODING_STANDARDS.md](./CODING_STANDARDS.md) for UI copy, page layout, and PR review conventions.

## Adding a New Country

Adding a new country is a bigger task than fixing an existing loader (below) — it touches country registration, the flag, translations across every locale file, and a brand-new `DataLoader` subclass, several of which have easy-to-get-wrong steps (never hand-draw the flag SVG, never guess party colors or Wikipedia page IDs).

If you're working with an AI coding agent that supports the Agent Skills format (e.g. Claude Code), point it at [`.agents/skills/add-country-data/SKILL.md`](.agents/skills/add-country-data/SKILL.md) — it walks through the full workflow step by step, including the exact files to touch, the party-discovery trick built into the loader's own error messages, and the gotchas seen across existing loaders. Without an agent, the same file is plain Markdown and works as a manual checklist.

## Working on Data Loaders

Each country has its own data loader located in `packages/data-pipeline/src/load-data/<country_code>/`. These loaders are responsible for scraping or fetching raw data from official sources and normalizing it.

### File Structure

- `packages/data-pipeline/src/load-data/<country>/<country>-loader.ts`: Main loader logic.
  - **Extends**: `DataLoader` class.
  - must implement the abstract members

### Common Tasks

#### Fixing Data Issues

If you spot incorrect data (e.g., a donor name is garbled or a date is wrong):

1.  Locate the country's loader file (e.g., `packages/data-pipeline/src/load-data/de/de-loader.ts`).
2.  Inspect the `transformRawDonation` or `normalizeDonor` methods.
3.  Add specific rules to handle the edge case.

A rule in `normalizeDonor` that matches too much puts donations under the wrong donor. `packages/data-pipeline/tests/donor-merges.test.ts` finds such merges: it fails when a source name and its donor have little in common. Correct the rule, or add the name to `REVIEWED_MERGES` in the test if both names are the same donor. The test does not find wrong merges of similar names.

#### Updating Source URLs

Some official government websites change their URLs frequently (e.g., yearly), while others use stable endpoints. If a loader fails with a 404 error:

1.  Verify the official source URL in a browser.
2.  If the URL has changed, find the `loadYearDataToCache` method in the corresponding loader.
3.  Update the `url` variable or the URL construction logic to match the new source location.

The IT, EU and NL loaders read their file links from the source page on every run, because each new version of a file gets a new URL. If one of them fails with "the page layout may have changed", fix the link pattern in the loader (IT) or its `source-files.ts` (EU, NL) and refresh the saved page under `__fixtures__/` (EU, NL) or the inline test HTML (IT). NL reads one document page per year, so a new year needs a new entry in `documentPages`. The `yearFiles` in the EU and NL loaders are only a fallback for past years that the page no longer lists.

The NL loader also checks every sheet from 2025 on against the per-party totals in the sheet itself (`nl/party-totals.ts`) and fails when the extracted donations do not add up, so `packages/data/tests/party-sums.test.ts` pins only the closed NL years. The EU tables of running years ship no totals, so their expected sums in that test are still updated by hand.

#### Testing Your Changes

To test data loader changes, you need to run the ingestion pipeline:

1.  **Rebuild Data**:

    ```bash
    # Fetches fresh data (slow, hits external servers)
    pnpm data:rebuild

    # OR uses existing cache (fast, good for logic changes)
    pnpm data:rebuild:cached
    ```

2.  **Post-Process**:
    ```bash
    # Generates the final JSON files for the app
    pnpm data:postprocess

    # OR only for the countries you work on (fast). This does not update the
    # global biggest donations and donors on the home page. CI and deploy run
    # the script for all countries.
    pnpm data:postprocess -- --countries=UK
    ```
3.  **Verify**: Start the app (`pnpm dev:turbo`) and check if the data looks correct.

## Adding a Server-Loaded Dataset

Anything a page needs in its server HTML (an `h1` figure, a lead sentence, a meta description) has to be precomputed in `postprocess`. Where it lives depends on when the route renders:

- **On-demand ISR routes** (`generateStaticParams() { return []; }` with `revalidate = false`, such as party, year, donor, and donation pages): write JSON under `apps/web/public/data/<country>/` and read it via `loadServerData` (the Cloudflare `ASSETS` binding) in `packages/data/src/queries/server-loaders.ts` (see `party-donor-stats`, `period-donor-stats`, and `wikipedia/by-pageId`). This keeps large datasets out of the Worker JS bundle. Wrap repeated calls in React `cache()` when both `generateMetadata` and the page read the same file.
- **Prerendered routes** (root/country homepages, sitemaps, and other pages built during `next build`, where `ASSETS` is not available): write a small TypeScript module under `packages/data/src/countries/<country>/` and load it via `loadCountryData` (see `year-donation-stats`).

Precompute only what cannot be derived from existing per-year values. Sums and counts add up across years, so the server can compute them for any year range. Rankings and distinct counts (top donors, number of donors) do not, so a range needs its own entry. `period-donor-stats` therefore covers only single years and legislative periods (`isCanonicalYearRange`), and pages leave those figures out for other ranges.

A new `ASSETS`-loaded dataset touches three places (see `period-donor-stats` as an example):

1.  **Query:** `packages/data/src/queries/get-<name>.ts` with the type, the pure `compute…` function used by postprocess, and a unit test.
2.  **Loader:** `packages/data/src/queries/server-loaders.ts` reading `/data/${country}/<name>.json` via `loadServerData` (and optionally re-exported from `packages/data/src/loader/<name>.ts`).
3.  **Postprocess:** `packages/data-pipeline/src/load-data/postprocess.ts` writes `<name>.json` under `WEB_PUBLIC_DATA_DIR/<country>/`.

For a small build-time module, add the `CountryLoaders` entry in `packages/data/src/loader/country-data-loaders.ts` and write `<name>.ts` with `jsonAsTsModuleWithType` into `DATA_COUNTRIES_DIR/<country>/` instead.

Then run `pnpm data:postprocess` (and `pnpm data:fake --force` for the e2e dataset). Generated files under `apps/web/public/data/` and `packages/data/src/countries/` are gitignored, except for a few tracked modules (`git ls-files packages/data/src/countries/germany` lists them), so a new dataset is not committed.

### Text That Follows the Filters

Page text that summarizes loaded donations and follows the filters (top donors, industry shares, origin totals) must render on the server so server HTML matches hydrated text without layout shift. Use one stats function per page scope (see `YearsDonorsStatsProvider` and `computeYearsDonorsStats` as a reference):

1.  **Stats function:** A pure function in `packages/data/src/queries/` takes donations and returns the stats behind the text. Postprocess and the client call the same function so server and client text agree. If the stats depend on the date (for example the current year), store the clock of the run with them (see `computedAt` in `PartyDonorStats`) and pass it to the client call as `now`.
2.  **Stored result:** Postprocess stores the result for each precomputable page (a field of `period-donor-stats` or `party-donor-stats`). Year ranges without an entry keep `stats` null until the donations load; render the text only when `stats` is set so the server HTML omits zero totals.
3.  **Switch:** The page passes the stored result to its page provider, which calls `useRouteStats(ssrStats, compute)` from `route-donations-context.tsx` (returning stored stats until donations are ready, then the filtered stats). A widget with a single reader can call `useRouteStats` directly.
4.  **Sections:** Text reads `state.stats` from the provider. Charts and opened list details read `state.loadedDonations` (null until ready) or sit inside `RouteDonationsReady` with a loading placeholder.

To add a fact to the text, add a field to the stats function, read it in the section, and regenerate the data as above. Verify with `pnpm ssr:check <path> --hydration` (against `pnpm dev` or a preview URL) for both a single year and a legislative period. It compares the section text with JavaScript off against the hydrated page and fails when server text changes or a section appears only after hydration. Check a country whose data has the new fact. For a new page, add it to `PAGES` in `apps/web/e2e/hydration.spec.ts` so CI runs the same check with the fake dataset.

## Updating Donor Metadata

We maintain a metadata file for each country to link donors to Wikipedia and define relationships between donors (e.g., family members, subsidiaries).

- **Location**: `packages/data-pipeline/src/load-data/<country>/donor-meta.ts`

### Adding/Updating Metadata

You should add entries to the `donorMeta` object, which adheres to the `DonorMetaSource` interface.

```typescript
import type { DonorMetaSource } from "@donationwatch/core/types/donor";

import { RelationKind } from "@donationwatch/core/types/donor";

export const donorMeta: DonorMetaSource = {
  donors: {
    "Donor Name": {
      // Wikipedia Page ID (number)
      wiki: 12345,
    },
    "Another Donor": {
      wiki: 67890,
    },
  },
  relations: [
    // Define relationships between donors
    [
      ["Parent Company", RelationKind.company],
      ["Subsidiary", RelationKind.company],
    ],
    [
      ["Wealthy Individual", RelationKind.family],
      ["Spouse", RelationKind.family],
      ["Family Trust", RelationKind.company],
    ],
  ],
};
```

After modifying this file, run `pnpm data:postprocess` to apply changes. To process only that country, add `-- --countries=<CODE>`.

## Wikipedia Integration

We enrich our data with information from Wikipedia to provide context about parties and donors.

### Syncing Data

To sync Wikipedia articles (fetch excerpts, images, etc.), run:

```bash
pnpm run data:wikipedia
```

This script reads the `wiki` fields from:

- **Parties**: Each party in our data has an optional `wiki` field (number) representing a Wikipedia page ID.
- **Donor Meta**: The donor metadata in `donorMeta.donors` uses the `wiki` field for Wikipedia page IDs.

When you add or update these `wiki` fields, running the `data:wikipedia` script will fetch and update the corresponding excerpts.
