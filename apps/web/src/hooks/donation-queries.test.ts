import type { Donation, ReceiverId } from "@donationwatch/core/types/donation";

import { TrackedCountry } from "@donationwatch/core/types/country";
import {
  DONOR_ID_HASH_LEN,
  QUERY_PARAM_BUILD_TS,
} from "@donationwatch/core/utils/config";
import { describe, expect, it } from "vitest";

import {
  EMPTY_DONATIONS,
  buildDonorDonationsUrl,
  buildDonorIdsUrl,
  buildNormalizedUrl,
  buildPartyDonationsUrl,
  buildYearDonationsUrl,
  combineDonationQueries,
  combinePartyDonationQueries,
  createStableDonationQueriesCombiner,
  createStablePartyDonationsCombiner,
  donationQueryKeys,
  filterValidCountryYears,
} from "./donation-queries";

const makeDonation = (id: string, amount: number): Donation =>
  [id, amount] as unknown as Donation;

describe("donationQueryKeys", () => {
  it("builds stable keys for all donation endpoints", () => {
    expect(donationQueryKeys.byYear(TrackedCountry.germany, "2024")).toEqual([
      "germany",
      "donations",
      "by-year",
      "2024",
    ]);
    expect(
      donationQueryKeys.byParty(TrackedCountry.germany, "cdu" as ReceiverId),
    ).toEqual(["germany", "donations", "by-party", "cdu"]);
    expect(
      donationQueryKeys.byDonor(TrackedCountry.germany, "abcdef123456"),
    ).toEqual(["germany", "donations", "by-donor", "abcdef123456"]);
    expect(donationQueryKeys.normalized(TrackedCountry.germany)).toEqual([
      "germany",
      "normalized",
    ]);
    expect(donationQueryKeys.donorIds(TrackedCountry.germany)).toEqual([
      "germany",
      "donor-ids",
    ]);
    expect(donationQueryKeys.detectedCountry()).toEqual(["detected-country"]);
  });
});

describe("URL builders", () => {
  const buildTs = 1700000000;

  it("builds year, party, normalized, and donor-ids URLs with build timestamp", () => {
    expect(buildYearDonationsUrl(TrackedCountry.germany, "2024", buildTs)).toBe(
      `/data/germany/donations/by-year/2024.json?${QUERY_PARAM_BUILD_TS}=${buildTs}`,
    );
    expect(
      buildPartyDonationsUrl(
        TrackedCountry.unitedstates,
        "dem" as ReceiverId,
        buildTs,
      ),
    ).toBe(
      `/data/unitedstates/donations/by-party/dem.json?${QUERY_PARAM_BUILD_TS}=${buildTs}`,
    );
    expect(buildNormalizedUrl(TrackedCountry.unitedkingdom, buildTs)).toBe(
      `/data/unitedkingdom/normalized.json?${QUERY_PARAM_BUILD_TS}=${buildTs}`,
    );
    expect(buildDonorIdsUrl(TrackedCountry.australia, buildTs)).toBe(
      `/data/australia/donor-ids.json?${QUERY_PARAM_BUILD_TS}=${buildTs}`,
    );
  });

  it("truncates donorId to DONOR_ID_HASH_LEN for sharded donor files", () => {
    const donorId = "abcdef1234567890";
    const expectedPrefix = donorId.substring(0, DONOR_ID_HASH_LEN);

    expect(
      buildDonorDonationsUrl(TrackedCountry.germany, donorId, buildTs),
    ).toBe(
      `/data/germany/donations/by-donor/${expectedPrefix}.json?${QUERY_PARAM_BUILD_TS}=${buildTs}`,
    );
  });
});

describe("filterValidCountryYears", () => {
  it("keeps only years present in the country config in their requested order", () => {
    expect(
      filterValidCountryYears(
        ["2021", "2022", "2023", "2024"],
        ["2024", "1999", "2022", "2025"],
      ),
    ).toEqual(["2024", "2022"]);
  });
});

