---
name: refresh-country-data
description: Refresh live political-donation data for one or more countries — fetching remote sources, resolving unknown parties and US PACs, sweeping new donor interests and verified Wikipedia page IDs, and running postprocess. Use when reloading or updating an existing country's donation dataset.
---

Reload live donation data for one or more existing countries, bring metadata in sync, and leave generated data ready to commit and deploy.

All pipeline scripts accept unified CLI flags (`--countries=<CODES>`, `--country=<CODE>`, `--years=<YYYY>`, `--year=<YYYY>`, `--quarter=<YYYY-Q#>`, `--mode=<MODE>`, `--top=<N>`, `--force`). Pass 2-letter codes (`UK`, `US`, `DE`) or country IDs (`unitedkingdom`).

## 1. Confirm scope and inspect country branches

Ask the invoker:

- Which country or countries to reload.
- Which year(s) to fetch live (default: current year; ask explicitly if older years need re-fetching for backdated revisions).

Run the capability lookup so branches come from live config rather than memory:

```bash
pnpm -C packages/data-pipeline country:info -- --countries=<CODES> --json
```

**Done when:** target countries, years, and active `branches` (`donorInterests`, `pacDiscovery`, `ukQuarterSocial`) and `files` paths are known.

## 2. Fetch live data and rebuild

```bash
pnpm run data:rebuild -- --countries=<CODES> --years=<YEARS>
```

Inspect the end-of-run `=== Rebuild Summary ===` block (row/amount deltas, coverage, top donors) and watch for two stop-gates:

- **Unknown parties:** If `expectNoUnknownParties` throws `N unknown parties`, stop immediately. Show the user each unknown party with its sum and donation count, and ask whether to register it in the loader's `parties` map or filter it out.
- **US unmapped PAC alert:** If the US loader logs `⚠️ [US Loader Audit]`, handle it in Step 3 before continuing.

**Done when:** `data:rebuild` exits `0` for every target country with no unresolved unknown parties.

## 3. Country-specific enrichment branches

Run only the branches enabled in Step 1's `country:info` output.

### Branch A: US PAC affiliations (`branches.pacDiscovery === true`)

Read `packages/data-pipeline/src/load-data/us/README.md`, then run:

```bash
pnpm -C packages/data-pipeline us:discover-pacs -- --year=<YEAR>
```

Categorize every committee above threshold into `packages/data-pipeline/src/load-data/us/pac-affiliations.ts` (`DEM`, `REP`, `NON`, `EXCLUDED_COMMITTEES`, or `CONDUIT_COMMITTEES`). Ask the user if any committee's affiliation is ambiguous.

**Done when:** `us:discover-pacs -- --year=<YEAR>` exits `0`.

### Branch B: Donor interest groups (`branches.donorInterests === true`)

Audit the refreshed year (or quarter) for unmapped top donors:

```bash
pnpm -C packages/data-pipeline interests:report -- --country=<CODE> --year=<YEAR> --mode=unmapped --top=40
```

- Skip public funding bodies (parliaments, electoral commissions) and bequests/estates (`IsBequest = True` in UK CSV).
- Flag near-duplicate donor names or missing aliases of already-mapped donors (e.g. `Daniel` vs `Danny`, with/without `The` or `LLP`).
- Research remaining major private donors and add `PolicyInterestTag` / `AttributionRole` entries to `files.donorInterests` (tags live in `packages/core/src/types/interests.ts`). Leave donors unmapped when no clear industry/advocacy tie exists.

**Done when:** every major non-bequest private donor in the refreshed period is either mapped in `files.donorInterests` or explicitly noted as having no verifiable sector tie.

## 4. Wikipedia `pageid` sweep

Audit top donors in the refreshed year (or quarter) missing a `wiki` entry:

```bash
pnpm -C packages/data-pipeline interests:report -- --country=<CODE> --year=<YEAR> --mode=missing-wiki --top=50
```

For each notable donor (companies, unions, think tanks, politicians, peers, prominent businesspeople, public bodies) or missing alias of an existing `donor-meta.ts` entry:

1. Batch-query the country's Wikipedia (`wikiCountry` from `country:info`) with `action=query&redirects=1&prop=extracts&exintro&explaintext&exsentences=2&format=json&titles=...` (up to 20 titles per request).
2. **Verify identity before adding:** confirm full name (including middle names/initials), country, and role/entity match the donor. Skip any ambiguous match.
3. Add verified `wiki: <pageid>` entries to `files.donorMeta`.

Sync only the newly added `pageid`s (cached entries are reused automatically; pass `--force` only to refresh all):

```bash
pnpm run data:wikipedia -- --countries=<CODES>
```

Review every `+ <pageid> (<donor>) -> <title> :: <lead>` line printed by `data:wikipedia` and remove any mismatch immediately.

**Done when:** `data:wikipedia` exits `0` and every newly added `pageid` has been verified against its printed lead extract.

## 5. Final sync and verification

If Steps 2–4 modified any loader, party, PAC, interest, or `donor-meta.ts` file, rebuild from cache and post-process:

```bash
pnpm run data:rebuild:cached -- --countries=<CODES> --years=<YEARS>
pnpm run data:postprocess -- --countries=<CODES>
pnpm -C packages/data-pipeline typecheck
```

If loader code (not just metadata) changed, also run `pnpm run test:unit`.

**Done when:** `data:rebuild:cached`, `data:postprocess`, and `typecheck` all exit `0`.

## 6. Report and optional follow-ups

Report to the user:

- Updated totals, deltas, and interest/wiki coverage for the refreshed period.
- All newly added parties, PACs, interest mappings, and Wikipedia `pageid`s (plus any intentionally skipped bequests or ambiguous donors).
- Next optional steps when relevant:
  - UK quarterly social thread (`branches.ukQuarterSocial`): `pnpm -C packages/data-pipeline generate-social-media:uk <YYYY-Q#>` (runs before commit).
  - Generic refresh post: `pnpm -C packages/data-pipeline generate-social-media -- --countries=<CODES>` (must run **after** committing, since it diffs against the previous Git revision).
  - Enterprise API ingest: `pnpm run api:db:ingest:remote`.
