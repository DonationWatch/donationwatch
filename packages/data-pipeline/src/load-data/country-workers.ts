import type { TrackedCountry } from "@donationwatch/core/types/country";

import { COUNTRY_CONFIG } from "@donationwatch/core/utils/country-config";
import { statSync } from "node:fs";
import { availableParallelism } from "node:os";
import { parentPort, Worker, workerData } from "node:worker_threads";

import { taskDataFile } from "../paths";

/** Stage before a worker has reported anything for a country. */
export const STARTING_STAGE = "starting";

/** Stage a country reports while waiting for its worker thread to finish earlier countries. */
export const QUEUED_STAGE = "queued";

/**
 * Splits `countries` into at most `groupCount` groups of similar total work,
 * using the size of the previously generated donations as the estimate.
 * Largest countries are placed first, each into the currently lightest group.
 */
export const groupCountries = (
  countries: TrackedCountry[],
  groupCount: number,
): TrackedCountry[][] => {
  const previousSize = (country: TrackedCountry) =>
    statSync(taskDataFile(COUNTRY_CONFIG[country].code, "donations.ts"), {
      throwIfNoEntry: false,
    })?.size ?? 0;
  // every country has some fixed cost, however little data it has
  const FIXED_COST = 2_000_000;

  const groups = Array.from(
    { length: Math.min(groupCount, countries.length) },
    () => ({ countries: [] as TrackedCountry[], cost: 0 }),
  );
  const bySizeDescending = countries
    .map((country) => ({ country, cost: previousSize(country) + FIXED_COST }))
    .toSorted((a, b) => b.cost - a.cost);
  for (const { country, cost } of bySizeDescending) {
    const lightest = groups.reduce((a, b) => (b.cost < a.cost ? b : a));
    lightest.countries.push(country);
    lightest.cost += cost;
  }
  return groups.map((group) => group.countries);
};

interface GroupWorkerData<Input> {
  countries: TrackedCountry[];
  input: Input;
}

type GroupWorkerMessage<Result> =
  | { type: "stage"; country: TrackedCountry; stage: string }
  | { type: "done"; country: TrackedCountry; result: Result }
  | { type: "done"; country: TrackedCountry; error: string };

/** Minimal Worker event surface, allowing unit tests to inject a fake worker. */
export interface WorkerLike {
  on(event: "message", listener: (message: unknown) => void): unknown;
  on(event: "error", listener: (error: unknown) => void): unknown;
  on(event: "exit", listener: (exitCode: number) => void): unknown;
}

export interface RunCountryWorkersOptions<Input> {
  countries: TrackedCountry[];
  workerUrl: URL;
  input: Input;
  /** Reject the returned promise on the first country or worker failure. */
  failFast?: boolean;
  /** Override concurrency (defaults to `availableParallelism()`). */
  workerCount?: number;
  /** Called whenever a worker reports a stage transition for a country. */
  onStage?: (country: TrackedCountry, stage: string) => void;
  /**
   * Called once per country when it finishes (with `error` when it failed).
   * `workerCrashed` is true when the worker died before reporting back.
   */
  onCountryDone?: (
    country: TrackedCountry,
    error: string | undefined,
    meta: { workerCrashed: boolean },
  ) => void;
  /** Called when a worker fails or exits non-zero after all its countries already finished. */
  onWorkerPostFinishError?: (group: TrackedCountry[], message: string) => void;
  /** Internal seam for tests to supply a fake worker instead of spawning a thread. */
  spawnWorker?: (workerUrl: URL, workerData: unknown) => WorkerLike;
}

export interface RunCountryWorkersResult<Result> {
  results: Map<TrackedCountry, Result>;
  errors: Record<string, string>;
}

const codeOf = (country: TrackedCountry) => COUNTRY_CONFIG[country].code;

/**
 * Spreads `countries` across worker threads (one per core by default), collects
 * per-country results and errors, and surfaces worker crashes and non-zero exits.
 */
