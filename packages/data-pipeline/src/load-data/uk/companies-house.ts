import type { ReadableStream } from "stream/web";

import { DonationField } from "@donationwatch/core/types/donation";
import { parse as parseStream } from "csv-parse";
import fsSync from "fs";
import fs from "fs/promises";
import path from "path";
import { Readable } from "stream";
import unzipper from "unzipper";

import type { ExtractedYearData } from "../data-loader";

import { Deferred } from "../util";

export const getCompaniesHouseDumpUrls = (): string[] => {
  const urls: string[] = [];
  const now = new Date();
  for (let offset = 0; offset < 3; offset++) {
    // UTC, so the months agree with toIsoDate() in every time zone.
    const d = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1),
    );
    const year = d.getUTCFullYear();
    const month = String(d.getUTCMonth() + 1).padStart(2, "0");
    urls.push(
      `https://download.companieshouse.gov.uk/BasicCompanyDataAsOneFile-${year}-${month}-01.zip`,
    );
  }
  return urls;
};

export { normalizeUkCompanyNumber } from "../registration-numbers";

// Known typos in Electoral Commission data mapped to correct Companies House CRNs
export const crnOverrides: Record<string, string> = {
  // Liskeard Liberal Club Company Ltd: reported 00129450, actual is 00129430
  "00129450": "00129430",
  // Midland Computer Services: reported 03299742, actual is 03277942
  "03299742": "03277942",
  // Romiley Liberal Club & Hall Co Ltd: reported 00012011, actual is 00120011
  "00012011": "00120011",
  // Yorkshire Water Services Ltd: reported 00023666, actual is 02366682
  "00023666": "02366682",
};

const getOnlineVerifiedCrnsFile = (cacheDir: string) =>
  path.join(cacheDir, "online-verified-crns.json");

const getValidCrnsFile = (cacheDir: string) =>
  path.join(cacheDir, "valid-company-numbers.txt");

export const prepareCompaniesHouseCache = async (
  cacheDir: string,
  log: (msg: string, ...args: unknown[]) => void = console.log,
): Promise<void> => {
  const validCrnsFile = getValidCrnsFile(cacheDir);

  try {
    await fs.access(validCrnsFile);
    log("Companies House cache exists, skipping download.");
    return;
  } catch {
    // Cache file doesn't exist, proceed with download
  }

  const dumpUrls = getCompaniesHouseDumpUrls();
  let res: Response | null = null;
  let successfulUrl = "";

  for (const url of dumpUrls) {
    log(`Checking Companies House dump at ${url}...`);
    try {
      const response = await fetch(url);
      if (response.ok && response.body) {
        res = response;
        successfulUrl = url;
        break;
      }
    } catch (err) {
      log(`Failed to fetch ${url}`, err);
    }
  }

  if (!res || !res.body) {
    log("Unable to download Companies House bulk dump from candidate URLs.");
    return;
  }

  log(`Streaming and extracting company numbers from ${successfulUrl}...`);

  const writeStream = fsSync.createWriteStream(validCrnsFile, {
    encoding: "utf8",
  });
  const csvInZipStream = Readable.fromWeb(
    res.body as unknown as ReadableStream<Uint8Array>,
  ).pipe(unzipper.ParseOne());

  const parser = parseStream({
    delimiter: ",",
    fromLine: 2,
    relax_column_count: true,
  });

  const deferred = new Deferred<void>();

  parser.on("readable", () => {
    let record: string[] | null;
    while ((record = parser.read()) !== null) {
      if (!record || !record[1]) continue;
      const companyName = record[0]?.trim();
      const companyNumber = record[1]?.trim();
      if (companyNumber) {
        writeStream.write(
          companyName
            ? `${companyNumber}\t${companyName}\n`
            : `${companyNumber}\n`,
        );
      }
    }
  });

  parser.on("end", () => {
    writeStream.end();
    deferred.resolve();
  });

  parser.on("error", (err) => {
    writeStream.end();
    deferred.reject(err);
  });

  csvInZipStream.pipe(parser);

  await deferred.promise;
  log("Companies House company numbers cached successfully.");
};

/**
 * Returns which of `crns` appear in the cached Companies House dump, or `null`
 * if there is no usable cache (the file is missing or has no entries). Streams
 * the ~190 MB file and only keeps matches, rather than loading all ~5M
 * registration numbers into memory.
 */
