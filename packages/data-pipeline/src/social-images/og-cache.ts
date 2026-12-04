import type { TrackedCountry } from "@donationwatch/core/types/country";
import type { ImageLocale } from "@donationwatch/core/utils/locales";

import fsSync from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_CACHE_PATH = path.resolve(
  __dirname,
  "../../out/og-hash-cache.json",
);

export type HashCache = Record<string, string>;

export const rootCoverCacheKey = (locale: ImageLocale): string =>
  `${locale}/cover.png`;

export const countryImageCacheKey = (
  locale: ImageLocale,
  country: TrackedCountry,
  relPath: string,
): string => `${locale}/${country}/${relPath}`;

export const loadHashCache = async (
  cachePath: string = DEFAULT_CACHE_PATH,
): Promise<HashCache> => {
  try {
    const raw = await fs.readFile(cachePath, "utf8");
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as HashCache;
    }
  } catch {
    // Cache doesn't exist yet or is unreadable; treat as empty.
  }
  return {};
};

export const saveHashCache = async (
  cache: HashCache,
  cachePath: string = DEFAULT_CACHE_PATH,
): Promise<void> => {
  await fs.mkdir(path.dirname(cachePath), { recursive: true });
  await fs.writeFile(cachePath, JSON.stringify(cache));
};

export const pruneStaleCountryFiles = async (
  countryDir: string,
  locale: ImageLocale,
  country: TrackedCountry,
  expectedRelPaths: Set<string>,
  hashCache: HashCache,
): Promise<number> => {
  let pruned = 0;
  const subdirs = ["", "donors", "parties", "years"];

  for (const subdir of subdirs) {
    const targetDir = subdir ? path.join(countryDir, subdir) : countryDir;
    if (!fsSync.existsSync(targetDir)) continue;

    const entries = await fs.readdir(targetDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.endsWith(".png")) continue;
      const relPath = subdir ? `${subdir}/${entry.name}` : entry.name;
      if (!expectedRelPaths.has(relPath)) {
        await fs.unlink(path.join(targetDir, entry.name));
        delete hashCache[countryImageCacheKey(locale, country, relPath)];
        pruned += 1;
      }
    }
  }

  return pruned;
};
