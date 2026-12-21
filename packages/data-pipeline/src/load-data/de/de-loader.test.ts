import type { AddressCountryCode } from "@donationwatch/core/types/country";
import type { ReceiverId } from "@donationwatch/core/types/donation";

import {
  AddressField,
  DonationField,
} from "@donationwatch/core/types/donation";
import fs from "fs/promises";
import os from "os";
import path from "path";
import { beforeEach, expect, test } from "vitest";

import type { ExtractedYearData } from "../data-loader";

import { DeLoader, extractDate, extractDrucksache } from "./de-loader";

let loader: DeLoader;

const extractedDonation = ({
  amount,
  name,
  date,
  receiver,
  address,
}: {
  amount: number;
  name: string;
  date: string;
  receiver: string;
  address: { country: string; state: string; zip: string };
}): Omit<ExtractedYearData, "idx"> => ({
  [DonationField.Amount]: amount,
  [DonationField.DonorName]: name,
  [DonationField.Date]: date,
  [DonationField.Receiver]: receiver as ReceiverId,
  [DonationField.Address]: {
    [AddressField.Country]: address.country as AddressCountryCode,
    [AddressField.State]: address.state,
    [AddressField.Zip]: address.zip,
  },
});

beforeEach(() => {
  loader = new DeLoader();
});

test.each([
  [
    "commonly formatted donation",
    "2024",
    {
      tr: 0,
      columns: [
        ["FDP"],
        ["50.001 Euro"],
        ["Philip Harting", "Hubertusweg 21", "32312 Lübbecke"],
        ["10.12.2024"],
        ["11.12.2024 Drs. ", "20/14692"],
      ],
    },
    {
      amount: 50_001,
      name: "Philip Harting",
      date: "2024-12-10",
      receiver: "FDP",
      address: {
        country: "DE",
        state: "NW",
        zip: "32312",
      },
    },
  ],

  // removed donation
  [
    "removed donation",
    "2025",
    {
      tr: 0,
      columns: [
        ["AfD"],
        ["ca. 58.750 Euro"],
        [
          "Prof. Dr. Winfried Stöcker",
          "Am Sonnenberg 9",
          "23627 Groß Grönau ",
          "Nach nochmaliger Prüfung der hinter dem Betrag stehenden Postwurfaktion ist die Bundestagsverwaltung zu dem Ergebnis gekommen, dass es sich hierbei nicht um eine Werbemaßnahme im Sinne von § 27a Parteiengesetz handelte, sondern um eine Meinungsäußerung im Sinne von § 27 Absatz 1a Satz 5 Parteiengesetz.",
        ],
        ["25.02.2025"],
        ["26.02.2025 ", "Drs. 21/200"],
      ],
    },
    undefined,
  ],

  // edge case with weird date
  [
    "date with additional comment",
    "2024",
    {
      tr: 0,
      columns: [
        ["CDU"],
        ["75.000 Euro"],
        [
          "Philip Harting ",
          "Familienstiftung",
          "Bernhard-Wicki-Str. 8",
          "80636 München",
        ],
        [
          "12.12.2025(25.000 ­Euro hiervon am 15.12.2025)",
          "(25.000 ­Euro hiervon am 15.12.2025)",
        ],
        ["15.12.2025", "(Nach­meldung am 15.01.2026)"],
      ],
    },
    {
      amount: 75_000,
      name: "Philip Harting Familienstiftung",
      date: "2025-12-12",
      receiver: "CDU",
      address: {
        country: "DE",
        state: "BY",
        zip: "80636",
      },
    },
  ],

  // joined date donation
  [
    "date with joined days (2)",
    "2010",
    {
      tr: 0,
      columns: [
        ["CDU"],
        ["60.001"],
        ["Allianz SE", "Königinstraße 28", "80802 München"],
        ["10./13.08.2010"],
        ["13.08.2010", "Drs. ", "17/2820"],
      ],
    },
    {
      amount: 60_001,
      name: "Allianz SE",
      date: "2010-08-13",
      receiver: "CDU",
      address: {
        country: "DE",
        state: "BY",
        zip: "80802",
      },
    },
  ],
  [
    "date with joined days (3)",
    "2025",
    {
      tr: 0,
      columns: [
        ["CDU"],
        ["180.000 Euro"],
        [
          "Deutsche Vermögensberatung ",
          "­",
          "Aktiengesellschaft DVAG",
          "Wilhelm-Leuschner-Straße 24",
          "60329 Frankfurt am Main",
        ],
        ["18./20./24.10. 2025"],
        ["28.10.2025", "Drs. ", "21/3536"],
      ],
    },
    {
      amount: 180_000,
      name: "Deutsche Vermögensberatung ­ Aktiengesellschaft DVAG",
      date: "2025-10-24",
      receiver: "CDU",
      address: {
        country: "DE",
        state: "HE",
        zip: "60329",
      },
    },
  ],
  [
    "two dates",
    "2016",
    {
      tr: 0,
      columns: [
        ["SPD"],
        ["90.000,00"],
        ["Evonik Industries AG", "Rellinghauser Straße 1 - 11", "45128 Essen"],
        ["26.10.2016/", "09.11.2016"],
        ["11.11.2016", "Drs. ", "18/10597"],
      ],
    },
    {
      amount: 90_000,
      name: "Evonik Industries AG",
      date: "2016-11-09",
      receiver: "SPD",
      address: {
        country: "DE",
        state: "NW",
        zip: "45128",
      },
    },
  ],

  [
    "trailing name whitespace paragraph",
    "2026",
    {
      tr: 0,
      columns: [
        ["MLPD"],
        ["58.500,00"],
        [
          "Barbara Schilke",
          "Gerüstbauerring 18",
          "18190 Rostock",
          "           ",
        ],
        ["15.04.2026"],
        ["21.04.2026"],
      ],
    },
    {
      amount: 58_500,
      name: "Barbara Schilke",
      date: "2026-04-15",
      receiver: "MLPD",
      address: {
        country: "DE",
        state: "MV",
        zip: "18190",
      },
    },
  ],

  [
    "empty row",
    "2026",
    {
      tr: 4,
      columns: [["\u00a0"], ["\u00a0"], ["\u00a0"], ["\u00a0"], ["\u00a0"]],
    },
    undefined,
  ],
])(`extracts %s`, (_title, year, data, expected) => {
  const extracted = loader.transformRawDonation(data, year);
  expect(extracted).toEqual(
    typeof expected === "undefined"
      ? undefined
      : expect.objectContaining(extractedDonation(expected)),
  );
});