export const findCrnsInCache = async (
  cacheDir: string,
  crns: ReadonlySet<string>,
): Promise<Set<string> | null> => {
  const found = new Set<string>();
  let remainder = "";
  let hasEntries = false;
  const check = (line: string) => {
    const tab = line.indexOf("\t");
    const crn = (tab === -1 ? line : line.slice(0, tab)).trim();
    if (!crn) return;
    hasEntries = true;
    if (crns.has(crn)) found.add(crn);
  };

  try {
    const stream = fsSync.createReadStream(getValidCrnsFile(cacheDir), {
      encoding: "utf8",
      highWaterMark: 1 << 20,
    });
    for await (const chunk of stream as AsyncIterable<string>) {
      const text = remainder + chunk;
      let lineStart = 0;
      let newline = text.indexOf("\n");
      while (newline !== -1) {
        check(text.slice(lineStart, newline));
        lineStart = newline + 1;
        newline = text.indexOf("\n", lineStart);
      }
      remainder = text.slice(lineStart);
    }
    check(remainder);
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code === "ENOENT") return null;
    throw error;
  }
  // Without this, an empty dump would send every donor number to the portal.
  return hasEntries ? found : null;
};

type OnlineVerification = Record<string, boolean>;

const readOnlineVerifications = async (
  cacheDir: string,
): Promise<OnlineVerification> => {
  try {
    return JSON.parse(
      await fs.readFile(getOnlineVerifiedCrnsFile(cacheDir), "utf8"),
    ) as OnlineVerification;
  } catch {
    return {};
  }
};

/**
 * Checks a CRN against the Companies House portal (which also lists dissolved
 * companies missing from the live dump). Returns `undefined` when the answer
 * is not definitive (network error, rate limit, server error).
 */
const verifyCrnOnline = async (crn: string): Promise<boolean | undefined> => {
  try {
    const res = await fetch(
      `https://find-and-update.company-information.service.gov.uk/company/${crn}`,
      { method: "HEAD" },
    );
    if (res.status === 200) return true;
    if (res.status === 404) return false;
    return undefined;
  } catch {
    return undefined;
  }
};

const ONLINE_VERIFY_CONCURRENCY = 4;

/**
 * Logs donor company registration numbers that exist neither in the Companies
 * House dump nor on the Companies House portal. Portal answers are persisted in
 * the cache dir so repeated rebuilds don't re-query them.
 */
export const verifyExtractedCompanyNumbers = async (
  donations: ExtractedYearData[],
  cacheDir: string,
  log: (msg: string, ...args: unknown[]) => void = console.log,
): Promise<void> => {
  const donorsByCrn = new Map<string, string[]>();
  for (const donation of donations) {
    const crn = donation[DonationField.DonorRegistrationNumber];
    if (!crn) continue;
    const donorName = donation[DonationField.DonorName];
    const list = donorsByCrn.get(crn) ?? [];
    if (!list.includes(donorName)) list.push(donorName);
    donorsByCrn.set(crn, list);
  }
  if (donorsByCrn.size === 0) return;

  const inDump = await findCrnsInCache(cacheDir, new Set(donorsByCrn.keys()));
  if (!inDump) {
    log(
      "No Companies House cache found (or it is empty); skipping local verification.",
    );
    return;
  }
  log(
    `Verified ${inDump.size} of ${donorsByCrn.size} donor registration numbers against the Companies House cache.`,
  );

  const unverified = [...donorsByCrn.keys()].filter((crn) => !inDump.has(crn));
  if (unverified.length === 0) return;

  // For any numbers missing from the live dump, check if they exist on the portal (e.g. dissolved companies)
  const known = await readOnlineVerifications(cacheDir);
  const toQuery = unverified.filter((crn) => known[crn] === undefined);
  const results = new Map<string, boolean | undefined>();
  let next = 0;
  await Promise.all(
    Array.from(
      { length: Math.min(ONLINE_VERIFY_CONCURRENCY, toQuery.length) },
      async () => {
        while (next < toQuery.length) {
          const crn = toQuery[next++]!;
          results.set(crn, await verifyCrnOnline(crn));
        }
      },
    ),
  );

  let learned = false;
  for (const [crn, isValid] of results) {
    if (isValid === undefined) continue;
    known[crn] = isValid;
    learned = true;
  }
  if (learned) {
    await fs.writeFile(
      getOnlineVerifiedCrnsFile(cacheDir),
      JSON.stringify(known, Object.keys(known).toSorted(), 2),
    );
  }

  const missing = unverified
    .filter((crn) => (known[crn] ?? results.get(crn)) !== true)
    .map((crn) => `${crn} (${donorsByCrn.get(crn)!.join(", ")})`);
  if (missing.length > 0) {
    log(
      `Found ${missing.length} invalid company registration numbers (not found on Companies House): ${missing.join(", ")}`,
    );
  }
};
