import { TrackedCountry } from "@donationwatch/core/types/country";
import BuildAustralia from "@donationwatch/data/countries/australia/build";
import BuildAustria from "@donationwatch/data/countries/austria/build";
import BuildBrazil from "@donationwatch/data/countries/brazil/build";
import BuildCanada from "@donationwatch/data/countries/canada/build";
import BuildCroatia from "@donationwatch/data/countries/croatia/build";
import BuildCzechRepublic from "@donationwatch/data/countries/czechrepublic/build";
import BuildEstonia from "@donationwatch/data/countries/estonia/build";
import BuildEuropeanUnion from "@donationwatch/data/countries/europeanunion/build";
import BuildFinland from "@donationwatch/data/countries/finland/build";
import BuildFrance from "@donationwatch/data/countries/france/build";
import BuildGeorgia from "@donationwatch/data/countries/georgia/build";
import BuildGermany from "@donationwatch/data/countries/germany/build";
import BuildItaly from "@donationwatch/data/countries/italy/build";
import BuildLatvia from "@donationwatch/data/countries/latvia/build";
import BuildLithuania from "@donationwatch/data/countries/lithuania/build";
import BuildNetherlands from "@donationwatch/data/countries/netherlands/build";
import BuildNorway from "@donationwatch/data/countries/norway/build";
import BuildSerbia from "@donationwatch/data/countries/serbia/build";
import BuildSouthAfrica from "@donationwatch/data/countries/southafrica/build";
import BuildSweden from "@donationwatch/data/countries/sweden/build";
import BuildSwitzerland from "@donationwatch/data/countries/switzerland/build";
import BuildTaiwan from "@donationwatch/data/countries/taiwan/build";
import BuildUkraine from "@donationwatch/data/countries/ukraine/build";
import BuildUnitedKingdom from "@donationwatch/data/countries/unitedkingdom/build";
import BuildUnitedStates from "@donationwatch/data/countries/unitedstates/build";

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
  [TrackedCountry.finland]: BuildFinland,
  [TrackedCountry.southafrica]: BuildSouthAfrica,
  [TrackedCountry.unitedstates]: BuildUnitedStates,
  [TrackedCountry.brazil]: BuildBrazil,
  [TrackedCountry.italy]: BuildItaly,
  [TrackedCountry.taiwan]: BuildTaiwan,
  [TrackedCountry.lithuania]: BuildLithuania,
};

export const getBuild = (country: TrackedCountry): BuildMeta => {
  return countryDonation[country];
};
