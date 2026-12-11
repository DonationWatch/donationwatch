import type { Donation, ReceiverId } from "../types/donation";
import type { PartyYearStatsByYear } from "../types/party-stats";

import { DonationField } from "../types/donation";
import { PartyStatField } from "../types/party-stats";
import { donationYear } from "./date";

/** `year → party → sum of all disclosed donations the party received that year`. */
export type PartyYearSums = Record<string, Partial<Record<ReceiverId, number>>>;

export interface PartyWeightCell {
  partyId: ReceiverId;
  year: string;
  /** What this donor gave the party that year. */
  donorSum: number;
  /** What the party received from all donors that year. */
  partySum: number;
  /** `donorSum / partySum`, capped at 1. */
  share: number;
}

export interface PartyWeightSummary {
  cells: PartyWeightCell[];
  /** Every year with a cell, ascending. */
  years: string[];
  /** Parties sorted by what the donor gave them in total, biggest first. */
  parties: { partyId: ReceiverId; donorSum: number }[];
  /** Cell with the highest share. */
  peak: PartyWeightCell;
}

/**
 * Party totals for only the parties and years a donor gave to, so a server
 * component can pass a small slice of the yearly party stats to the client.
 */
export function pickPartyYearSums(
  donations: Donation[],
  stats: PartyYearStatsByYear,
): PartyYearSums {
  const sums: PartyYearSums = {};
  for (const donation of donations) {
    const year = donationYear(donation);
    const party = donation[DonationField.Receiver];
    const sum = stats[year]?.[party]?.[PartyStatField.Sum];
    if (sum === undefined) continue;
    (sums[year] ??= {})[party] = sum;
  }
  return sums;
}

/**
 * How much each party relied on one donor: for every party and year, the share
 * of the party's disclosed donations that came from this donor. Undefined when
 * no party total is known for any of the donor's donations.
 */
export function summarizePartyWeight(
  donations: Donation[],
  partyYearSums: PartyYearSums,
): PartyWeightSummary | undefined {
  const byKey = new Map<string, PartyWeightCell>();
  for (const donation of donations) {
    const partyId = donation[DonationField.Receiver];
    const year = donationYear(donation);
    const partySum = partyYearSums[year]?.[partyId];
    if (!partySum) continue;
    const key = `${partyId}|${year}`;
    const cell = byKey.get(key) ?? {
      partyId,
      year,
      donorSum: 0,
      partySum,
      share: 0,
    };
    cell.donorSum += donation[DonationField.Amount];
    byKey.set(key, cell);
  }

  const cells = [...byKey.values()].map((cell) => ({
    ...cell,
    share: Math.min(1, cell.donorSum / cell.partySum),
  }));
  if (!cells.length) return undefined;

  const totals = new Map<ReceiverId, number>();
  for (const cell of cells) {
    totals.set(cell.partyId, (totals.get(cell.partyId) ?? 0) + cell.donorSum);
  }

  return {
    cells,
    years: [...new Set(cells.map((c) => c.year))].toSorted(),
    parties: [...totals]
      .map(([partyId, donorSum]) => ({ partyId, donorSum }))
      .toSorted((a, b) => b.donorSum - a.donorSum),
    peak: cells.reduce((peak, cell) => (cell.share > peak.share ? cell : peak)),
  };
}