test.each([
  [["2010", ["23.12.2010"]], "2010-12-23"],
  [["2010", ["10./13.08.2010"]], "2010-08-13"],
  [["2010", ["10./12.08.2010"]], "2010-08-12"],
  [["2013", ["06.-08.08.2013"]], "2013-08-08"],
  [["2014", ["23./24.09.2014"]], "2014-09-24"],
  [["2016", ["26.10.2016/", "09.11.2016"]], "2016-11-09"],
  [["2022", ["31.12."]], "2022-12-31"],
  [
    ["2025", ["12.12.2025", "(25.000 ­Euro hiervon am 15.12.2025)"]],
    "2025-12-12",
  ],
  [["2025", ["24./ 26.11.2025"]], "2025-11-26"],
  [["2025", ["18./20./24.10. 2025"]], "2025-10-24"],
  [["2024", ["15.1.2024"]], "2024-01-15"],
  [["2024", ["8.1.2024"]], "2024-01-08"],
] as [[string, string[]], string][])(
  `extracts date variant %s`,
  ([year, html], expected) => {
    expect(extractDate(year, html)).toBe(expected);
  },
);

test("parses HTML with span in td and appends to the last text node", () => {
  const html = `
    <div class="bt-standard-content">
      <table>
        <tbody>
          <tr>
            <td><p>CDU</p></td>
            <td><p>50.000 Euro</p></td>
            <td>
              <p>Bauwert AG<br>Lamer Str. 9<br>93444 <span>Bad Kötzting</span></p>
            </td>
            <td><p>19.06.2026</p></td>
            <td><p>22.06.2026</p></td>
          </tr>
        </tbody>
      </table>
    </div>
  `;
  const parsed = loader.parseHtmlToRawDonations(html);
  expect(parsed).toEqual([
    {
      tr: 0,
      columns: [
        ["CDU"],
        ["50.000 Euro"],
        ["Bauwert AG", "Lamer Str. 9", "93444 Bad Kötzting"],
        ["19.06.2026"],
        ["22.06.2026"],
      ],
    },
  ]);
});

