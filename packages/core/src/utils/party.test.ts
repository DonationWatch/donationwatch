import { describe, expect, it } from "vitest";

import type { CountryConfig } from "../types/country-config";
import type { ReceiverId } from "../types/donation";
import type { Party } from "../types/party";
import type { PartyYearStatsByYear } from "../types/party-stats";

import { PartyField } from "../types/party";
import { PartyStatField } from "../types/party-stats";
import { Features } from "./features";
import {
  canShowYearsTimeline,
  getLongName,
  getPartyAlternateNames,
  getPartyFullAndShortName,
  getPrimaryPartySubPage,
  lastPartyStatsDonation,
  latestPartyStatsDonation,
  yearPartiesHaveDatedDonations,
} from "./party";

describe("getPartyFullAndShortName", () => {
  it("uses explicit PartyField.Abbr when present", () => {
    const party: Party = {
      [PartyField.Id]: "BOSA" as ReceiverId,
      [PartyField.Name]: "Build One South Africa",
      [PartyField.Short]: "Build One South Africa",
      [PartyField.Abbr]: "BOSA",
      [PartyField.Sum]: 100,
      [PartyField.Color]: "#fdb316",
      [PartyField.Years]: ["2022", "2026"],
    };

    expect(getPartyFullAndShortName(party)).toBe(
      "Build One South Africa (BOSA)",
    );
  });

  it("falls back to Short when Name differs from Short and Abbr is unset", () => {
    const party: Party = {
      [PartyField.Id]: "CDU" as ReceiverId,
      [PartyField.Name]: "Christlich Demokratische Union Deutschlands",
      [PartyField.Short]: "CDU",
      [PartyField.Sum]: 100,
      [PartyField.Color]: "#373737",
      [PartyField.Years]: ["2010", "2026"],
    };

    expect(getPartyFullAndShortName(party)).toBe(
      "Christlich Demokratische Union Deutschlands (CDU)",
    );
  });

  it("returns Short when Name is unset and Abbr is unset", () => {
    const party: Party = {
      [PartyField.Id]: "LABOUR" as ReceiverId,
      [PartyField.Short]: "Labour Party",
      [PartyField.Sum]: 100,
      [PartyField.Color]: "#E4003B",
      [PartyField.Years]: ["2010", "2026"],
    };

    expect(getPartyFullAndShortName(party)).toBe("Labour Party");
  });

  it("does not duplicate when Abbr is identical to Name", () => {
    const party: Party = {
      [PartyField.Id]: "GOOD" as ReceiverId,
      [PartyField.Short]: "GOOD",
      [PartyField.Abbr]: "GOOD",
      [PartyField.Sum]: 100,
      [PartyField.Color]: "#ec690d",
      [PartyField.Years]: ["2021", "2024"],
    };

    expect(getPartyFullAndShortName(party)).toBe("GOOD");
  });

  it("does not duplicate when Abbr already appears as a word in Name", () => {
    const reclaim: Party = {
      [PartyField.Id]: "RECLAIM" as ReceiverId,
      [PartyField.Name]: "The Reclaim Party",
      [PartyField.Short]: "Reclaim Party",
      [PartyField.Abbr]: "Reclaim",
      [PartyField.Sum]: 100,
      [PartyField.Color]: "#101010",
      [PartyField.Years]: ["2019", "2026"],
    };

    expect(getPartyFullAndShortName(reclaim)).toBe("The Reclaim Party");

    const labour: Party = {
      [PartyField.Id]: "LABOUR" as ReceiverId,
      [PartyField.Name]: "Labour Party",
      [PartyField.Short]: "Labour",
      [PartyField.Abbr]: "Labour",
      [PartyField.Sum]: 100,
      [PartyField.Color]: "#E4003B",
      [PartyField.Years]: ["2010", "2026"],
    };

    expect(getPartyFullAndShortName(labour)).toBe("Labour Party");

    const mnr: Party = {
      [PartyField.Id]: "305" as ReceiverId,
      [PartyField.Name]: "Mouvement national républicain (MNR)",
      [PartyField.Short]: "Mouvement national républicain",
      [PartyField.Sum]: 100,
      [PartyField.Color]: "#000000",
      [PartyField.Years]: ["2010", "2024"],
    };

    expect(getPartyFullAndShortName(mnr)).toBe(
      "Mouvement national républicain (MNR)",
    );

    const most: Party = {
      [PartyField.Id]: "MOST" as ReceiverId,
      [PartyField.Name]: "MOST",
      [PartyField.Short]: "Most",
      [PartyField.Abbr]: "Most",
      [PartyField.Sum]: 100,
      [PartyField.Color]: "#000000",
      [PartyField.Years]: ["2019", "2024"],
    };

    expect(getPartyFullAndShortName(most)).toBe("MOST");
  });

  it("still appends Abbr when Name does not contain it", () => {
    const tories: Party = {
      [PartyField.Id]: "TORIES" as ReceiverId,
      [PartyField.Name]: "Conservative and Unionist Party",
      [PartyField.Short]: "Conservative Party",
      [PartyField.Abbr]: "Tories",
      [PartyField.Sum]: 100,
      [PartyField.Color]: "#00aeef",
      [PartyField.Years]: ["2010", "2026"],
    };

    expect(getPartyFullAndShortName(tories)).toBe(
      "Conservative and Unionist Party (Tories)",
    );
  });
});

