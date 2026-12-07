import { CONST_LOCALES } from "@donationwatch/core/utils/locales";
import cp from "node:child_process";
import fs from "node:fs";
import path from "node:path";

import { WEB_PUBLIC_DIR } from "../paths";
import { promptCountries } from "../utils";

const log = (...args: unknown[]) =>
  console.log("[social-images:upload]", ...args);

const THUMBNAILS_DIR = path.join(WEB_PUBLIC_DIR, "thumbnails");
const REMOTE = "r2-donationwatch-social-images:donationwatch-social-images";

const useCountries = await promptCountries(
  "What country to upload social media images for?",
);

const includeRules: string[] = [];

for (const locale of CONST_LOCALES) {
  const coverPath = path.join(THUMBNAILS_DIR, locale, "cover.png");
  if (fs.existsSync(coverPath)) {
    includeRules.push(`+ /${locale}/cover.png`);
  } else {
    log(`Skipping missing locale cover: ${coverPath}`);
  }

  for (const country of useCountries) {
    const countryDir = path.join(THUMBNAILS_DIR, locale, country);
    if (fs.existsSync(path.join(countryDir, "cover.png"))) {
      includeRules.push(`+ /${locale}/${country}/**`);
    } else {
      log(`Skipping missing/incomplete country thumbnails: ${countryDir}`);
    }
  }
}

if (includeRules.length === 0) {
  log("No local thumbnails found for the selected countries.");
  process.exit(0);
}

// Legacy donor thumbnails (`donors/<40-hex sha1>.png`) are still referenced by
// already-shared links. Excluded paths are never deleted by `rclone sync`, so
// this rule (first match wins) keeps them on the bucket forever. Do not remove.
const LEGACY_DONOR_THUMBNAIL_RULE = "- /*/*/donors/{{[0-9a-f]{40}}}.png";

const filterRules = `${[LEGACY_DONOR_THUMBNAIL_RULE, ...includeRules, "- *"].join("\n")}\n`;

log(
  `Syncing thumbnails across ${CONST_LOCALES.length} locales and ${useCountries.length} countries`,
);

const result = cp.spawnSync(
  "rclone",
  [
    "sync",
    THUMBNAILS_DIR,
    REMOTE,
    "--progress",
    "--checksum",
    "--fast-list",
    "--transfers",
    "32",
    "--checkers",
    "32",
    "--max-backlog",
    "-1",
    "--s3-no-check-bucket",
    "--s3-no-head",
    "--filter-from",
    "-",
  ],
  {
    input: filterRules,
    stdio: ["pipe", "inherit", "inherit"],
  },
);

if (result.error) {
  throw result.error;
}

if (result.status !== 0) {
  const reason = result.signal
    ? `signal ${result.signal}`
    : `exit code ${result.status ?? "unknown"}`;
  throw new Error(`rclone sync failed with ${reason}`);
}
