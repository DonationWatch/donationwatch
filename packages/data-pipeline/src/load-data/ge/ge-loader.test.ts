import {
  AddressField,
  DonationField,
} from "@donationwatch/core/types/donation";
import { DonorType } from "@donationwatch/core/types/donor";
import { describe, expect, test } from "vitest";

import { GeLoader } from "./ge-loader";

class TestableGeLoader extends GeLoader {
  constructor(private mockJson: string) {
    super();
  }

  protected override async cachedYearData(): Promise<string> {
    return this.mockJson;
  }
}

const makeItem = (overrides: {
  form_id: string;
  amount: string;
  date: string;
  donorName: string;
  legalForm: string;
  partyName: string;
}) => ({
  form_id: overrides.form_id,
  amount: overrides.amount,
  verified_amount: overrides.amount,
  date: overrides.date,
  donor: {
    type: "donor",
    legal_form: overrides.legalForm,
    name: overrides.donorName,
    number: "",
    person_id: "",
    person_name: "",
    person_surname: "",
    legal_name: "",
    legal_id: "",
  },
  politician: {
    name: overrides.partyName,
    name_en: null,
  },
});

describe("GE loader", () => {
  test("extractYearData filters monetary form_ids and year, parses both date formats, and maps legal_form to DonorType", async () => {
    const items = [
      makeItem({
        form_id: "#10 - ფულადი შემოწირულებები",
        amount: "15000.50",
        date: "10/04/2024",
        donorName: "  Giorgi Beridze  ",
        legalForm: "ფიზიკური პირი",
        partyName: "  ქართული ოცნება  ",
      }),
      makeItem({
        form_id:
          "#16 - იურიდიული პირის მიერ განხორციელებული ფულადი შემოწირულებები",
        amount: "50000",
        date: "2024-05-20 12:30:00",
        donorName: "Tbilisi Corp",
        legalForm: "შპს",
        partyName: "ლელო",
      }),
      makeItem({
        form_id: "#11 - არაფულადი შემოწირულებები",
        amount: "9999",
        date: "20/05/2024",
        donorName: "Non Monetary",
        legalForm: "ფიზიკური პირი",
        partyName: "ლელო",
      }),
      makeItem({
        form_id: "#10 - ფულადი შემოწირულებები",
        amount: "5000",
        date: "20/05/2023",
        donorName: "Wrong Year",
        legalForm: "ფიზიკური პირი",
        partyName: "ლელო",
      }),
    ];

    const loader = new TestableGeLoader(JSON.stringify(items));
    const result = await loader.extractYearData("2024");

    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({
      [DonationField.Date]: "2024-04-10",
      [DonationField.Amount]: 15000.5,
      [DonationField.DonorName]: "Giorgi Beridze",
      [DonationField.Receiver]: "ქართული ოცნება",
      [DonationField.DonorType]: DonorType.Individual,
      [DonationField.Address]: { [AddressField.Country]: "GE" },
    });
    expect(result[1]).toMatchObject({
      [DonationField.Date]: "2024-05-20",
      [DonationField.Amount]: 50000,
      [DonationField.DonorName]: "Tbilisi Corp",
      [DonationField.Receiver]: "ლელო",
      [DonationField.DonorType]: DonorType.Company,
    });
  });
});
