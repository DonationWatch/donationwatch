import { currentYear } from "@donationwatch/core/utils/date";
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

import {
  DATA_COUNTRIES_DIR,
  REPO_ROOT,
  TASK_DATA_DIR,
  WEB_PUBLIC_DATA_DIR,
} from "../paths";
import { hasCliFlag } from "../utils";

/**
 * Generates and postprocesses the fake dataset the Playwright tests run on.
 * Skips the work when the dataset is already up to date; `--force` rebuilds.
 */

// Everything the fake dataset is derived from. Generated data is excluded.
const SOURCE_DIRS = [
  "packages/core/src",
  "packages/data/src",
  "packages/data-pipeline/src",
];
const GENERATED_DIRS = new Set([
  "countries",
  "countries-fake",
  "data",
  "data-fake",
]);

const STAMP_FILE = path.join(WEB_PUBLIC_DATA_DIR, ".sources-hash");

const hashSources = async (): Promise<string> => {
  const hash = createHash("sha256");
  // fake donations are generated up to the current year
  hash.update(currentYear());

  const visit = async (dir: string): Promise<void> => {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (entry.name.startsWith(".") || GENERATED_DIRS.has(entry.name)) {
        continue;
      }
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await visit(file);
      } else {
        const { mtimeMs, size } = await fs.stat(file);
        hash.update(`${file}:${mtimeMs}:${size}\n`);
      }
    }
  };
  for (const dir of SOURCE_DIRS) {
    await visit(path.join(REPO_ROOT, dir));
  }
  return hash.digest("hex");
};

const outputsExist = (
  await Promise.all(
    [DATA_COUNTRIES_DIR, TASK_DATA_DIR, WEB_PUBLIC_DATA_DIR].map((dir) =>
      fs.access(dir).then(
        () => true,
        () => false,
      ),
    ),
  )
).every(Boolean);

const sourcesHash = await hashSources();
const previousHash = await fs.readFile(STAMP_FILE, "utf8").catch(() => "");

if (outputsExist && previousHash === sourcesHash && !hasCliFlag("force")) {
  console.log("Fake dataset is up to date (pass --force to regenerate).");
} else {
  await fs.rm(STAMP_FILE, { force: true });
  await import("./generate-fake-data");
  await import("../load-data/postprocess");
  await fs.writeFile(STAMP_FILE, sourcesHash);
  console.log("Fake dataset generated.");
}
