import {
  AddressField,
  DonationField,
} from "@donationwatch/core/types/donation";
import { describe, expect, test } from "vitest";

import { UaLoader } from "./ua-loader";

class TestableUaLoader extends UaLoader {
  constructor(private mockJson = "[]") {
    super();
  }

  protected override async cachedYearData(): Promise<string> {
    return this.mockJson;
  }

  public testNormalizeReceiver(receiver: string) {
    return this.normalizeReceiver(receiver);
  }
}

describe("UA loader", () => {
  test("normalizeReceiver strips Ukrainian party prefix and surrounding quotes", () => {
    const loader = new TestableUaLoader();
    expect(
      loader.testNormalizeReceiver('ПОЛІТИЧНА ПАРТІЯ "СЛУГА НАРОДУ"'),
    ).toBe("СЛУГА НАРОДУ");
    expect(
      loader.testNormalizeReceiver(
        "ПОЛІТИЧНА ПАРТІЯ «ЄВРОПЕЙСЬКА СОЛІДАРНІСТЬ»",
      ),
    ).toBe("ЄВРОПЕЙСЬКА СОЛІДАРНІСТЬ");
  });

  test("extractYearData deduplicates reports by id, normalizes party names, and patches party code", async () => {
    const payload = [
      {
        party: {
          id: "party-uuid-1",
          name: 'ПОЛІТИЧНА ПАРТІЯ "ТЕСТОВА ПАРТІЯ"',
        },
        reports: [
          {
            id: "rep-1",
            payment_operation_date: "2024-03-15",
            payment_amount: 100000,
            payer_name: "Іван Петренко",
          },
          {
            id: "rep-1",
            payment_operation_date: "2024-03-15",
            payment_amount: 100000,
            payer_name: "Іван Петренко",
          },
          {
            id: "rep-2",
            payment_operation_date: "2024-04-01",
            payment_amount: 25000,
            payer_name: "Олена Коваленко",
          },
        ],
      },
      {
        party: { id: "empty-party", name: "Empty Party" },
        reports: [],
      },
    ];

    const loader = new TestableUaLoader(JSON.stringify(payload));
    const result = await loader.extractYearData("2024");

    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({
      [DonationField.Date]: "2024-03-15",
      [DonationField.Receiver]: "ТЕСТОВА ПАРТІЯ",
      [DonationField.Amount]: 100000,
      [DonationField.DonorName]: "Іван Петренко",
      [DonationField.Address]: { [AddressField.Country]: "UA" },
    });
    expect(loader.parties["ТЕСТОВА ПАРТІЯ"]?.code).toBe("party-uuid-1");
    expect(await loader.extractYearData("2024")).toEqual([]);
  });
});
