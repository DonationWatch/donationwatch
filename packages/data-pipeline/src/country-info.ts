import { TrackedCountry } from "@donationwatch/core/types/country";
import { COUNTRIES } from "@donationwatch/core/utils/countries";
import { COUNTRY_CONFIG } from "@donationwatch/core/utils/country-config";
import { Features, hasFeature } from "@donationwatch/core/utils/features";
import fs from "node:fs";
import path from "node:path";

import { REPO_ROOT } from "./paths";
import { getCliFlag, hasCliFlag, resolveCountryInput } from "./utils";

const FEATURE_NAMES: Record<Exclude<Features, Features.None>, string> = {
  [Features.Date]: "Date",
  [Features.Origin]: "Origin",
  [Features.DonorType]: "DonorType",
  [Features.ExternalDonationIds]: "ExternalDonationIds",
  [Features.Donors]: "Donors",
  [Features.DonationType]: "DonationType",
  [Features.DonorRegistrationNumber]: "DonorRegistrationNumber",
  [Features.DonorInterests]: "DonorInterests",
  [Features.ElectionResults]: "ElectionResults",
};

const getFeatureNames = (features: number): string[] =>
  Object.entries(FEATURE_NAMES)
    .filter(([flag]) => hasFeature({ features }, Number(flag) as Features))
    .map(([, name]) => name);

const rawFilter = getCliFlag(["countries", "country"]);

const targets = rawFilter
  ? rawFilter
      .split(",")
      .map((entry) => entry.trim())
      .filter(Boolean)
      .map(resolveCountryInput)
  : [...COUNTRIES].toSorted((a, b) =>
      COUNTRY_CONFIG[a].code.localeCompare(COUNTRY_CONFIG[b].code),
    );

const rows = targets.map((country) => {
  const cfg = COUNTRY_CONFIG[country];
  const codeLower = cfg.code.toLowerCase();
  const loaderDir = `packages/data-pipeline/src/load-data/${codeLower}`;
  const donorMetaPath = `${loaderDir}/donor-meta.ts`;
  const donorInterestsPath = `${loaderDir}/donor-interests.ts`;
  const hasDonorInterests = hasFeature(cfg, Features.DonorInterests);

  return {
    code: cfg.code,
    id: cfg.id,
    minYear: cfg.minYear,
    currency: cfg.currency,
    wikiCountry: cfg.wikiCountry,
    features: getFeatureNames(cfg.features),
    branches: {
      donorInterests: hasDonorInterests,
      pacDiscovery: country === TrackedCountry.unitedstates,
      ukQuarterSocial: country === TrackedCountry.unitedkingdom,
    },
    files: {
      loaderDir,
      donorMeta: fs.existsSync(path.join(REPO_ROOT, donorMetaPath))
        ? donorMetaPath
        : null,
      donorInterests: fs.existsSync(path.join(REPO_ROOT, donorInterestsPath))
        ? donorInterestsPath
        : null,
    },
  };
});

if (hasCliFlag("json")) {
  console.log(JSON.stringify(rows, null, 2));
} else {
  for (const row of rows) {
    const activeBranches = Object.entries(row.branches)
      .filter(([, enabled]) => enabled)
      .map(([name]) => name);
    console.log(
      `${row.code.padEnd(3)} | ${row.id.padEnd(15)} | min:${row.minYear} | ${row.currency} | wiki:${row.wikiCountry} | features:[${row.features.join(", ")}] | branches:[${activeBranches.join(", ") || "standard"}]`,
    );
  }
}
