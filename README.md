# DonationWatch

Official source for [DonationWatch](https://donation.watch/), a political party donation tracker.

A Next.js application for tracking and visualizing political party donations across multiple countries.

> [!NOTE]
> This is a hobby project that grew over time, so please expect some ugly code here and there. Be kind!

## License

- **Code**: Licensed under the [GNU Affero General Public License v3.0](./LICENSE) (AGPL-3.0)
- **Generated Data** (contents of `packages/data/src/countries/`): What DonationWatch adds (normalization, IDs, compilation) is licensed under the [Creative Commons Attribution 4.0 International License](./LICENSE-DATA) (CC BY 4.0). The records of each official source stay under that source's terms, which can require a credit line, a share-alike license (Estonia: CC BY-SA 4.0), or restrict reuse. The terms are recorded per country in [`packages/core/src/utils/source-terms.ts`](packages/core/src/utils/source-terms.ts) and listed in [`llms.txt`](https://donation.watch/llms.txt) and on each country's methodology page.

## Contributing

We welcome contributions! However, we require all contributors to sign a Contributor License Agreement (CLA) via CLA Assistant. This ensures the project's long-term sustainability and our ability to fund infrastructure through a premium API. For more details, please see our [Contributing Guide](CONTRIBUTING.md).

## Support the Project

_donation.watch_ is a passion project built to make global political financing transparent. It is free, open-source, and has no ads or paywalls.

However, running the infrastructure (servers, domains, privacy services) comes with monthly out-of-pocket costs. If you find this dataset useful for your research, journalism, or personal interest, consider chipping in to help cover the server bills:

<a href="https://www.buymeacoffee.com/donation.watch">
  <img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me A Coffee" width="150" height="45" />
</a>

_Note: This is purely a voluntary tip to keep the servers running. There are no premium features or commercial services in return._

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) >= 24
- [pnpm](https://pnpm.io/) 12 (package manager; the exact version is pinned in `packageManager` in `package.json`)
- [libreoffice](https://www.libreoffice.org/) (for converting odt to csv in some data loaders)
- [oxipng](https://github.com/oxipng/oxipng) (for optimizing PNG images)

### Local Development

This repository does not include cached data assets from governmental or third-party sources to avoid licensing issues. To run the project locally, generate a fake dataset and start the app on it.

```bash
# Install dependencies
pnpm install

# Generate the fake dataset (kept apart from real data)
pnpm data:fake

# Run the development server (with Turbopack) on the fake dataset
FAKE=true pnpm dev:turbo

# Or run with Node inspector for debugging
pnpm dev:debug
```

The app will be available at `http://localhost:3000`.

`pnpm build`, `pnpm typecheck` and the unit tests read the real dataset in `packages/data/src/countries/` and `apps/web/public/data/`, so they need real data (`pnpm data:rebuild`). CI fills those directories with fake data instead, see `.github/workflows/nodejs.yml`.

### Other Commands

```bash
# Build for production
pnpm build

# Run E2E tests (run 'pnpm exec playwright install chromium' first if not installed).
# They generate their own fake dataset and start their own dev server (port
# 3001), so real data and a running `pnpm dev:turbo` are left alone.
pnpm test:e2e

# Run one spec file without compiling every route first
E2E_SKIP_WARMUP=1 pnpm test:e2e donation.spec.ts

# Run E2E tests in interactive UI mode
pnpm test:e2e:ui

# Run unit tests
pnpm test:unit

# Run unit tests, skipping the ones that only hold for real data
pnpm test:unit:fake

# Run translation integrity tests
pnpm test:i18n

# Lint the codebase
pnpm lint

# Check code formatting / format code
pnpm fmt:check
pnpm fmt
```

## Project Structure

The repository is organized as a pnpm + Turborepo monorepo:

```
apps/
└── web/                      # Next.js web application (@donationwatch/web)
    ├── src/                  # App Router pages, layouts, domain components, i18n messages
    ├── public/               # Static assets and postprocessed JSON data
    └── e2e/                  # Playwright end-to-end tests
packages/
├── core/                     # Pure domain types, config, and utilities (@donationwatch/core)
├── ui/                       # Shared UI primitives and styling utilities (@donationwatch/ui)
├── data/                     # Generated country datasets, loaders, and queries (@donationwatch/data)
└── data-pipeline/            # CLI data loaders, postprocessor, social images, and icons (@donationwatch/data-pipeline)
```

## Architecture

### Core Data Types

The application is built around two primary data types defined under `packages/core/src/types/`:

- `Donation` (`@donationwatch/core/types/donation`) - Represents a single donation
- `Party` (`@donationwatch/core/types/party`) - Represents a political party

There's also `packages/core/src/types/country.ts`, `packages/core/src/utils/countries.ts`, and `packages/core/src/utils/country-config.ts` containing the country configurations and metadata for all supported countries:

- `CountrySourceConfig` / `CountryConfig` - (in `packages/core/src/types/country-config.ts`) Define per-country configuration: `CountrySourceConfig` (populated by `COUNTRY_CONFIG` in `packages/core/src/utils/country-config.ts`) carries pipeline-only regex filters and source metadata, while `CountryConfig` is the stripped runtime shape consumed by the web app.
- `TrackedCountry` / `COUNTRY_CODES` - (in `packages/core/src/types/country.ts` and `packages/core/src/utils/countries.ts`) Provide lightweight enums and mappings safe for client bundle consumption.

## Data Pipeline

**This project does not use a database.** All data is pre-generated and stored as static JSON files.

> [!NOTE]
> Note on Data Privacy:
> This repository contains logic to anonymize specific donors upon request.
> However, the raw data is sourced from public government records.
> While https://donation.watch honors removal requests on our hosted platform, we cannot remove data from the official government sources, nor can we enforce this anonymization if you run this scraper independently.

### Data Loading (`packages/data-pipeline/src/load-data/`)

The data pipeline consists of two main steps:

#### 1. Data Loaders

To work with real data, you need to fetch it from the sources.

```bash
# Fetch data from remote sources (default: last 3 years)
pnpm data:rebuild

# Use previously cached data (skip fetching)
pnpm data:rebuild:cached
```

By default, `data:rebuild` only fetches data for the last couple of years to avoid spamming government servers with requests. Working locally, you typically only need to sync deeply once, and then sync recent years.

When working on extraction logic, use `data:rebuild:cached` to reuse previously downloaded assets without hitting the network.

Each country has its own loader (e.g., `de/de-loader.ts`, `uk/uk-loader.ts`) that:

- Fetches donation data from official government or election commission APIs
- Normalizes the data into the common `Donation` format
- Caches raw data locally for faster subsequent runs

> For United States (FEC) specific details on Super PAC / JFC discovery and party affiliations, see [`packages/data-pipeline/src/load-data/us/README.md`](packages/data-pipeline/src/load-data/us/README.md).

> Adding support for a brand-new country? See [CONTRIBUTING.md § Adding a New Country](CONTRIBUTING.md#adding-a-new-country) for the full step-by-step guide.

> [!IMPORTANT]
> The data loaders (step 1) only download and normalize the raw data. You **must** run the postprocessing script (step 2) afterwards to generate the final JSON files used by the application regarding aggregated statistics, rankings, and metadata.

#### 2. Postprocessing

```bash
pnpm data:postprocess
```

To process only some countries, add `-- --countries=<CODES>` (for example `pnpm data:postprocess -- --countries=UK,DE`). With the flag, the script does not update the global biggest donations and donors on the home page. CI and `pre-deploy` run the script without the flag.

The `postprocess.ts` script transforms the raw donation data into optimized JSON files for the frontend:

- Builds party statistics and yearly sums
- Generates biggest donors and donations rankings
- Creates donor ID mappings and metadata
- Pre-builds Wikipedia data
- Processes GeoJSON for map visualizations

The generated files are written to `packages/data/src/countries/` and `apps/web/public/data/` and are imported by the Next.js app via `@donationwatch/data`.

## Deployment

The web app deploys to Cloudflare using OpenNext and Cloudflare Workers Builds:

- **Root directory:** `/`
- **Build command:** `pnpm run pre-deploy && pnpm run cf:build`
- **Deploy command:** `pnpm -C apps/web exec wrangler deploy`
- **Watch paths (Include):** `apps/web/**`, `packages/core/**`, `packages/data/**`, `packages/ui/**`, `pnpm-lock.yaml`
- **Watch paths (Exclude):** `packages/data-pipeline/**`, `.github/**`, `**/*.md`

Local OpenNext preview and deploy commands:

```bash
# Build and preview locally
pnpm cf:preview

# Build and deploy
pnpm cf:deploy
```
