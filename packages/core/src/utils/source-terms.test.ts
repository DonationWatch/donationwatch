import { describe, expect, test } from "vitest";

import { TrackedCountry } from "../types/country";
import { COUNTRY_CONFIG } from "./country-config";
import {
  dataAttributionFor,
  dataLicenseFor,
  sourceTermsFor,
} from "./source-terms";

describe("dataLicenseFor", () => {
  test("is CC BY 4.0 by default", () => {
    expect(dataLicenseFor(TrackedCountry.unitedkingdom)).toEqual({
      name: "CC BY 4.0",
      url: "https://creativecommons.org/licenses/by/4.0/",
    });
  });

  test("keeps a share-alike source licence", () => {
    expect(dataLicenseFor(TrackedCountry.estonia)).toEqual({
      name: "CC BY-SA 4.0",
      url: "https://creativecommons.org/licenses/by-sa/4.0/",
    });
  });
});

describe("dataAttributionFor", () => {
  test("appends the credit line the source requires", () => {
    expect(dataAttributionFor(TrackedCountry.unitedkingdom)).toBe(
      "DonationWatch (donation.watch), CC BY 4.0. Electoral Commission, political finance register (https://search.electoralcommission.org.uk/). Contains public sector information licensed under the Open Government Licence v3.0.",
    );
  });

  test("adds the data date where the source asks for one", () => {
    expect(
      dataAttributionFor(TrackedCountry.unitedkingdom, {
        dataDate: "2026-12-01",
      }),
    ).toMatch(/Open Government Licence v3\.0\. Accessed 2026-12-01\.$/);
    expect(
      dataAttributionFor(TrackedCountry.croatia, {
        dataDate: "2026-12-01",
      }),
    ).toMatch(/izbori\.hr.*Pristupljeno 2026-12-01\.$/);
    expect(
      dataAttributionFor(TrackedCountry.australia, { dataDate: "2026-12-01" }),
    ).not.toContain("2026-12-01");
  });

  test("adds the official document of a single donation", () => {
    expect(
      dataAttributionFor(TrackedCountry.germany, {
        sourceDocument: "BT-Drs. 20/14692",
      }),
    ).toMatch(/verändert\. BT-Drs\. 20\/14692\.$/);
  });

  test("names the source where it asks for no credit line", () => {
    expect(dataAttributionFor(TrackedCountry.netherlands)).toBe(
      "DonationWatch (donation.watch), CC BY 4.0, based on Rijksoverheid",
    );
  });
});

describe("sourceTerms", () => {
  test("an attribution or share-alike source has terms and a credit line", () => {
    for (const { id } of Object.values(COUNTRY_CONFIG)) {
      const { reuse, terms, attribution } = sourceTermsFor(id);
      if (reuse !== "attribution" && reuse !== "share-alike") continue;
      expect(terms?.url, id).toBeTruthy();
      expect(attribution, id).toBeTruthy();
    }
  });

  test("an unverified source does not claim published terms", () => {
    for (const { id } of Object.values(COUNTRY_CONFIG)) {
      const { reuse, terms } = sourceTermsFor(id);
      if (reuse !== "unverified") continue;
      expect(terms, id).toBeUndefined();
    }
  });
});
