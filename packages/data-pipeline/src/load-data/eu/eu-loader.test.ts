import {
  AddressField,
  DonationField,
} from "@donationwatch/core/types/donation";
import { REDACTED_DONOR_KEYWORD } from "@donationwatch/core/utils/config";
import { describe, expect, test, vi } from "vitest";

import type * as UtilModule from "../util";

const mockParseXlsx = vi.fn();
const mockExists = vi.fn();

vi.mock("node-xlsx", () => ({
  parse: (...args: unknown[]) => mockParseXlsx(...args),
}));

vi.mock("../util", async (importOriginal) => {
  const actual = await importOriginal<typeof UtilModule>();
  return {
    ...actual,
    exists: (...args: unknown[]) => mockExists(...args),
  };
});

import { EuLoader } from "./eu-loader";

class TestableEuLoader extends EuLoader {
  public testNormalizeDonor(donor: string, country: "BE" | "FR" | "DE" = "BE") {
    return this.normalizeDonor(donor, { [AddressField.Country]: country });
  }
}

describe("EU loader extractYearData (Excel 2021)", () => {
  test("parses party sheets, normalizes Greek homoglyph country codes, extracts registration numbers, and redacts empty donors", async () => {
    mockExists.mockImplementation(async (filePath: string) =>
      filePath.includes("parties-2021.xlsx"),
    );

    const filler = Array.from({ length: 6 }, () => [""]);
    mockParseXlsx.mockReturnValueOnce([
      {
        name: "Sheet1",
        data: [
          ...filler,
          ["Ø  Alliance of Liberals and Democrats for Europe Party"],
          ["Donations"],
          ["Donor", "Type", "Country", "Value"],
          // Greek homoglyph "ΒΕ" (U+0392 U+0395) -> "BE" + valid Belgian KBO
          ["Amgen NV (0439652401)", "Legal", "ΒΕ", 18000],
          // "EL" -> "GR" + empty donor -> redacted
          ["", "Natural", "EL", 12000],
          // Zero-value placeholder row skipped
          ["-", "", "-", 0],
          ["Total", "", "", 30000],
        ],
      },
    ]);

    const loader = new TestableEuLoader();
    const result = await loader.extractYearData("2021");

    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({
      [DonationField.Receiver]:
        "Alliance of Liberals and Democrats for Europe Party",
      [DonationField.Amount]: 18000,
      [DonationField.Date]: "2021",
      [DonationField.DonorRegistrationNumber]: "0439652401",
      [DonationField.Address]: {
        [AddressField.Country]: "BE",
        [AddressField.State]: "BE",
      },
    });
    expect(result[1]).toMatchObject({
      [DonationField.Amount]: 12000,
      [DonationField.Address]: {
        [AddressField.Country]: "GR",
        [AddressField.State]: "GR",
      },
    });
    expect(result[1][DonationField.DonorName]).toMatch(
      new RegExp(`^${REDACTED_DONOR_KEYWORD}`),
    );
  });
});

describe("EU loader normalizeDonor", () => {
  test("strips only parenthesized blocks containing 4+ digits without eating earlier parenthesized text", () => {
    const loader = new TestableEuLoader();

    expect(loader.testNormalizeDonor("Acme (BE) Corp (0439652401)*")).toBe(
      "Acme (BE) Corp",
    );
    expect(loader.testNormalizeDonor("Google Belgium SA (123456)")).toBe(
      "Google",
    );
  });
});

describe("EU loader PDF-extracted years", () => {
  test("parses PDF fallback years and returns empty array for unsupported years", async () => {
    const loader = new TestableEuLoader();
    const donations2019 = await loader.extractYearData("2019");

    expect(donations2019.length).toBeGreaterThan(0);
    expect(donations2019.every((d) => d[DonationField.Amount] > 0)).toBe(true);
    expect(await loader.extractYearData("1999")).toEqual([]);
  });
});
