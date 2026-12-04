import type { Donation } from "@donationwatch/core/types/donation";

import { TrackedCountry } from "@donationwatch/core/types/country";

const countryDonation: Record<TrackedCountry, () => Promise<Donation[]>> = {
  [TrackedCountry.germany]: () =>
    import("./data/de/donations").then((module) => module.default),
  [TrackedCountry.austria]: () =>
    import("./data/at/donations").then((module) => module.default),
  [TrackedCountry.switzerland]: () =>
    import("./data/ch/donations").then((module) => module.default),
  [TrackedCountry.netherlands]: () =>
    import("./data/nl/donations").then((module) => module.default),
  [TrackedCountry.europeanunion]: () =>
    import("./data/eu/donations").then((module) => module.default),
  [TrackedCountry.estonia]: () =>
    import("./data/ee/donations").then((module) => module.default),
  [TrackedCountry.czechrepublic]: () =>
    import("./data/cz/donations").then((module) => module.default),
  [TrackedCountry.latvia]: () =>
    import("./data/lv/donations").then((module) => module.default),
  [TrackedCountry.australia]: () =>
    import("./data/au/donations").then((module) => module.default),
  [TrackedCountry.unitedkingdom]: () =>
    import("./data/uk/donations").then((module) => module.default),
  [TrackedCountry.serbia]: () =>
    import("./data/rs/donations").then((module) => module.default),
  [TrackedCountry.croatia]: () =>
    import("./data/hr/donations").then((module) => module.default),
  [TrackedCountry.canada]: () =>
    import("./data/ca/donations").then((module) => module.default),
  [TrackedCountry.georgia]: () =>
    import("./data/ge/donations").then((module) => module.default),
  [TrackedCountry.norway]: () =>
    import("./data/no/donations").then((module) => module.default),
  [TrackedCountry.ukraine]: () =>
    import("./data/ua/donations").then((module) => module.default),
  [TrackedCountry.france]: () =>
    import("./data/fr/donations").then((module) => module.default),
  [TrackedCountry.sweden]: () =>
    import("./data/se/donations").then((module) => module.default),
  [TrackedCountry.southafrica]: () =>
    import("./data/za/donations").then((module) => module.default),
  [TrackedCountry.unitedstates]: () =>
    import("./data/us/donations").then((module) => module.default),
};

export const getDonations = async (
  country: TrackedCountry,
): Promise<Donation[]> => countryDonation[country]();
