import type { TrackedCountryCode } from "../types/country";

import { TrackedCountry } from "../types/country";

export const COUNTRIES = new Set<TrackedCountry>([
  TrackedCountry.germany,
  TrackedCountry.austria,
  TrackedCountry.switzerland,
  TrackedCountry.unitedkingdom,
  TrackedCountry.netherlands,
  TrackedCountry.europeanunion,
  TrackedCountry.estonia,
  TrackedCountry.czechrepublic,
  TrackedCountry.latvia,
  TrackedCountry.australia,
  TrackedCountry.serbia,
  TrackedCountry.croatia,
  TrackedCountry.canada,
  TrackedCountry.georgia,
  TrackedCountry.norway,
  TrackedCountry.ukraine,
  TrackedCountry.france,
  TrackedCountry.sweden,
  TrackedCountry.finland,
  TrackedCountry.southafrica,
  TrackedCountry.unitedstates,
  TrackedCountry.brazil,
  TrackedCountry.italy,
  TrackedCountry.taiwan,
  TrackedCountry.lithuania,
]);

export const COUNTRY_CODES: Record<TrackedCountry, TrackedCountryCode> = {
  [TrackedCountry.germany]: "DE",
  [TrackedCountry.austria]: "AT",
  [TrackedCountry.switzerland]: "CH",
  [TrackedCountry.unitedkingdom]: "UK",
  [TrackedCountry.netherlands]: "NL",
  [TrackedCountry.europeanunion]: "EU",
  [TrackedCountry.estonia]: "EE",
  [TrackedCountry.czechrepublic]: "CZ",
  [TrackedCountry.latvia]: "LV",
  [TrackedCountry.australia]: "AU",
  [TrackedCountry.serbia]: "RS",
  [TrackedCountry.croatia]: "HR",
  [TrackedCountry.canada]: "CA",
  [TrackedCountry.georgia]: "GE",
  [TrackedCountry.norway]: "NO",
  [TrackedCountry.ukraine]: "UA",
  [TrackedCountry.france]: "FR",
  [TrackedCountry.sweden]: "SE",
  [TrackedCountry.finland]: "FI",
  [TrackedCountry.southafrica]: "ZA",
  [TrackedCountry.unitedstates]: "US",
  [TrackedCountry.brazil]: "BR",
  [TrackedCountry.italy]: "IT",
  [TrackedCountry.taiwan]: "TW",
  [TrackedCountry.lithuania]: "LT",
};

export const countryCodesToCountry: Record<string, TrackedCountry> =
  Object.fromEntries(
    Object.entries(COUNTRY_CODES).map(([country, code]) => [
      code,
      country as TrackedCountry,
    ]),
  );

export const COUNTRY_CODE_LIST: readonly TrackedCountryCode[] =
  Object.values(COUNTRY_CODES);

const COUNTRY_CODE_SET = new Set<string>(COUNTRY_CODE_LIST);

export const isCountryCode = (code: string): code is TrackedCountryCode =>
  COUNTRY_CODE_SET.has(code);

export const getCountryName = (
  country: { code: TrackedCountryCode },
  t: (key: TrackedCountryCode) => string,
): string => {
  return t(country.code);
};

export const getReferencingCountryName = (
  country: { code: TrackedCountryCode },
  t: (key: TrackedCountryCode) => string,
): string => {
  return t(country.code);
};
