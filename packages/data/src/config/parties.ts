import "server-only";
import type { TrackedCountry } from "@donationwatch/core/types/country";
import type { ReceiverId } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";

import { PartyField } from "@donationwatch/core/types/party";
import australia from "@donationwatch/data/countries/australia/parties";
import austria from "@donationwatch/data/countries/austria/parties";
import brazil from "@donationwatch/data/countries/brazil/parties";
import canada from "@donationwatch/data/countries/canada/parties";
import croatia from "@donationwatch/data/countries/croatia/parties";
import czechrepublic from "@donationwatch/data/countries/czechrepublic/parties";
import estonia from "@donationwatch/data/countries/estonia/parties";
import europeanunion from "@donationwatch/data/countries/europeanunion/parties";
import finland from "@donationwatch/data/countries/finland/parties";
import france from "@donationwatch/data/countries/france/parties";
import georgia from "@donationwatch/data/countries/georgia/parties";
import germany from "@donationwatch/data/countries/germany/parties";
import italy from "@donationwatch/data/countries/italy/parties";
import latvia from "@donationwatch/data/countries/latvia/parties";
import lithuania from "@donationwatch/data/countries/lithuania/parties";
import netherlands from "@donationwatch/data/countries/netherlands/parties";
import norway from "@donationwatch/data/countries/norway/parties";
import serbia from "@donationwatch/data/countries/serbia/parties";
import southafrica from "@donationwatch/data/countries/southafrica/parties";
import sweden from "@donationwatch/data/countries/sweden/parties";
import switzerland from "@donationwatch/data/countries/switzerland/parties";
import taiwan from "@donationwatch/data/countries/taiwan/parties";
import ukraine from "@donationwatch/data/countries/ukraine/parties";
import unitedkingdom from "@donationwatch/data/countries/unitedkingdom/parties";
import unitedstates from "@donationwatch/data/countries/unitedstates/parties";

export const PARTIES: Record<TrackedCountry, Party[]> = {
  australia,
  austria,
  brazil,
  canada,
  croatia,
  czechrepublic,
  estonia,
  europeanunion,
  finland,
  france,
  georgia,
  germany,
  italy,
  latvia,
  lithuania,
  netherlands,
  norway,
  serbia,
  southafrica,
  sweden,
  switzerland,
  taiwan,
  ukraine,
  unitedkingdom,
  unitedstates,
};

export const PARTY_MAP: Record<
  TrackedCountry,
  Record<ReceiverId, Party>
> = Object.fromEntries(
  Object.entries(PARTIES).map(([country, parties]) => [
    country,
    Object.fromEntries(parties.map((p) => [p[PartyField.Id], p])),
  ]),
) as Record<TrackedCountry, Record<ReceiverId, Party>>;

export const getPartiesSync = (country: TrackedCountry): Party[] => {
  return PARTIES[country] ?? [];
};

export const getPartySync = (
  country: TrackedCountry,
  partyId: ReceiverId,
): Party => {
  const party = PARTY_MAP[country]?.[partyId];

  if (!party) {
    console.error(`Unknown party ${partyId} (${country})`);
  }

  // Note: theoretically this can be undefined but we usually handle it before it reaches any code that requires the party
  return party as Party;
};

export const getParty = getPartySync;

export const findCorrectParty = (
  country: TrackedCountry,
  possiblePartyId: string,
): Party | undefined => {
  const normalizedPartyId = possiblePartyId
    .toUpperCase()
    // remove anything that's not letter or number
    .replace(/[^A-Z0-9]/g, "")
    .trim();

  return getParty(country, normalizedPartyId as ReceiverId);
};
