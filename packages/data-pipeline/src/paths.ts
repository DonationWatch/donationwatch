import path from "node:path";
import { fileURLToPath } from "node:url";

import { getCliFlag } from "./utils";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** Node resolve condition that maps `@donationwatch/data/countries/*` to the fake dataset. */
export const FAKE_DATASET_CONDITION = "fake-dataset";

export type Dataset = "real" | "fake";

/**
 * Which generated dataset the pipeline reads and writes, set with
 * `--dataset=real|fake` (default `real`).
 *
 * The fake dataset lives in gitignored `*-fake` siblings of the real
 * directories, so generating it never touches real data. The web app serves
 * it when started with `FAKE=true` (see `apps/web/next.config.js`).
 */
const resolveDataset = (): Dataset => {
  const dataset = getCliFlag("dataset") ?? "real";
  if (dataset !== "real" && dataset !== "fake") {
    throw new Error(`Unknown --dataset "${dataset}". Use "real" or "fake".`);
  }

  // `@donationwatch/data` loaders resolve the country modules through the
  // package's export conditions, so flag and condition have to agree.
  const hasCondition = process.execArgv.some(
    (arg, index, args) =>
      arg === `--conditions=${FAKE_DATASET_CONDITION}` ||
      ((arg === "--conditions" || arg === "-C") &&
        args[index + 1] === FAKE_DATASET_CONDITION),
  );
  if ((dataset === "fake") !== hasCondition) {
    throw new Error(
      `--dataset=fake and \`tsx --conditions=${FAKE_DATASET_CONDITION}\` must be used together.`,
    );
  }
  return dataset;
};

export const DATASET = resolveDataset();
const DATASET_SUFFIX = DATASET === "fake" ? "-fake" : "";

export const REPO_ROOT = path.resolve(__dirname, "../../..");
export const WEB_DIR = path.join(REPO_ROOT, "apps/web");
export const WEB_PUBLIC_DIR = path.join(WEB_DIR, "public");
export const WEB_MESSAGES_DIR = path.join(WEB_DIR, "src/messages");

/** Pre-generated JSON served at `/data/*`. */
export const WEB_PUBLIC_DATA_DIR = path.join(
  WEB_PUBLIC_DIR,
  `data${DATASET_SUFFIX}`,
);
/** Generated modules bundled into the web app. */
export const DATA_COUNTRIES_DIR = path.join(
  REPO_ROOT,
  `packages/data/src/countries${DATASET_SUFFIX}`,
);
/** Pipeline-internal intermediate modules (donations, donor meta, transparency). */
export const TASK_DATA_DIR = path.join(__dirname, `data${DATASET_SUFFIX}`);

/** A country's file in `TASK_DATA_DIR`, e.g. `taskDataFile("DE", "donations.ts")`. */
export const taskDataFile = (countryCode: string, file: string): string =>
  path.join(TASK_DATA_DIR, countryCode.toLowerCase(), file);