test("parses HTML with span after br in td and does not append to the previous text node", () => {
  const html = `
    <div class="bt-standard-content">
      <table>
        <tbody>
          <tr>
            <td><p>FDP</p></td>
            <td><p>50.001 Euro</p></td>
            <td>
              <p>Christoph Meyer<br>c/o FDP<br>Reinhardtstraße 14<br><span>10117 Berlin</span></p>
            </td>
            <td><p>10.12.2024</p></td>
            <td><p>11.12.2024 Drs. 20/14692</p></td>
          </tr>
        </tbody>
      </table>
    </div>
  `;
  const parsed = loader.parseHtmlToRawDonations(html);
  expect(parsed).toEqual([
    {
      tr: 0,
      columns: [
        ["FDP"],
        ["50.001 Euro"],
        ["Christoph Meyer", "c/o FDP", "Reinhardtstraße 14", "10117 Berlin"],
        ["10.12.2024"],
        ["11.12.2024 Drs. 20/14692"],
      ],
      drucksache: "20/14692",
    },
  ]);
});

test("parses HTML and ignores anchors (links)", () => {
  const html = `
    <div class="bt-standard-content">
      <table>
        <tbody>
          <tr>
            <td><p>CDU</p></td>
            <td><p>55.886,41<sup><a href="#sup1" class="a-link --inline --icon --icon-richtextInternal"><span class="a-link__label">1</span><span class="a-link__label --hidden">(Interner Link)</span></a></sup></p></td>
            <td>
              <p>Bauwert AG<br>Lamer Str. 9<br>93444 Bad Kötzting</p>
            </td>
            <td><p>19.06.2026</p></td>
            <td><p>22.06.2026</p></td>
          </tr>
        </tbody>
      </table>
    </div>
  `;
  const parsed = loader.parseHtmlToRawDonations(html);
  expect(parsed).toEqual([
    {
      tr: 0,
      columns: [
        ["CDU"],
        ["55.886,41"],
        ["Bauwert AG", "Lamer Str. 9", "93444 Bad Kötzting"],
        ["19.06.2026"],
        ["22.06.2026"],
      ],
    },
  ]);
});

test("keeps the Drucksache number of a linked publication", () => {
  const html = `
    <div class="bt-standard-content">
      <table>
        <tbody>
          <tr>
            <td><p>CDU</p></td>
            <td><p>60.000 Euro</p></td>
            <td><p>Example GmbH<br>Musterweg 1<br>10117 Berlin</p></td>
            <td><p>01.02.2013</p></td>
            <td><p>05.02.2013 Drs. <a class="dipLink" href="https://dserver.bundestag.de/btd/17/122/1712267.pdf">17/12267</a></p></td>
          </tr>
        </tbody>
      </table>
    </div>
  `;
  const [row] = loader.parseHtmlToRawDonations(html);
  expect(row.drucksache).toBe("17/12267");
  expect(
    loader.transformRawDonation(row, "2013")?.[DonationField.SourceDocument],
  ).toBe("17/12267");
});

test("leaves out the Drucksache for rows not yet printed in one", () => {
  expect(extractDrucksache("02.12.2026")).toBeUndefined();
});

class PagesLoader extends DeLoader {
  pages: Record<string, string> = {};
  annualListDir = "";

  protected override async cachedYearData(year: string): Promise<string> {
    return this.pages[year] ?? "";
  }

  override annualListFile(year: string) {
    return path.join(this.annualListDir, `annual-list-${year}.json`);
  }
}

const noticePage = (date: string) => `
  <div class="bt-standard-content"><table><tbody><tr>
    <td><p>CDU</p></td>
    <td><p>60.000 Euro</p></td>
    <td><p>Example GmbH<br>Musterweg 1<br>70597 Stuttgart</p></td>
    <td><p>${date}</p></td>
    <td><p>05.01.2024 Drs. 20/10000</p></td>
  </tr></tbody></table></div>`;

test("subtracts a December notice that the Bundestag lists on the page of the next year", async () => {
  const pagesLoader = new PagesLoader();
  pagesLoader.annualListDir = await fs.mkdtemp(
    path.join(os.tmpdir(), "de-annual-list-"),
  );
  await fs.writeFile(
    pagesLoader.annualListFile("2023"),
    JSON.stringify({
      year: 2023,
      parties: ["CDU"],
      rows: [
        {
          party: "CDU",
          name: "Example GmbH",
          amount: 75_000,
          country: "DE",
          zip: "70597",
          drucksache: "20/14930",
          page: 30,
        },
      ],
    }),
  );
  pagesLoader.pages = { "2023": "", "2024": noticePage("27.12.2023") };

  const rows2023 = await pagesLoader.extractYearData("2023");
  const rows2024 = await pagesLoader.extractYearData("2024");

  expect(
    rows2023.map((d) => [d[DonationField.Date], d[DonationField.Amount]]),
  ).toEqual([["2023", 15_000]]);
  expect(
    rows2024.map((d) => [d[DonationField.Date], d[DonationField.Amount]]),
  ).toEqual([["2023-12-27", 60_000]]);
});
