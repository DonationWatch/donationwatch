import {
  AddressField,
  DonationField,
  DonationType,
} from "@donationwatch/core/types/donation";
import { describe, expect, test, vi } from "vitest";

const mockExistsSync = vi.fn();
const mockParseXlsx = vi.fn();

vi.mock("fs", () => ({
  existsSync: (...args: unknown[]) => mockExistsSync(...args),
}));

vi.mock("node-xlsx", () => ({
  parse: (...args: unknown[]) => mockParseXlsx(...args),
}));

import { ZaLoader } from "./za-loader";

describe("ZA loader extractYearData", () => {
  test("tracks party sections across rows, skips headers and subtotal rows, parses dates, and maps MONETARY vs IN-KIND", async () => {
    mockExistsSync.mockImplementation((p: string) =>
      p.endsWith("donations-2024-1.xlsx"),
    );

    mockParseXlsx.mockReturnValueOnce([
      {
        name: "Q1",
        data: [
          ["PUBLISHED DECLARATIONS - QUARTER 1"],
          ["SECTION 9 DISCLOSURES"],
          ["AFRICAN NATIONAL CONGRESS"],
          ["Date(s) of Receipt", "Donor", "Type", "Amount"],
          ["05/04/2024", "Acme Mining (Pty) Ltd", "MONETARY", 500000],
          ["SUB-TOTAL:", "", "", 500000],
          [
            "Total Amount Declared by AFRICAN NATIONAL CONGRESS",
            "",
            "",
            500000,
          ],
          ["DEMOCRATIC ALLIANCE"],
          ["12/5/2024", "Cape Logistics", "IN-KIND", 250000],
          ["ACCUMULATIVE TOTAL:", "", "", 750000],
          ["GRAND TOTAL", "", "", 750000],
        ],
      },
    ]);

    const loader = new ZaLoader();
    const result = await loader.extractYearData("2024");

    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({
      [DonationField.Receiver]: "AFRICAN NATIONAL CONGRESS",
      [DonationField.DonorName]: "Acme Mining (Pty) Ltd",
      [DonationField.Date]: "2024-04-05",
      [DonationField.Amount]: 500000,
      [DonationField.DonationType]: DonationType.Money,
      [DonationField.Address]: { [AddressField.Country]: "ZA" },
    });
    expect(result[1]).toMatchObject({
      [DonationField.Receiver]: "DEMOCRATIC ALLIANCE",
      [DonationField.DonorName]: "Cape Logistics",
      [DonationField.Date]: "2024-05-12",
      [DonationField.Amount]: 250000,
      [DonationField.DonationType]: DonationType.PropertyOrService,
    });
  });
});
