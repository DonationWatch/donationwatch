import {
  AddressField,
  DonationField,
} from "@donationwatch/core/types/donation";
import { PassThrough, Readable } from "stream";
import { describe, expect, test, vi } from "vitest";

let mockCsvContent = "";

vi.mock("fs", () => ({
  default: {
    createReadStream: () => Readable.from([mockCsvContent]),
  },
}));

vi.mock("unzipper", () => ({
  default: {
    ParseOne: () => new PassThrough(),
  },
}));

import { CaLoader } from "./ca-loader";

const makeRow = (overrides: Partial<Record<number, string>> = {}) => {
  const cols = Array.from({ length: 27 }, () => "");
  cols[0] = "Registered parties";
  cols[2] = "Liberal Party of Canada";
  cols[8] = "Annual";
  cols[13] = "Statement of Contributions Received";
  cols[15] = "Estate of Thomas Robinson, _";
  cols[19] = "Toronto";
  cols[20] = "ON";
  cols[21] = "M5V 3L9";
  cols[22] = "2023-05-10";
  cols[23] = "1500.50";
  for (const [idx, val] of Object.entries(overrides)) {
    cols[Number(idx)] = val ?? "";
  }
  return cols.map((c) => `"${c}"`).join(",");
};

describe("CA loader extractYearData", () => {
  test("filters to Registered parties + Annual contributions, fixes 2049 date typo, handles missing address, and guards extractedOnce", async () => {
    mockCsvContent = [
      "header",
      // Valid row with trailing ', _' donor name
      makeRow(),
      // 2049 typo -> 2019 + missing postal/province fallback to CA
      makeRow({
        15: "Jane Doe",
        20: "",
        21: "",
        22: "2049-06-15",
        23: "1200",
      }),
      // Filtered out: wrong entity
      makeRow({ 0: "Candidates" }),
      // Filtered out: wrong financial report part
      makeRow({ 13: "Statement of Loans" }),
      // Filtered out: non-Annual electoral event
      makeRow({ 8: "General Election" }),
      // Filtered out: before minimumProcessedYear (2004)
      makeRow({ 22: "2001-01-01" }),
    ].join("\n");

    const loader = new CaLoader();
    // bypass the on-disk extract cache so this exercises the CSV extraction
    vi.spyOn(
      loader as unknown as {
        cachedExtract: (
          name: string,
          sourceFile: string,
          codeFiles: string[],
          extract: () => Promise<unknown>,
        ) => Promise<unknown>;
      },
      "cachedExtract",
    ).mockImplementation((_name, _sourceFile, _codeFiles, extract) =>
      extract(),
    );
    const result = await loader.extractYearData("2023");

    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({
      [DonationField.DonorName]: "Estate of Thomas Robinson",
      [DonationField.Receiver]: "Liberal Party of Canada",
      [DonationField.Date]: "2023-05-10",
      [DonationField.Amount]: 1500.5,
      [DonationField.Address]: {
        [AddressField.Country]: "CA",
        [AddressField.State]: "ON",
      },
    });
    expect(result[1]).toMatchObject({
      [DonationField.DonorName]: "Jane Doe",
      [DonationField.Date]: "2019-06-15",
      [DonationField.Amount]: 1200,
      [DonationField.Address]: { [AddressField.Country]: "CA" },
    });

    expect(await loader.extractYearData("2024")).toEqual([]);
  });
});
