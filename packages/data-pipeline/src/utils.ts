import type { TrackedCountry } from "@donationwatch/core/types/country";

import {
  COUNTRIES,
  countryCodesToCountry,
} from "@donationwatch/core/utils/countries";
import { COUNTRY_CONFIG } from "@donationwatch/core/utils/country-config";
import { checkbox } from "@inquirer/prompts";
import assert from "assert";
import fs from "fs/promises";
import { parseArgs } from "node:util";

const stripPnpmSeparators = (argv: string[]): string[] =>
  argv.filter((arg) => arg !== "--");

/**
 * Reads a CLI string flag via `node:util` `parseArgs`, supporting both
 * `--name=value` and `--name value`. Ignores bare `--` separators from pnpm.
 */
export const getCliFlag = (
  names: string | string[],
  argv: string[] = process.argv.slice(2),
): string | undefined => {
  const flagNames = Array.isArray(names) ? names : [names];
  const options = Object.fromEntries(
    flagNames.map((name) => [name, { type: "string" as const }]),
  );
  const { values } = parseArgs({
    args: stripPnpmSeparators(argv),
    options,
    strict: false,
    allowPositionals: true,
  });

  for (const name of flagNames) {
    const value = values[name];
    if (typeof value === "string") return value;
  }
  return undefined;
};

export const hasCliFlag = (
  name: string,
  argv: string[] = process.argv.slice(2),
): boolean => {
  const { values } = parseArgs({
    args: stripPnpmSeparators(argv),
    options: { [name]: { type: "boolean" } },
    strict: false,
    allowPositionals: true,
  });
  return values[name] === true;
};

/**
 * Resolves either a 2-letter country code (`UK`, `uk`) or a country ID (`unitedkingdom`).
 */
export const resolveCountryInput = (raw: string): TrackedCountry => {
  const trimmed = raw.trim();
  const byCode = countryCodesToCountry[trimmed.toUpperCase()];
  if (byCode) return byCode;

  const lower = trimmed.toLowerCase();
  const byId = [...COUNTRIES].find((c) => c === lower);
  assert(
    byId,
    `Unknown country "${raw}". Pass a 2-letter code (e.g. UK, US, DE) or country ID (e.g. unitedkingdom).`,
  );
  return byId;
};

/**
 * Reads the countries from `--countries` / `--country` (comma-separated codes
 * or IDs, or `all`). Returns `undefined` when neither flag is given.
 */
export const getCliCountries = (
  argv: string[] = process.argv.slice(2),
): TrackedCountry[] | undefined => {
  const rawCountries = getCliFlag(["countries", "country"], argv);
  if (rawCountries === undefined) return undefined;
  if (rawCountries.trim().toLowerCase() === "all") {
    return [...COUNTRIES];
  }
  const entries = rawCountries
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  assert(
    entries.length > 0,
    "Empty --countries flag. Pass at least one 2-letter code (e.g. UK, US, DE), country ID (e.g. unitedkingdom), or all.",
  );
  return entries.map(resolveCountryInput);
};

// Non-interactive override for scripting/agents: skips the checkbox prompt entirely.
// Example: pnpm run data:rebuild:cached -- --countries=UK,DE (or --countries=all)
export const promptCountries = async (
  message: string,
  autoSelectAll: boolean = process.env["CI"] === "true",
) => {
  const cliCountries = getCliCountries();
  if (cliCountries) return cliCountries;

  return autoSelectAll
    ? [...COUNTRIES]
    : await checkbox({
        message,
        required: true,
        choices: [...COUNTRIES]
          .toSorted((a, b) =>
            `${COUNTRY_CONFIG[a].code}`.localeCompare(
              `${COUNTRY_CONFIG[b].code}`,
            ),
          )
          .map((c) => ({
            name: `${COUNTRY_CONFIG[c].code} (${c})`,
            value: c,
            checked: true,
          })),
      });
};

// Non-interactive override for scripting/agents: skips the checkbox prompt entirely.
// Example: pnpm run data:rebuild:cached -- --years=2025,2026 (or --years=all).
export const promptYears = async (
  message: string,
  years: string[],
  preselectedYears: string[] = [],
  autoSelectAll: boolean = process.env["CI"] === "true",
) => {
  const rawYears = getCliFlag(["years", "year"]);
  if (rawYears) {
    if (rawYears.trim().toLowerCase() === "all") return [...years];

    const selectedYears = rawYears
      .split(",")
      .map((year) => year.trim())
      .filter(Boolean);
    selectedYears.forEach((year) =>
      assert(
        years.includes(year),
        `Unknown year "${year}". Available: ${years.join(", ")}`,
      ),
    );
    return selectedYears;
  }

  return autoSelectAll
    ? [...preselectedYears]
    : await checkbox({
        message,
        required: true,
        choices: [...years].map((y) => ({
          name: y,
          value: y,
          checked: preselectedYears.includes(y),
        })),
      });
};

export const jsonAsTsModule = (jsonString: string): string => {
  return `const data = JSON.parse(${JSON.stringify(jsonString)});export default data;`;
};

export const jsonAsTsModuleWithType = (
  jsonString: string,
  type: { name: string; import: string; as?: string },
): string => {
  return `${type.import}const data: ${type.name} = JSON.parse(${JSON.stringify(jsonString)})${type.as ? ` as ${type.as}` : ""};export default data;`;
};

/**
 * Reads the data back out of a module written by `jsonAsTsModule` /
 * `jsonAsTsModuleWithType`, without importing it. For large files this is much
 * faster than `import()`, which also transforms and compiles the module, and
 * the result is not kept alive by the module cache.
 */
export const parseJsonTsModule = <T>(source: string): T => {
  const start = source.indexOf("JSON.parse(");
  const end = source.lastIndexOf('")');
  assert(start !== -1 && end !== -1, "Not a JSON-as-TS module");
  const json: unknown = JSON.parse(
    source.slice(start + "JSON.parse(".length, end + 1),
  );
  assert(typeof json === "string", "Not a JSON-as-TS module");
  return JSON.parse(json) as T;
};

export const writeIfChanged = async (
  file: string,
  content: string,
): Promise<boolean> => {
  // attempt to read file, if it doesn't exist return early
  let currentContent: string;

  try {
    currentContent = await fs.readFile(file, { encoding: "utf8" });
  } catch {
    currentContent = "";
  }

  if (currentContent === content) {
    return false;
  }

  await fs.writeFile(file, content, { encoding: "utf8" });

  return true;
};