export const runCountryWorkers = async <Input, Result>(
  options: RunCountryWorkersOptions<Input>,
): Promise<RunCountryWorkersResult<Result>> => {
  const {
    countries,
    workerUrl,
    input,
    failFast = false,
    workerCount = availableParallelism(),
    onStage,
    onCountryDone,
    onWorkerPostFinishError,
    spawnWorker = (url, data) =>
      // forward CLI flags (e.g. `--dataset`), which workers don't inherit
      new Worker(url, { workerData: data, argv: process.argv.slice(2) }),
  } = options;

  const results = new Map<TrackedCountry, Result>();
  const errors: Record<string, string> = {};

  const runGroup = (group: TrackedCountry[]) =>
    new Promise<void>((resolve, reject) => {
      const pending = new Map<TrackedCountry, string>(
        group.map((country) => [country, STARTING_STAGE]),
      );
      const groupCodes = group.map(codeOf);
      const worker: WorkerLike = spawnWorker(workerUrl, {
        countries: group,
        input,
      } satisfies GroupWorkerData<Input>);

      const failUnfinished = (reason: string) => {
        for (const [country, stage] of pending) {
          const countryReason =
            stage === QUEUED_STAGE || stage === STARTING_STAGE
              ? `not loaded, its worker failed first: ${reason}`
              : reason;
          pending.delete(country);
          errors[codeOf(country)] = countryReason;
          onCountryDone?.(country, countryReason, { workerCrashed: true });
        }
      };

      const failPostFinish = (message: string) => {
        errors[`worker for ${groupCodes.join(", ")}`] = message;
        onWorkerPostFinishError?.(group, message);
      };

      worker.on("message", (raw) => {
        const message = raw as GroupWorkerMessage<Result>;
        if (message.type === "stage") {
          if (pending.has(message.country)) {
            pending.set(message.country, message.stage);
            onStage?.(message.country, message.stage);
          }
          return;
        }

        if (!pending.delete(message.country)) return;
        if ("error" in message) {
          errors[codeOf(message.country)] = message.error;
          onCountryDone?.(message.country, message.error, {
            workerCrashed: false,
          });
          if (failFast) {
            reject(new Error(`${codeOf(message.country)}: ${message.error}`));
          }
        } else {
          results.set(message.country, message.result);
          onCountryDone?.(message.country, undefined, {
            workerCrashed: false,
          });
        }
      });

      let sawError = false;
      worker.on("error", (error) => {
        sawError = true;
        const message = error instanceof Error ? error.message : String(error);
        if (failFast) {
          reject(error instanceof Error ? error : new Error(message));
          return;
        }
        if (pending.size > 0) {
          failUnfinished(message);
        } else {
          failPostFinish(message);
        }
      });

      worker.on("exit", (exitCode) => {
        if (pending.size > 0) {
          const unfinished = [...pending.keys()];
          const reason = `worker exited with code ${exitCode} before finishing`;
          if (failFast) {
            reject(new Error(`${reason} ${unfinished.join(", ")}`));
            return;
          }
          failUnfinished(reason);
        } else if (exitCode !== 0 && !sawError) {
          const message = `worker exited with code ${exitCode} after finishing`;
          if (failFast) {
            reject(new Error(`${message} ${group.join(", ")}`));
            return;
          }
          failPostFinish(message);
        }
        resolve();
      });
    });

  await Promise.all(groupCountries(countries, workerCount).map(runGroup));
  return { results, errors };
};

export interface CountryWorkerContext {
  reportStage: (stage: string) => void;
  /** Runs CPU-bound work one country at a time within this worker thread. */
  runExclusively: <T>(task: () => Promise<T>) => Promise<T>;
}

/**
 * Worker-thread counterpart to `runCountryWorkers`. Unpacks `workerData`, runs
 * `handler` for each assigned country, and posts stage/result messages back.
 */
export const serveCountryWorker = async <Input, Result>(
  handler: (
    country: TrackedCountry,
    input: Input,
    ctx: CountryWorkerContext,
  ) => Promise<Result>,
  options: { concurrent?: boolean } = {},
): Promise<void> => {
  const port = parentPort;
  if (!port) {
    throw new Error("serveCountryWorker must be run inside a worker thread");
  }
  const send = (message: GroupWorkerMessage<Result>) =>
    port.postMessage(message);

  const { countries, input } = workerData as GroupWorkerData<Input>;

  let previousRun: Promise<unknown> = Promise.resolve();
  const runExclusively = <T>(task: () => Promise<T>): Promise<T> => {
    const result = previousRun.then(task);
    previousRun = result.catch(() => {});
    return result;
  };

  const runOne = async (country: TrackedCountry) => {
    try {
      const result = await handler(country, input, {
        reportStage: (stage) => send({ type: "stage", country, stage }),
        runExclusively,
      });
      send({ type: "done", country, result });
    } catch (error) {
      send({
        type: "done",
        country,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  };

  if (options.concurrent) {
    await Promise.all(countries.map(runOne));
  } else {
    for (const country of countries) {
      await runOne(country);
    }
  }
};
