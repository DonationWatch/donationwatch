import { spawnSync } from "node:child_process";

/**
 * Runs `tsrs --noEmit` and, when it fails on a generated country module that
 * is missing, names the command that writes it. The modules under
 * `src/countries/` are gitignored pipeline output, so a checkout whose data
 * predates a new dataset fails with a bare TS2307.
 */

const MISSING_COUNTRY_MODULE =
  /TS2307: Cannot find module '@donationwatch\/data\/countries\/([a-z]+)\/[^']+'/g;

const result = spawnSync("tsrs", ["--noEmit", "--pretty", "false"], {
  encoding: "utf8",
  shell: process.platform === "win32",
});
if (result.error) throw result.error;

const output = `${result.stdout}${result.stderr}`;
process.stdout.write(output);

const countries = [
  ...new Set(
    [...output.matchAll(MISSING_COUNTRY_MODULE)].map(([, country]) => country),
  ),
].sort();

if (countries.length > 0) {
  console.error(
    [
      "",
      `The generated data of ${countries.join(", ")} is older than the code that reads it. Regenerate it:`,
      `  pnpm -C packages/data-pipeline exec tsx src/load-data/postprocess.ts --countries=${countries.join(",")}`,
      "On a checkout without real source data, see the fake-data step in .github/workflows/nodejs.yml.",
    ].join("\n"),
  );
}

process.exit(result.status ?? 1);
