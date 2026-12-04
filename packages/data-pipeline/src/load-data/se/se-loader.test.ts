import {
  AddressField,
  DonationField,
} from "@donationwatch/core/types/donation";
import { DONOR_TO_PARTY_BY_YEAR } from "@donationwatch/core/utils/config";
import { describe, expect, test } from "vitest";

import { SeLoader } from "./se-loader";

class TestableSeLoader extends SeLoader {
  constructor(private mockTsv: string) {
    super();
  }

  protected override async cachedYearData(): Promise<string> {
    return this.mockTsv;
  }
}

const makeTsvRow = (
  year: string,
  orgNr: string,
  partyId: string,
  partyName: string,
  categoryCode: string,
  amountKr: string,
) => {
  const cols = Array.from({ length: 20 }, () => "");
  cols[0] = year;
  cols[1] = orgNr;
  cols[3] = partyId;
  cols[4] = partyName;
  cols[14] = categoryCode;
  cols[19] = amountKr;
  return cols.join("\t");
};

describe("SE loader extractYearData", () => {
  test("extracts tracked categories (4, 5), parses Swedish number formatting, skips 999999, and only runs once", async () => {
    const tsv = [
      "header",
      makeTsvRow(
        "2023",
        "802000-0001",
        "101",
        "Socialdemokraterna",
        "5",
        "1 250 000,50",
      ),
      makeTsvRow("2023", "802000-0002", "", "Local Party", "4", "50 000"),
      makeTsvRow("2023", "802000-0003", "102", "Moderaterna", "1", "999 999"),
      makeTsvRow(
        "2023",
        "802000-0004",
        "999999",
        "Utan partibeteckning",
        "5",
        "10 000",
      ),
    ].join("\n");

    const loader = new TestableSeLoader(tsv);
    const first = await loader.extractYearData();
    expect(first).toHaveLength(2);
    expect(first[0]).toMatchObject({
      [DonationField.Receiver]: "101",
      [DonationField.Amount]: 1250000.5,
      [DonationField.Date]: "2023",
      [DonationField.DonorName]: `${DONOR_TO_PARTY_BY_YEAR}_2023_101`,
      [DonationField.Address]: { [AddressField.Country]: "SE" },
    });
    expect(first[1]).toMatchObject({
      [DonationField.Receiver]: "802000-0002",
      [DonationField.Amount]: 50000,
    });

    // Subsequent calls return empty array due to extractedOnce guard
    expect(await loader.extractYearData()).toEqual([]);
  });
});
