"use strict";

import type {
  DonationsDocument,
  DonationsDocumentWithoutDonorIds,
} from "@donationwatch/core/lib/api/donations-document";
import type { Donation } from "@donationwatch/core/types/donation";
import type { IdCountry } from "@donationwatch/core/utils/entity-id";
import type { Page } from "@playwright/test";

import { DonationField } from "@donationwatch/core/types/donation";
import { donorIdFor } from "@donationwatch/core/utils/entity-id";
import { access, writeFile } from "node:fs/promises";

export const RANDOM_COLOR_MARKER = "#FF00FF";

export const assertNoDuplicateIds = (
  donations: { [DonationField.Id]: string }[],
): void => {
  const ids = new Set();
  donations.forEach((donation) => {
    if (ids.has(donation[DonationField.Id])) {
      throw new Error(
        `Duplicate donation ${donation[DonationField.Id]}, ${JSON.stringify(donation)}`,
      );
    }
    ids.add(donation[DonationField.Id]);
  });
};

export const timeout = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, ms));

export const exists = async (path: string): Promise<boolean> => {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
};

/**
 * Downloads `url` and writes it to `targetFile`.
 */
export const downloadToFile = async (
  url: string,
  targetFile: string,
  init?: RequestInit,
): Promise<void> => {
  const res = await fetch(url, init);
  if (!res.ok) {
    throw new Error(`Failed to fetch ${url}: ${res.status} ${res.statusText}`);
  }
  await writeFile(targetFile, Buffer.from(await res.arrayBuffer()));
};

export class Deferred<T> {
  public promise: Promise<T>;
  public resolve: (value: T) => void = () => {};
  public reject: (error: Error) => void = () => {};

  constructor() {
    this.promise = new Promise((resolve, reject) => {
      this.reject = reject;
      this.resolve = resolve;
    });
  }
}

export const containsWords = (string: string, words: string): boolean => {
  const lower = string.toLowerCase();
  return words.split(" ").every((word) => lower.includes(word.toLowerCase()));
};

type CountryRef = IdCountry;

export const donationsToDonationsDocumentWithoutDonorIds = (
  country: CountryRef,
  donations: Donation[],
): DonationsDocumentWithoutDonorIds => {
  const document = donationsToDonationsDocument(country, donations, false);
  return {
    donors: document.donors.map(([donorName, ubos]) => [donorName, ubos]),
    ...(document.originalReceivers
      ? { originalReceivers: document.originalReceivers }
      : undefined),
    donations: document.donations,
  };
};

export const donationsToDonationsDocumentWithDonorIds = (
  country: CountryRef,
  donations: Donation[],
): DonationsDocument => {
  return donationsToDonationsDocument(country, donations, true);
};

// Fields that move from each donation into the document's shared lists.
const DOCUMENT_LEVEL_FIELDS = new Set<string>([
  `${DonationField.DonorName}`,
  `${DonationField.UBOs}`,
  `${DonationField.OriginalReceiver}`,
]);

