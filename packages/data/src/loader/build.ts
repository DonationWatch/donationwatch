import { TrackedCountry } from "@donationwatch/core/types/country";

import BuildAustralia from "../countries/australia/build";
import BuildAustria from "../countries/austria/build";
import BuildCanada from "../countries/canada/build";
import BuildCroatia from "../countries/croatia/build";
import BuildCzechRepublic from "../countries/czechrepublic/build";
import BuildEstonia from "../countries/estonia/build";
import BuildEuropeanUnion from "../countries/europeanunion/build";
import BuildFrance from "../countries/france/build";
import BuildGeorgia from "../countries/georgia/build";
import BuildGermany from "../countries/germany/build";
import BuildLatvia from "../countries/latvia/build";
import BuildNetherlands from "../countries/netherlands/build";
import BuildNorway from "../countries/norway/build";
import BuildSerbia from "../countries/serbia/build";
import BuildSouthAfrica from "../countries/southafrica/build";
import BuildSweden from "../countries/sweden/build";
import BuildSwitzerland from "../countries/switzerland/build";
import BuildUkraine from "../countries/ukraine/build";
import BuildUnitedKingdom from "../countries/unitedkingdom/build";
import BuildUnitedStates from "../countries/unitedstates/build";

export interface BuildMeta {
  // Timestamp of last build that changed donation data or metadata
  t: number;
}

const countryDonation: Record<TrackedCountry, BuildMeta> = {
  [TrackedCountry.germany]: BuildGermany,
  [TrackedCountry.austria]: BuildAustria,
  [TrackedCountry.switzerland]: BuildSwitzerland,
  [TrackedCountry.netherlands]: BuildNetherlands,
  [TrackedCountry.europeanunion]: BuildEuropeanUnion,
  [TrackedCountry.estonia]: BuildEstonia,
  [TrackedCountry.czechrepublic]: BuildCzechRepublic,
  [TrackedCountry.latvia]: BuildLatvia,
  [TrackedCountry.australia]: BuildAustralia,
  [TrackedCountry.unitedkingdom]: BuildUnitedKingdom,
  [TrackedCountry.serbia]: BuildSerbia,
  [TrackedCountry.croatia]: BuildCroatia,
  [TrackedCountry.canada]: BuildCanada,
  [TrackedCountry.georgia]: BuildGeorgia,
  [TrackedCountry.norway]: BuildNorway,
  [TrackedCountry.ukraine]: BuildUkraine,
  [TrackedCountry.france]: BuildFrance,
  [TrackedCountry.sweden]: BuildSweden,
  [TrackedCountry.southafrica]: BuildSouthAfrica,
  [TrackedCountry.unitedstates]: BuildUnitedStates,
};

export const getBuild = (country: TrackedCountry): BuildMeta => {
  return countryDonation[country];
};
