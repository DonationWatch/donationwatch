import { describe, expect, test } from "vitest";

import { DonationField } from "../types/donation";
import { donationDateSorter } from "./sort";

describe("donationDateSorter", () => {
  test("sorts donations chronologically ascending by date", () => {
    const items = [
      { idx: "0", [DonationField.Date]: "2024-03-01" },
      { idx: "1", [DonationField.Date]: "2023-12-31" },
      { idx: "2", [DonationField.Date]: "2024-01-15" },
    ];

    expect(items.toSorted(donationDateSorter).map((i) => i.idx)).toEqual([
      "1",
      "2",
      "0",
    ]);
  });

  test("pushes donations with empty dates to the end", () => {
    const items = [
      { idx: "0", [DonationField.Date]: "" },
      { idx: "1", [DonationField.Date]: "2024-01-01" },
      { idx: "2", [DonationField.Date]: "" },
    ];

    const sorted = items.toSorted(donationDateSorter);
    expect(sorted[0].idx).toBe("1");
    expect(sorted[1][DonationField.Date]).toBe("");
    expect(sorted[2][DonationField.Date]).toBe("");
  });

  test("breaks same-date ties by DonationField.Id ascending when both have ids", () => {
    const items = [
      { idx: "0", [DonationField.Date]: "2024-05-01", [DonationField.Id]: "b" },
      { idx: "1", [DonationField.Date]: "2024-05-01", [DonationField.Id]: "a" },
      { idx: "2", [DonationField.Date]: "2024-05-01", [DonationField.Id]: "c" },
    ];

    expect(
      items.toSorted(donationDateSorter).map((i) => i[DonationField.Id]),
    ).toEqual(["a", "b", "c"]);
  });

  test("breaks same-date ties by idx descending when ids are missing", () => {
    const items = [
      { idx: "1", [DonationField.Date]: "2024-05-01" },
      { idx: "3", [DonationField.Date]: "2024-05-01" },
      { idx: "2", [DonationField.Date]: "2024-05-01" },
    ];

    expect(items.toSorted(donationDateSorter).map((i) => i.idx)).toEqual([
      "3",
      "2",
      "1",
    ]);
  });
});
