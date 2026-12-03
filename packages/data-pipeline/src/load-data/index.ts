import { COUNTRY_CONFIG } from "@donationwatch/core/utils/country-config";
import { fillYears } from "@donationwatch/core/utils/date";

import { hasCliFlag, promptCountries, promptYears } from "../utils";
import { loaders } from "./loaders";
import { timeout } from "./util";

const useCountries = await promptCountries("What country to load data for?");

const FETCH_FROM_REMOTE = process.env.FETCH_FROM_REMOTE === "true";
const verbose = hasCliFlag("verbose");

const main = async () => {
  const usedLoaders = useCountries.map((c) => loaders[c]);
  const minYear = useCountries
    .map((c) => COUNTRY_CONFIG[c].minYear)
    .reduce((acc, minYear) => (acc < minYear ? acc : minYear), "9999");

  const processYears = fillYears(minYear, String(new Date().getFullYear()));

  const loadYears = await promptYears(
    "What years to load data for?",
    processYears.toReversed(),
    // only load the last 3 years by default
    processYears.slice(-3),
  );

  const errors: Record<string, unknown> = {};

  await Promise.all(
    usedLoaders.map(async (loader) => {
      loader.resetLogs();
      try {
        if (FETCH_FROM_REMOTE) {
          loader.recordDebug(
            `Loading remote data for ${loader.countryCode} for years ${loadYears.join(", ")}`,
          );

          // run the loaders sequentially to avoid overloading the remote servers
          for (const year of loadYears) {
            try {
              await loader.prepareCache();
              await loader.loadYearDataToCache(year);
              // add some random delay to avoid hitting rate limits
              await timeout(500 + Math.random() * 5000);
            } catch (error) {
              loader.recordError(
                `Error loading ${loader.countryCode} year ${year}:`,
                error,
              );
            }
          }
        }

        await loader.run(processYears, loadYears);
        loader.flushLogs({ verbose });
      } catch (error) {
        loader.recordError(
          `Error executing loader for ${loader.countryCode}:`,
          error,
        );
        loader.flushLogs({ verbose, failed: true });
        errors[loader.countryCode] = error;
      }
    }),
  );

  const failedCountries = Object.keys(errors);
  if (failedCountries.length > 0) {
    console.error("==================================================");
    console.error("Finished with errors for the following countries:");
    for (const country of failedCountries) {
      const error = errors[country];
      console.error(
        `- ${country}:`,
        error instanceof Error ? error.message : String(error),
      );
    }
    console.error("==================================================");
    process.exitCode = 1;
  }
};

void main();
