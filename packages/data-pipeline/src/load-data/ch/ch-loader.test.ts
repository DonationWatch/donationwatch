import {
  AddressField,
  DonationField,
} from "@donationwatch/core/types/donation";
import { describe, expect, test, vi } from "vitest";

const mockParse = vi.fn();
vi.mock("node-xlsx", () => ({
  parse: (...args: unknown[]) => mockParse(...args),
}));

import { ChLoader } from "./ch-loader";

const makeRow = (overrides: Record<number, string> = {}) => {
  const row = Array.from({ length: 26 }, () => "");
  row[5] = "Nationalratswahl 2023"; // campaign
  row[11] = "SVP"; // parteizugehoerigkeit
  row[14] = "Muster"; // urheberZuwendungName
  row[15] = "Hans"; // urheberZuwendungFirstname
  row[19] = ""; // urheberZuwendungFirma
  row[21] = "Monetär"; // zuwendungsType
  row[24] = "25000"; // wert
  row[25] = "15.08.2023"; // gewaehrungsDatumZuwendung
  for (const [idx, val] of Object.entries(overrides)) {
    row[Number(idx)] = val;
  }
  return row;
};

describe("CH loader extractYearData", () => {
  test("extracts monetary donations, prefers company over person name, skips non-monetary and consecutive duplicates", async () => {
    const header = Array.from({ length: 26 }, (_, i) => `col${i}`);
    const individualRow = makeRow();
    const duplicateRow = makeRow();
    const companyRow = makeRow({
      11: "FDP",
      14: "",
      15: "",
      19: "Helvetia AG",
      24: "50000",
      25: "01.09.2023",
    });
    const nonMonetaryRow = makeRow({ 21: "Nichtmonetär" });
    const missingDonorRow = makeRow({ 14: "", 15: "", 19: "" });

    mockParse.mockReturnValueOnce([
      { name: "Gesamteinnahmen", data: [] },
      {
        name: "Zuwendungen",
        data: [
          header,
          individualRow,
          duplicateRow,
          companyRow,
          nonMonetaryRow,
          missingDonorRow,
        ],
      },
    ]);

    const loader = new ChLoader();
    const result = await loader.extractYearData("2023");

    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({
      [DonationField.Receiver]: "SVP",
      [DonationField.DonorName]: "Hans Muster",
      [DonationField.Amount]: 25000,
      [DonationField.Date]: "2023-08-15",
      [DonationField.Address]: { [AddressField.Country]: "CH" },
    });
    expect(result[1]).toMatchObject({
      [DonationField.Receiver]: "FDP",
      [DonationField.DonorName]: "Helvetia AG",
      [DonationField.Amount]: 50000,
      [DonationField.Date]: "2023-09-01",
    });
  });
});