const donationsToDonationsDocument = (
  country: CountryRef,
  donations: Donation[],
  // donor ids are hashes; skip computing them when the caller drops them
  withDonorIds: boolean,
): DonationsDocument => {
  const donorIds: Record<string, string> = {};
  const donorUBOs: Record<string, Set<string>> = {};
  const originalReceiverToIndex = new Map<string, number>();
  const originalReceivers: string[] = [];

  donations.forEach((donation) => {
    const donorName = donation[DonationField.DonorName];
    const ubos = donation[DonationField.UBOs];
    const originalReceiver = donation[DonationField.OriginalReceiver];

    donorIds[donorName] = withDonorIds
      ? (donorIds[donorName] ?? donorIdFor(country, donorName))
      : "";

    if (ubos?.length) {
      donorUBOs[donorName] ??= new Set([]);
      ubos.forEach((ubo) => donorUBOs[donorName].add(ubo));
    }

    if (originalReceiver && !originalReceiverToIndex.has(originalReceiver)) {
      originalReceiverToIndex.set(originalReceiver, originalReceivers.length);
      originalReceivers.push(originalReceiver);
    }
  });

  const document: DonationsDocument = {
    donors: Object.entries(donorIds).map(([donorName, donorId]) => [
      donorName,
      donorUBOs[donorName] ? [...donorUBOs[donorName]] : null,
      donorId,
    ]),
    ...(originalReceivers.length ? { originalReceivers } : undefined),
    donations: [],
  };
  const donorNames = Object.keys(donorIds);
  const donorNameToIndex: Record<string, number> = {};
  for (let i = 0; i < donorNames.length; i++) {
    donorNameToIndex[donorNames[i]] = i;
  }

  donations.forEach((donation) => {
    const donorName = donation[DonationField.DonorName];
    const donorIndex = donorNameToIndex[donorName];
    const originalReceiver = donation[DonationField.OriginalReceiver];
    const originalReceiverIndex = originalReceiver
      ? originalReceiverToIndex.get(originalReceiver)
      : undefined;

    // Copy field by field: object rest/spread with computed keys is several
    // times slower, and this runs for every donation in every document.
    const fields = donation as unknown as Record<string, unknown>;
    const documentDonation: Record<string, unknown> = {};
    for (const field in fields) {
      if (!Object.hasOwn(fields, field)) continue;
      if (DOCUMENT_LEVEL_FIELDS.has(field)) continue;
      documentDonation[field] = fields[field];
    }
    documentDonation[DonationField.DonorIndex] = donorIndex;
    if (originalReceiverIndex !== undefined) {
      documentDonation[DonationField.OriginalReceiverIndex] =
        originalReceiverIndex;
    }

    document.donations.push(
      documentDonation as DonationsDocument["donations"][number],
    );
  });

  return document;
};

const hslToHex = (h: number, s: number, l: number): `#${string}` => {
  l /= 100;
  const a = (s * Math.min(l, 1 - l)) / 100;
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color)
      .toString(16)
      .padStart(2, "0"); // Convert to Hex and pad
  };
  return `#${f(0)}${f(8)}${f(4)}`;
};

/**
 * This generates a random but consistent color for a party based on some seed, e.g. party id.
 * Note: prefer to hardcode a specific color that's associated with the party (e.g. from their logo) if possible, but this can be used as a fallback.
 * @param seed
 */
export const generatePartyColor = (seed: string): `#${string}` => {
  // 1. Simple, fast string hashing algorithm (djb2)
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  hash = Math.abs(hash);

  // 2. Map the hash to a Hue (0 to 359)
  const hue = hash % 360;

  // 3. Lock Saturation and Lightness
  const saturation = 65;
  const lightness = 45;

  // 4. Convert and return as HEX
  return hslToHex(hue, saturation, lightness);
};

export const spawnBrowser = async <T>(
  callback: (page: Page) => Promise<T>,
): Promise<T> => {
  const before = performance.now();
  try {
    // Loaded on demand: importing Playwright costs ~1s at startup and only a
    // few loaders scrape with a browser.
    const { chromium } = await import("@playwright/test");
    const browser = await chromium.launch();
    const context = await browser.newContext({
      viewport: {
        width: 1080,
        height: 1024,
      },
    });
    const page = await context.newPage();

    try {
      return await callback(page);
    } finally {
      await page.close();
      await context.close();
      await browser.close();
    }
  } finally {
    const after = performance.now();
    console.log(`spawning browser took ${after - before}`);
  }
};

// Remove the empty string cells from the right
export const trimRow = <T>(row: T[]) => {
  const reversed = row
    .toReversed()
    .map((cell) => (typeof cell === "string" ? cell.trim() : cell));

  const firstFilled = reversed.findIndex((cell) => cell !== "");

  if (firstFilled === -1) return [];

  return reversed.slice(firstFilled).toReversed();
};
