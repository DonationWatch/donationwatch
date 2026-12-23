import type { TrackedCountry } from "@donationwatch/core/types/country";

import { COUNTRY_CONFIG } from "@donationwatch/core/utils/country-config";
import { currentYear, fillYears } from "@donationwatch/core/utils/date";

import type { LoadWorkerInput } from "./worker";

import { hasCliFlag, promptCountries, promptYears } from "../utils";
import {
  QUEUED_STAGE,
  runCountryWorkers,
  STARTING_STAGE,
} from "./country-workers";

const useCountries = await promptCountries("What country to load data for?");

const FETCH_FROM_REMOTE = process.env.FETCH_FROM_REMOTE === "true";
const requireCache = hasCliFlag("require-cache");
const verbose = hasCliFlag("verbose");

const formatElapsed = (since: number) => {
  const seconds = (performance.now() - since) / 1000;
  return seconds < 60
    ? `${seconds.toFixed(1)}s`
    : `${Math.floor(seconds / 60)}m${String(Math.floor(seconds % 60)).padStart(2, "0")}s`;
};

const main = async () => {
  const minYear = useCountries
    .map((c) => COUNTRY_CONFIG[c].minYear)
    .reduce((acc, minYear) => (acc < minYear ? acc : minYear), "9999");

  const processYears = fillYears(minYear, currentYear());

  const loadYears = await promptYears(
    "What years to load data for?",
    processYears.toReversed(),
    // only load the last 3 years by default
    processYears.slice(-3),
  );

  const startedAt = performance.now();
  const codeOf = (country: TrackedCountry) => COUNTRY_CONFIG[country].code;
  const stages = new Map<string, string>(
    useCountries.map((country) => [codeOf(country), STARTING_STAGE]),
  );

  // Debug logs are buffered per country, so print a periodic one-line status
  // to show long-running countries are still making progress.
  const heartbeat = setInterval(() => {
    const status = [...stages]
      .filter(([, stage]) => stage !== QUEUED_STAGE)
      .map(([code, stage]) => `${code} ${stage}`)
      .join(", ");
    const queued = [...stages].filter(
      ([, stage]) => stage === QUEUED_STAGE,
    ).length;
    console.log(
      `[${formatElapsed(startedAt)}] still running: ${status}${queued > 0 ? ` (+${queued} queued)` : ""}`,
    );
  }, 30_000);

  const { errors } = await runCountryWorkers<LoadWorkerInput, void>({
    countries: useCountries,
    workerUrl: new URL("./worker.ts", import.meta.url),
    input: {
      processYears,
      loadYears,
      fetchFromRemote: FETCH_FROM_REMOTE,
      requireCache,
      verbose,
    },
    onStage: (country, stage) => {
      const code = codeOf(country);
      if (stages.has(code)) stages.set(code, stage);
    },
    onCountryDone: (country, error, { workerCrashed }) => {
      const code = codeOf(country);
      stages.delete(code);
      if (error === undefined) {
        console.log(`[${code}] finished (${formatElapsed(startedAt)} elapsed)`);
      } else if (workerCrashed) {
        console.error(`\n=== Rebuild Failed: ${code} ===\n  ${error}\n`);
      }
    },
    onWorkerPostFinishError: (group, message) => {
      console.error(
        `\n=== Worker for ${group.map(codeOf).join(", ")} failed after finishing ===\n  ${message}\n`,
      );
    },
  });
  clearInterval(heartbeat);

  const failedCountries = Object.keys(errors);
  if (failedCountries.length > 0) {
    console.error("==================================================");
    console.error("Finished with errors for the following:");
    for (const country of failedCountries) {
      console.error(`- ${country}:`, errors[country]);
    }
    console.error("==================================================");
    process.exitCode = 1;
  }
};

void main();
