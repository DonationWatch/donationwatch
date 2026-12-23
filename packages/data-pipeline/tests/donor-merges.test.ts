import type { TransparencyData } from "@donationwatch/core/types/transparency";

import { TrackedCountry } from "@donationwatch/core/types/country";
import { COUNTRIES, COUNTRY_CODES } from "@donationwatch/core/utils/countries";
import { readFile } from "node:fs/promises";
import { describe, expect, test } from "vitest";

import { taskDataFile } from "../src/paths";
import { parseJsonTsModule } from "../src/utils";
import { donorNameSimilarity } from "./donor-name-similarity";

const MIN_SIMILARITY = 0.5;

/**
 * Merges of names that have little in common but belong to the same donor, as
 * donor name => source names. Add a source name only after you checked it.
 */
const REVIEWED_MERGES: Partial<
  Record<TrackedCountry, Record<string, string[]>>
> = {
  [TrackedCountry.australia]: {
    "Communications, Electrical and Plumbing Union (CEPU)": [
      "CEPU Communications Division - Divisional Office",
      "CEPU Electrical Energy and Services Division, NSW Divisional Branch",
      "CEPU Plumbing Division Federal Office",
    ],
    "Construction, Forestry, Maritime, Mining & Energy Union (CFMEU)": [
      "CFMEU - Construction & General Division, National Office",
    ],
  },
  [TrackedCountry.germany]: {
    "Bayerische Motoren Werke AG": ["BMW", "BMW AG"],
    Gesamtmetall: [
      "Gesamtverband der Arbeitgeberverbände der Metall- und Elektro-Industrie e.V.",
      "Gesamtverband der Arbeitgeberverbände der Metall- und Elektro-industrie e.V.",
      "Gesamtverband der Arbeitgeberverbände der Metall- und Elektroindustrie e.V.",
    ],
    "Mitteldeutsche Braunkohlengesellschaft mbH": ["MIBRAG mbH"],
    // the committee moved to another ministry
    "Sydslesvigudvalget/ Kulturministeriet, Kulturstyrelsen": [
      "Sydslesvigudvalget/ Undervisningsministeriet Übersetzung: Südschleswig-Ausschuss/ Unterrichtsministerium",
    ],
  },
  [TrackedCountry.netherlands]: {
    "B&S Group B.V.": ["B en S Groep B.V."],
  },
  [TrackedCountry.unitedstates]: {
    "AMERICAN ISRAEL PUBLIC AFFAIRS COMMITTEE": ["AIPAC"],
  },
};

/** Source names that a loader merged into a donor with a different name. */
const suspiciousMerges = (
  normalizedDonors: TransparencyData["normalizedDonors"],
  reviewed: Record<string, string[]> = {},
): string[] =>
  normalizedDonors.flatMap(([donor, sourceNames]) =>
    sourceNames
      .filter(
        (name) =>
          donorNameSimilarity(name, donor) < MIN_SIMILARITY &&
          !reviewed[donor]?.includes(name),
      )
      .map((name) => `${name} => ${donor}`),
  );

describe("donor merges", () => {
  // A failure means that a `normalizeDonor` rule probably matches too much, so
  // donations show up under the wrong donor. Correct the rule, or add the name
  // to `REVIEWED_MERGES` if it is the same donor.
  test.each([...COUNTRIES])(
    "%s merges no donors with different names",
    async (country) => {
      const { normalizedDonors } = parseJsonTsModule<TransparencyData>(
        await readFile(
          taskDataFile(COUNTRY_CODES[country], "transparency.ts"),
          "utf8",
        ),
      );

      expect(
        suspiciousMerges(normalizedDonors, REVIEWED_MERGES[country]),
      ).toEqual([]);
    },
  );

  // Real merges of a former AU rule that matched every "health" in a name
  test("finds companies that were merged into a union", () => {
    const union = "Health and Community Services Union (HSU)";
    const companies = [
      "MedHealth Group Pty Ltd",
      "Ramsay Health Care Limited",
      "Sonic Healthcare Limited",
    ];

    expect(suspiciousMerges([[union, companies]])).toEqual(
      companies.map((name) => `${name} => ${union}`),
    );
  });

  test("accepts other spellings of the same name", () => {
    expect(
      suspiciousMerges([
        ["T J Morris Ltd", ["TJ Morris Limited"]],
        ["F. Süverkrüp & Söhne GmbH", ["F. Suverkrup und Söhne mbH"]],
        ["Google", ["Google Ireland Limited (368047)"]],
        ["PricewaterhouseCoopers Ltd (PwC)", ["PricewaterCoopers LLP"]],
      ]),
    ).toEqual([]);
  });

  test("a reviewed merge does not allow other names for the same donor", () => {
    const donor = "Bayerische Motoren Werke AG";

    expect(
      suspiciousMerges([[donor, ["BMW", "Acme GmbH"]]], { [donor]: ["BMW"] }),
    ).toEqual([`Acme GmbH => ${donor}`]);
  });
});
