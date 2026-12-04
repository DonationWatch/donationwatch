import {
  AddressField,
  DonationField,
} from "@donationwatch/core/types/donation";
import { DONOR_TO_PARTY_BY_YEAR } from "@donationwatch/core/utils/config";
import { describe, expect, test, vi } from "vitest";

const mockParseXlsx = vi.fn();
vi.mock("node-xlsx", () => ({
  parse: (...args: unknown[]) => mockParseXlsx(...args),
}));

import { FrLoader } from "./fr-loader";

class TestableFrLoader extends FrLoader {
  constructor(private mockCsv = "") {
    super();
  }

  protected override async cachedYearData(): Promise<string> {
    return this.mockCsv;
  }
}

const makeRow = (
  length: number,
  partyId: string,
  partyName: string,
  unit: string,
  amountIdx: number,
  amount: string,
) => {
  const cols = Array.from({ length }, () => "");
  cols[0] = partyId;
  cols[1] = partyName;
  cols[2] = unit;
  cols[amountIdx] = amount;
  return cols;
};

describe("FR loader", () => {
  test("extractYearData parses CSV EUR rows with comma decimals, skips non-EUR units, and registers unknown parties", async () => {
    const csv = [
      makeRow(106, "ID", "NOM", "UNITE", 105, "DONS").join(";"),
      makeRow(106, "99999", "Nouveau Parti", "EUR", 105, "12500,50").join(";"),
      makeRow(106, "99998", "Pacific Party", "XPF", 105, "90000").join(";"),
    ].join("\n");

    const loader = new TestableFrLoader(csv);
    const result = await loader.extractYearData("2022");

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      [DonationField.Date]: "2022",
      [DonationField.Receiver]: "99999",
      [DonationField.Amount]: 12500.5,
      [DonationField.DonorName]: `${DONOR_TO_PARTY_BY_YEAR}_2022_99999`,
      [DonationField.Address]: { [AddressField.Country]: "FR" },
    });
    expect(loader.parties["99999"]).toMatchObject({
      name: "Nouveau Parti",
      code: "99999",
    });
  });

  test("extractYearData parses XLSX years respecting dataStartOffset and year-specific euroUnit", async () => {
    mockParseXlsx.mockReturnValueOnce([
      {
        name: "Donations",
        data: [
          ["title"],
          ["subtitle"],
          ["header"],
          makeRow(106, "88888", "Parti XLSX", "Euro", 105, "42000,25"),
          makeRow(106, "88887", "Non Euro", "XPF", 105, "1000"),
        ],
      },
    ]);

    const loader = new TestableFrLoader();
    const result = await loader.extractYearData("2020");

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      [DonationField.Date]: "2020",
      [DonationField.Receiver]: "88888",
      [DonationField.Amount]: 42000.25,
      [DonationField.DonorName]: `${DONOR_TO_PARTY_BY_YEAR}_2020_88888`,
    });
  });

  test("returns empty array for unconfigured year", async () => {
    const loader = new TestableFrLoader();
    expect(await loader.extractYearData("1990")).toEqual([]);
  });
});
