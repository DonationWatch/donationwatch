import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { ReceiverId } from "@donationwatch/core/types/donation";
import type { DonationId, DonorId } from "@donationwatch/core/utils/entity-id";

import { TrackedCountry } from "@donationwatch/core/types/country";
import { DonationField } from "@donationwatch/core/types/donation";
import { describe, expect, test } from "vitest";

import { buildDonationRecord, wikidataReference } from "./donation-record";

const ukConfig = {
  id: TrackedCountry.unitedkingdom,
  code: "UK",
  currency: "GBP",
  features: 1 << 3, // ExternalDonationIds
  source: { name: "Electoral Commission", url: "https://example.org/ec" },
} as unknown as CountryConfig;

const found = {
  donationId: "txn_uk_b4w3ytejee3y14pc" as DonationId,
  donorId: "dnr_uk_2w0zxy3shecyp2c0" as DonorId,
  country: TrackedCountry.unitedkingdom,
  donation: {
    [DonationField.Id]: "C0123456",
    [DonationField.DonorName]: "Christopher Harborne",
    [DonationField.Receiver]: "REF" as ReceiverId,
    [DonationField.Date]: "2024-03-01",
    [DonationField.Amount]: 50000,
    [DonationField.Address]: { 0: "UK" as const },
  },
};

describe("buildDonationRecord", () => {
  const record = buildDonationRecord({
    found,
    countryConfig: ukConfig,
    locale: "en",
    donorName: "Christopher Harborne",
    partyName: "Reform UK",
  });

  test("links every entity by its stable id", () => {
    expect(record.id).toBe("txn_uk_b4w3ytejee3y14pc");
    expect(record.url).toBe(
      "https://donation.watch/en/donation/txn_uk_b4w3ytejee3y14pc",
    );
    expect(record.donor).toMatchObject({
      id: "dnr_uk_2w0zxy3shecyp2c0",
      name: "Christopher Harborne",
      url: "https://donation.watch/en/unitedkingdom/donor/dnr_uk_2w0zxy3shecyp2c0#txn_uk_b4w3ytejee3y14pc",
    });
    expect(record.party).toMatchObject({
      receiverId: "REF",
      name: "Reform UK",
      url: "https://donation.watch/en/unitedkingdom/party/REF",
    });
    expect(record.party.id).toMatch(/^pty_uk_[0-9a-z]{16}$/);
  });

  test("carries a machine-readable license and an attribution line", () => {
    expect(record.license).toEqual({
      name: "CC BY 4.0",
      url: "https://creativecommons.org/licenses/by/4.0/",
    });
    expect(record.attribution).toBe(
      "DonationWatch (donation.watch), CC BY 4.0. Electoral Commission, political finance register (https://search.electoralcommission.org.uk/). Contains public sector information licensed under the Open Government Licence v3.0.",
    );
  });

  test("states the terms of the official source", () => {
    expect(record.source).toEqual({
      name: "Electoral Commission",
      url: "https://example.org/ec",
      reuse: "attribution",
      terms: {
        name: "Open Government Licence v3.0",
        url: "https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/",
      },
    });
  });

  test("exposes the official source reference where the country has one", () => {
    expect(record.sourceRef).toBe("C0123456");
    expect(record.sourceRefUrl).toBe(
      "https://search.electoralcommission.org.uk/English/Donations/C0123456",
    );
  });

  test("hides the positional row id for countries without source refs", () => {
    const de = buildDonationRecord({
      found: { ...found, country: TrackedCountry.germany },
      countryConfig: {
        ...ukConfig,
        id: TrackedCountry.germany,
        code: "DE",
        features: 0,
      } as CountryConfig,
      locale: "en",
      donorName: "x",
      partyName: "y",
    });
    expect(de.sourceRef).toBeUndefined();
    expect(de.sourceRefUrl).toBeUndefined();
  });

  test("cites the official document and the data date in the credit line", () => {
    const de = buildDonationRecord({
      found: {
        ...found,
        country: TrackedCountry.germany,
        donation: {
          ...found.donation,
          [DonationField.SourceDocument]: "21/200",
        },
      },
      countryConfig: {
        ...ukConfig,
        id: TrackedCountry.germany,
        code: "DE",
        features: 0,
      } as CountryConfig,
      locale: "en",
      donorName: "x",
      partyName: "y",
    });
    expect(de.sourceRef).toBe("BT-Drs. 21/200");
    expect(de.sourceRefUrl).toBe(
      "https://dserver.bundestag.de/btd/21/002/2100200.pdf",
    );
    expect(de.attribution).toMatch(/BT-Drs\. 21\/200\.$/);

    const au = buildDonationRecord({
      found: {
        ...found,
        country: TrackedCountry.australia,
        donation: {
          ...found.donation,
          [DonationField.SourceDocument]: "83196",
        },
      },
      countryConfig: {
        ...ukConfig,
        id: TrackedCountry.australia,
        code: "AU",
        features: 0,
      } as CountryConfig,
      locale: "en",
      donorName: "x",
      partyName: "y",
    });
    expect(au.sourceRef).toBe("AEC return 83196");
    expect(au.sourceRefUrl).toBe(
      "https://transparency.aec.gov.au/AnnualDonor/ReturnDetail?returnId=83196",
    );
    expect(au.attribution).toMatch(/by\/4\.0\/\)\. AEC return 83196\.$/);

    const uk = buildDonationRecord({
      found,
      countryConfig: ukConfig,
      locale: "en",
      donorName: "x",
      partyName: "y",
      dataDate: "2026-12-01",
    });
    expect(uk.attribution).toMatch(/Accessed 2026-12-01\.$/);
  });
});

describe("wikidataReference", () => {
  test("formats reference URL (P854) and retrieved date (P813) for QuickStatements", () => {
    expect(
      wikidataReference(
        "https://donation.watch/en/donation/txn_uk_b4w3ytejee3y14pc",
        "2026-12-04",
      ),
    ).toBe(
      'S854\t"https://donation.watch/en/donation/txn_uk_b4w3ytejee3y14pc"\tS813\t+2026-12-04T00:00:00Z/11',
    );
  });
});