describe("combineDonationQueries", () => {
  it("returns EMPTY_DONATIONS when no queries have data", () => {
    const result = combineDonationQueries([
      { data: undefined, isLoading: true, error: null, isSuccess: false },
      { data: [], isLoading: false, error: null, isSuccess: true },
    ]);

    expect(result.data).toBe(EMPTY_DONATIONS);
    expect(result.isLoading).toBe(true);
    expect(result.error).toBeNull();
    expect(result.isSuccess).toBe(false);
  });

  it("returns the single array directly without copying when only one query has data", () => {
    const year2024 = [makeDonation("a", 100)];
    const result = combineDonationQueries([
      { data: [], isLoading: false, error: null, isSuccess: true },
      { data: year2024, isLoading: false, error: null, isSuccess: true },
    ]);

    expect(result.data).toBe(year2024);
    expect(result.isLoading).toBe(false);
    expect(result.isSuccess).toBe(true);
  });

  it("flattens multiple non-empty donation arrays and surfaces the first error", () => {
    const d1 = makeDonation("a", 100);
    const d2 = makeDonation("b", 200);
    const err = new Error("Network response was not ok: 503");

    const result = combineDonationQueries([
      { data: [d1], isLoading: false, error: null, isSuccess: true },
      { data: undefined, isLoading: false, error: err, isSuccess: false },
      { data: [d2], isLoading: false, error: null, isSuccess: true },
    ]);

    expect(result.data).toEqual([d1, d2]);
    expect(result.error).toBe(err);
    expect(result.isSuccess).toBe(false);
  });
});

describe("createStableDonationQueriesCombiner", () => {
  it("preserves result and data identity across renders with unchanged query data", () => {
    const combine = createStableDonationQueriesCombiner();
    const y1 = [makeDonation("a", 100)];
    const y2 = [makeDonation("b", 200)];

    const first = combine([
      { data: y1, isLoading: false, error: null, isSuccess: true },
      { data: y2, isLoading: false, error: null, isSuccess: true },
    ]);
    const second = combine([
      { data: y1, isLoading: false, error: null, isSuccess: true },
      { data: y2, isLoading: false, error: null, isSuccess: true },
    ]);

    expect(second).toBe(first);
    expect(second.data).toBe(first.data);
  });

  it("preserves data identity when only status flags change and recomputes when data changes", () => {
    const combine = createStableDonationQueriesCombiner();
    const y1 = [makeDonation("a", 100)];
    const y2 = [makeDonation("b", 200)];
    const y2Updated = [makeDonation("b", 250)];

    const loading = combine([
      { data: y1, isLoading: false, error: null, isSuccess: true },
      { data: y2, isLoading: true, error: null, isSuccess: false },
    ]);
    const settled = combine([
      { data: y1, isLoading: false, error: null, isSuccess: true },
      { data: y2, isLoading: false, error: null, isSuccess: true },
    ]);
    const updated = combine([
      { data: y1, isLoading: false, error: null, isSuccess: true },
      { data: y2Updated, isLoading: false, error: null, isSuccess: true },
    ]);

    expect(settled).not.toBe(loading);
    expect(settled.data).toBe(loading.data);
    expect(updated.data).not.toBe(settled.data);
    expect(updated.data).toEqual([...y1, ...y2Updated]);
  });
});

describe("combinePartyDonationQueries & createStablePartyDonationsCombiner", () => {
  const p1 = "cdu" as ReceiverId;
  const p2 = "spd" as ReceiverId;

  it("maps loaded party donations by ReceiverId and omits pending parties", () => {
    const cduDonations = [makeDonation("a", 500)];
    const result = combinePartyDonationQueries(
      [p1, p2],
      [
        { data: cduDonations, isLoading: false, error: null, isSuccess: true },
        { data: undefined, isLoading: true, error: null, isSuccess: false },
      ],
    );

    expect(result.byPartyId.get(p1)).toBe(cduDonations);
    expect(result.byPartyId.has(p2)).toBe(false);
    expect(result.isLoading).toBe(true);
    expect(result.isSuccess).toBe(false);
  });

  it("preserves byPartyId and result identity across renders when inputs are unchanged", () => {
    const combine = createStablePartyDonationsCombiner();
    const cduDonations = [makeDonation("a", 500)];
    const spdDonations = [makeDonation("b", 300)];

    const first = combine(
      [p1, p2],
      [
        { data: cduDonations, isLoading: false, error: null, isSuccess: true },
        { data: spdDonations, isLoading: false, error: null, isSuccess: true },
      ],
    );
    const second = combine(
      [p1, p2],
      [
        { data: cduDonations, isLoading: false, error: null, isSuccess: true },
        { data: spdDonations, isLoading: false, error: null, isSuccess: true },
      ],
    );
    const reordered = combine(
      [p2, p1],
      [
        { data: spdDonations, isLoading: false, error: null, isSuccess: true },
        { data: cduDonations, isLoading: false, error: null, isSuccess: true },
      ],
    );

    expect(second).toBe(first);
    expect(second.byPartyId).toBe(first.byPartyId);
    expect(reordered).not.toBe(first);
    expect(reordered.byPartyId.get(p1)).toBe(cduDonations);
    expect(reordered.byPartyId.get(p2)).toBe(spdDonations);
  });
});
