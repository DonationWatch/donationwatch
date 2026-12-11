import { describe, expect, test } from "vitest";

import type { Donation, ReceiverId } from "../types/donation";
import type { PartyYearStatsByYear } from "../types/party-stats";

import { DonationField } from "../types/donation";
import { pickPartyYearSums, summarizePartyWeight } from "./party-weight";

const A = "party-a" as ReceiverId;
const B = "party-b" as ReceiverId;

const donation = (receiver: ReceiverId, date: string, amount: number) => {
  const row: unknown[] = [];
  row[DonationField.DonorName] = "Donor";
  row[DonationField.Receiver] = receiver;
  row[DonationField.Amount] = amount;
  row[DonationField.Date] = date;
  return row as unknown as Donation;
};

describe("pickPartyYearSums", () => {
  test("keeps only the parties and years the donor gave to", () => {
    const stats = {
      "2020": { [A]: [1000, 3, ""], [B]: [500, 1, ""] },
      "2021": { [A]: [800, 2, ""] },
    } as unknown as PartyYearStatsByYear;

    expect(pickPartyYearSums([donation(A, "2020-05-01", 10)], stats)).toEqual({
      "2020": { [A]: 1000 },
    });
  });
});

describe("summarizePartyWeight", () => {
  test("computes each party's share per year and finds the peak", () => {
    const summary = summarizePartyWeight(
      [
        donation(A, "2020-01-01", 100),
        donation(A, "2020-06-01", 100),
        donation(A, "2021", 50),
        donation(B, "2021-03-01", 400),
      ],
      { "2020": { [A]: 1000 }, "2021": { [A]: 500, [B]: 800 } },
    );

    expect(summary?.years).toEqual(["2020", "2021"]);
    expect(summary?.parties).toEqual([
      { partyId: B, donorSum: 400 },
      { partyId: A, donorSum: 250 },
    ]);
    expect(summary?.cells.map((c) => [c.partyId, c.year, c.share])).toEqual([
      [A, "2020", 0.2],
      [A, "2021", 0.1],
      [B, "2021", 0.5],
    ]);
    expect(summary?.peak).toMatchObject({ partyId: B, year: "2021" });
  });

  test("caps the share at 100%", () => {
    const summary = summarizePartyWeight([donation(A, "2020-01-01", 300)], {
      "2020": { [A]: 200 },
    });

    expect(summary?.peak.share).toBe(1);
  });

  test("skips donations without a known party total", () => {
    expect(
      summarizePartyWeight([donation(A, "2020-01-01", 300)], {}),
    ).toBeUndefined();
  });
});
