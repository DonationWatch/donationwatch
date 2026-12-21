import type { AddressCountryCode } from "@donationwatch/core/types/country";
import type {
  ExtractedDonationAddress,
  ReceiverId,
} from "@donationwatch/core/types/donation";

import {
  AddressField,
  DonationField,
  DonationType,
} from "@donationwatch/core/types/donation";
import fs from "fs/promises";

import type { ExtractedYearData } from "../data-loader";

import { zipToBundesland } from "./address";

/**
 * One row of an annual donor list (§ 25 Abs. 3 PartG, "Rechenschaftsbericht").
 * Written by pdf-extractor/rb_export.py to `.donations-cache/annual-list-<year>.json`.
 * A legal entity cannot be a party member, so its annual total is donations only.
 * The total of a natural person (`kind: "person"`) also holds member and mandate
 * holder fees, which the reports do not separate.
 */
export interface AnnualListRow {
  party: string;
  kind?: "person";
  name: string;
  printedName?: string;
  amount: number;
  country: AddressCountryCode;
  zip?: string;
  drucksache: string;
  page: number;
  correction?: string;
}

export interface AnnualListFile {
  year: number;
  parties: string[];
  rows: AnnualListRow[];
}

export const readAnnualList = async (
  file: string,
): Promise<AnnualListFile | undefined> => {
  try {
    return JSON.parse(await fs.readFile(file, "utf8")) as AnnualListFile;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw e;
  }
};

export const annualListAddress = (
  row: Pick<AnnualListRow, "country" | "zip">,
): ExtractedDonationAddress => ({
  [AddressField.Country]: row.country,
  ...(row.zip
    ? {
        [AddressField.Zip]: row.zip,
        [AddressField.State]: zipToBundesland(row.zip),
      }
    : undefined),
});

export interface RemainderResult {
  donations: ExtractedYearData[];
  /** Donor and party pairs whose dated notices sum to more than the annual total. */
  noticesAboveTotal: {
    party: string;
    donor: string;
    annual: number;
    notices: number;
  }[];
  /**
   * Possible double counts: a list row without a matching notice, and a notice
   * donor without a list row, with the same party, amount and state. Most
   * likely one donor under two names (add the name to the pdf-extractor
   * tables). Equal amounts of two different donors also show up here.
   */
  sameAmountNotices: {
    party: string;
    donor: string;
    notice: string;
    amount: number;
  }[];
}

const roundToCents = (euros: number) => Math.round(euros * 100) / 100;

/**
 * The part of each annual total that the dated notices (single donations above
 * the publication threshold) do not cover, as one donation with a year-only date.
 *
 * The annual total includes the notices, so publishing both would count them
 * twice. A donor whose notices already cover the total gets no row. When the
 * notices sum to more than the total, the notices stay and no row is added.
 *
 * `donorKey` must give the same key for a notice and a list row of the same
 * donor: the key under which the pipeline merges donor spellings.
 */
export const annualListRemainders = ({
  year,
  rows,
  notices,
  receiverForParty,
  receiverKey,
  donorKey,
}: {
  year: string;
  rows: AnnualListRow[];
  notices: ExtractedYearData[];
  receiverForParty: (party: string) => ReceiverId;
  receiverKey: (receiver: ReceiverId) => string;
  donorKey: (name: string, address: ExtractedDonationAddress) => string;
}): RemainderResult => {
  const key = (receiver: string, donor: string) => `${receiver}\u0000${donor}`;

  const noticeSums = new Map<string, number>();
  const noticeDonors = new Map<
    string,
    { receiver: string; name: string; state?: string }
  >();
  for (const notice of notices) {
    if (!notice[DonationField.Date].startsWith(year)) continue;
    const receiver = receiverKey(notice[DonationField.Receiver]);
    const k = key(
      receiver,
      donorKey(notice[DonationField.DonorName], notice[DonationField.Address]),
    );
    noticeSums.set(k, (noticeSums.get(k) ?? 0) + notice[DonationField.Amount]);
    noticeDonors.set(k, {
      receiver,
      name: notice[DonationField.DonorName],
      state: notice[DonationField.Address][AddressField.State],
    });
  }

  // One donor can have several rows in a list (spelling variants of one company).
  const totals = new Map<
    string,
    { receiver: ReceiverId; rows: AnnualListRow[]; amount: number }
  >();
  for (const row of rows) {
    const receiver = receiverForParty(row.party);
    const k = key(
      receiverKey(receiver),
      donorKey(row.name, annualListAddress(row)),
    );
    const entry = totals.get(k) ?? { receiver, rows: [], amount: 0 };
    if (entry.rows.length > 0 && entry.rows[0].kind !== row.kind) {
      throw new Error(
        `Annual list ${year}: "${row.name}" (${row.party}) has rows of a person and of a company under one donor key`,
      );
    }
    entry.rows.push(row);
    entry.amount += row.amount;
    totals.set(k, entry);
  }

  const result: RemainderResult = {
    donations: [],
    noticesAboveTotal: [],
    sameAmountNotices: [],
  };
  for (const [k, { receiver, rows: group, amount }] of totals) {
    const first = group[0];
    const noticed = noticeSums.get(k) ?? 0;
    const remainder = roundToCents(amount - noticed);
    if (remainder < 0) {
      result.noticesAboveTotal.push({
        party: first.party,
        donor: first.name,
        annual: roundToCents(amount),
        notices: roundToCents(noticed),
      });
      continue;
    }
    if (remainder === 0) continue;
    if (!noticeSums.has(k)) {
      const state = annualListAddress(first)[AddressField.State];
      for (const [noticeKey, notice] of noticeDonors) {
        if (
          !totals.has(noticeKey) &&
          notice.receiver === receiverKey(receiver) &&
          notice.state === state &&
          roundToCents(noticeSums.get(noticeKey) ?? 0) === roundToCents(amount)
        ) {
          result.sameAmountNotices.push({
            party: first.party,
            donor: first.name,
            notice: notice.name,
            amount: roundToCents(amount),
          });
        }
      }
    }
    result.donations.push({
      // Notices use "r<n>".
      idx: `a${year}-${result.donations.length}`,
      [DonationField.SourceDocument]: first.drucksache,
      [DonationField.Receiver]: receiver,
      [DonationField.Amount]: remainder,
      [DonationField.DonorName]: first.name,
      [DonationField.Address]: annualListAddress(first),
      [DonationField.Date]: year,
      ...(first.kind === "person"
        ? { [DonationField.DonationType]: DonationType.DonationsAndFees }
        : undefined),
    });
  }
  return result;
};