describe("getLongName", () => {
  it("returns Name when set", () => {
    const party: Party = {
      [PartyField.Id]: "CDU" as ReceiverId,
      [PartyField.Name]: "Christlich Demokratische Union Deutschlands",
      [PartyField.Short]: "CDU",
      [PartyField.Sum]: 100,
      [PartyField.Color]: "#373737",
      [PartyField.Years]: ["2010", "2026"],
    };

    expect(getLongName(party)).toBe(
      "Christlich Demokratische Union Deutschlands",
    );
  });

  it("falls back to Short when Name is unset", () => {
    const party: Party = {
      [PartyField.Id]: "GOOD" as ReceiverId,
      [PartyField.Short]: "GOOD",
      [PartyField.Sum]: 100,
      [PartyField.Color]: "#ec690d",
      [PartyField.Years]: ["2021", "2024"],
    };

    expect(getLongName(party)).toBe("GOOD");
  });
});

describe("getPrimaryPartySubPage", () => {
  it("returns donors when Features.Donors is enabled", () => {
    expect(getPrimaryPartySubPage({ features: Features.Donors })).toBe(
      "donors",
    );
  });

  it("returns timeline when Features.Donors is disabled", () => {
    expect(getPrimaryPartySubPage({ features: Features.None })).toBe(
      "timeline",
    );
  });
});

describe("getPartyAlternateNames", () => {
  it("deduplicates Short and Abbr and excludes the long name", () => {
    const party: Party = {
      [PartyField.Id]: "RECLAIM" as ReceiverId,
      [PartyField.Name]: "The Reclaim Party",
      [PartyField.Short]: "Reclaim Party",
      [PartyField.Abbr]: "Reclaim",
      [PartyField.Sum]: 100,
      [PartyField.Color]: "#101010",
      [PartyField.Years]: ["2019", "2026"],
    };

    expect(getPartyAlternateNames(party)).toEqual(["Reclaim Party", "Reclaim"]);

    const deduped: Party = {
      [PartyField.Id]: "LABOUR" as ReceiverId,
      [PartyField.Name]: "Labour Party",
      [PartyField.Short]: "Labour",
      [PartyField.Abbr]: "Labour",
      [PartyField.Sum]: 100,
      [PartyField.Color]: "#E4003B",
      [PartyField.Years]: ["2010", "2026"],
    };

    expect(getPartyAlternateNames(deduped)).toEqual(["Labour"]);

    const sameAsLong: Party = {
      [PartyField.Id]: "GOOD" as ReceiverId,
      [PartyField.Short]: "GOOD",
      [PartyField.Abbr]: "GOOD",
      [PartyField.Sum]: 100,
      [PartyField.Color]: "#ec690d",
      [PartyField.Years]: ["2021", "2024"],
    };

    expect(getPartyAlternateNames(sameAsLong)).toEqual([]);
  });
});

describe("latestPartyStatsDonation", () => {
  const sums = {
    "2023": {
      cdu: { [PartyStatField.LastDonation]: "2023-08-14" },
      fr_party: { [PartyStatField.LastDonation]: "2023" },
    },
    "2024": {
      cdu: { [PartyStatField.LastDonation]: "2024-11-05" },
      fr_party: { [PartyStatField.LastDonation]: "2024" },
    },
  } as unknown as PartyYearStatsByYear;

  it("keeps year-only dates unpadded while lastPartyStatsDonation pads them", () => {
    const buildTs = new Date("2026-12-12T00:00:00Z").getTime();

    expect(
      latestPartyStatsDonation(sums, { partyId: "fr_party" as ReceiverId }),
    ).toBe("2024");
    expect(
      lastPartyStatsDonation(buildTs, sums, {
        partyId: "fr_party" as ReceiverId,
      }),
    ).toBe("2024-12-31");
  });

  it("returns the latest ISO donation date for a party", () => {
    expect(
      latestPartyStatsDonation(sums, { partyId: "cdu" as ReceiverId }),
    ).toBe("2024-11-05");
  });
});

describe("canShowYearsTimeline", () => {
  const withDates = { features: Features.Date } as CountryConfig;
  const withoutDates = { features: Features.None } as CountryConfig;

  const sums = {
    "2023": {
      cdu: {
        [PartyStatField.LastDonation]: "2023-11-05",
        [PartyStatField.HasYearOnlyDonations]: true,
      },
    },
    "2024": {
      cdu: {
        [PartyStatField.LastDonation]: "2024",
        [PartyStatField.HasYearOnlyDonations]: true,
      },
    },
  } as unknown as PartyYearStatsByYear;

  it("shows single-year timeline when a dated country has mixed dated and year-only donations", () => {
    expect(yearPartiesHaveDatedDonations(sums, ["2023"])).toBe(true);
    expect(canShowYearsTimeline(withDates, sums, ["2023"])).toBe(true);
  });

  it("hides single-year timeline when a dated country has only year-only donations", () => {
    expect(yearPartiesHaveDatedDonations(sums, ["2024"])).toBe(false);
    expect(canShowYearsTimeline(withDates, sums, ["2024"])).toBe(false);
    expect(canShowYearsTimeline(withDates, sums, ["2023", "2024"])).toBe(true);
  });

  it("requires multiple years when Features.Date is disabled", () => {
    expect(canShowYearsTimeline(withoutDates, sums, ["2023"])).toBe(false);
    expect(canShowYearsTimeline(withoutDates, sums, ["2023", "2024"])).toBe(
      true,
    );
  });
});
