import type { Brand } from "../types/brand";
import type { TrackedCountry, TrackedCountryCode } from "../types/country";
import type { Donation } from "../types/donation";

import { DonationField } from "../types/donation";
import { COUNTRY_CODES } from "./countries";
import { sha1Sync } from "./hash";

/*
 * Stable short IDs for parties, donors and donations.
 *
 * Format: `<kind>_<cc>_<16 chars>`; the 16 chars are lowercase Crockford base32
 * of a 10-byte payload derived from SHA-1 of the entity's identifying data.
 *
 * INVARIANTS (every published ID depends on them):
 * - never change the `dw1:` hash inputs, `normalizeName`, the encoding or the
 *   country codes; a new scheme must use a new version tag.
 * - payload byte 0 is the shard key; a donation copies it from its donor.
 */

export type PartyId = Brand<string, "PartyId">;
export type DonorId = Brand<string, "DonorId">;
export type DonationId = Brand<string, "DonationId">;
export type EntityId = PartyId | DonorId | DonationId;

export const ENTITY_KINDS = ["pty", "dnr", "txn"] as const;
export type EntityKind = (typeof ENTITY_KINDS)[number];

/** Anything that names a country by code, e.g. a `CountryConfig`. */
export type IdCountry = { code: TrackedCountryCode };

export type CountryInput =
  | TrackedCountry
  | TrackedCountryCode
  | Lowercase<TrackedCountryCode>;

const SCHEME = "dw1";
const PAYLOAD_BYTES = 10;
const PAYLOAD_CHARS = 16;
const ALPHABET = "0123456789abcdefghjkmnpqrstvwxyz";

export const ENTITY_ID_REGEX =
  /^(pty|dnr|txn)_[a-z]{2}_[0-9a-hjkmnp-tv-z]{16}$/;

const COUNTRY_SLUGS = new Set<string>(Object.keys(COUNTRY_CODES));

/** Lowercase ID country code (`de`, `uk`, …) for a slug or code. */
export const idCountryCode = (
  country: CountryInput,
): Lowercase<TrackedCountryCode> =>
  (COUNTRY_SLUGS.has(country)
    ? COUNTRY_CODES[country as TrackedCountry]
    : country
  ).toLowerCase() as Lowercase<TrackedCountryCode>;

export const normalizeName = (name: string): string =>
  name.trim().replace(/\s+/g, " ").normalize("NFC").toLowerCase();

const hexToBytes = (hex: string, count: number): Uint8Array => {
  const bytes = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    bytes[i] = parseInt(hex.substring(i * 2, i * 2 + 2), 16);
  }
  return bytes;
};

export const encodeBase32 = (bytes: Uint8Array): string => {
  let out = "";
  let buffer = 0;
  let bits = 0;
  for (const byte of bytes) {
    buffer = (buffer << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      out += ALPHABET[(buffer >>> bits) & 31];
    }
    buffer &= (1 << bits) - 1;
  }
  if (bits > 0) {
    out += ALPHABET[(buffer << (5 - bits)) & 31];
  }
  return out;
};

export const decodeBase32 = (encoded: string): Uint8Array | null => {
  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const char of encoded) {
    const value = ALPHABET.indexOf(char);
    if (value === -1) return null;
    buffer = (buffer << 5) | value;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >>> bits) & 0xff);
    }
    buffer &= (1 << bits) - 1;
  }
  return Uint8Array.from(bytes);
};

/** The 16-char payload of a canonical id (everything after `<kind>_<cc>_`). */
export const idPayload = (id: EntityId): string => id.substring(7);

/** Rebuild a donor id from its country and payload (legacy table values). */
export const donorIdFromPayload = (
  country: CountryInput,
  payload: string,
): DonorId => `dnr_${idCountryCode(country)}_${payload}` as DonorId;

const hashPayload = (seed: string): Uint8Array =>
  hexToBytes(sha1Sync(seed), PAYLOAD_BYTES);

export const generatePartyId = (
  country: CountryInput,
  receiverId: string,
): PartyId => {
  const cc = idCountryCode(country);
  return `pty_${cc}_${encodeBase32(
    hashPayload(`${SCHEME}:party:${cc}:${normalizeName(receiverId)}`),
  )}` as PartyId;
};

export const generateDonorId = (
  country: CountryInput,
  donorName: string,
): DonorId => {
  const cc = idCountryCode(country);
  return `dnr_${cc}_${encodeBase32(
    hashPayload(`${SCHEME}:donor:${cc}:${normalizeName(donorName)}`),
  )}` as DonorId;
};

export interface DonationIdInput {
  donorId: DonorId;
  partyId: PartyId;
  date: string;
  amount: number;
  // counts rows with the same (donor, party, date, amount); unset = 0
  duplicateIndex?: number;
}

export const generateDonationId = (
  country: CountryInput,
  { donorId, partyId, date, amount, duplicateIndex = 0 }: DonationIdInput,
): DonationId => {
  const cc = idCountryCode(country);
  const donorPayload = decodeBase32(idPayload(donorId));
  if (!donorPayload) {
    throw new Error(`Invalid donor id: ${donorId}`);
  }
  const payload = new Uint8Array(PAYLOAD_BYTES);
  payload[0] = donorPayload[0];
  payload.set(
    hexToBytes(
      sha1Sync(
        `${SCHEME}:donation:${cc}:${donorId}:${partyId}:${date}:${amount.toFixed(2)}:${duplicateIndex}`,
      ),
      PAYLOAD_BYTES - 1,
    ),
    1,
  );
  return `txn_${cc}_${encodeBase32(payload)}` as DonationId;
};

export interface ParsedId<K extends EntityKind = EntityKind> {
  kind: K;
  // lowercase ID country code, e.g. `de`
  code: Lowercase<TrackedCountryCode>;
  // web slug, e.g. `germany`
  country: TrackedCountry;
  // 2 hex chars (`00`–`ff`): the donor shard this entity lives in
  shard: string;
  canonical: K extends "pty"
    ? PartyId
    : K extends "dnr"
      ? DonorId
      : K extends "txn"
        ? DonationId
        : EntityId;
}

const CODE_TO_COUNTRY = new Map<string, TrackedCountry>(
  Object.entries(COUNTRY_CODES).map(([country, code]) => [
    code.toLowerCase(),
    country as TrackedCountry,
  ]),
);

const LENIENT_ID_REGEX =
  /^(pty|dnr|txn)[\s_-]*([a-z]{2})[\s_-]*([0-9a-z\s_-]+)$/;

/**
 * Parse an entity id, leniently: accepts uppercase, Crockford look-alikes
 * (`i`/`l` → `1`, `o` → `0`) and `-`, spaces or extra `_` as separators.
 * Returns `null` for anything that is not a valid id of a tracked country.
 */
export function parseId<K extends EntityKind>(
  id: string,
  kind: K,
): ParsedId<K> | null;
export function parseId(id: string): ParsedId | null;
export function parseId(id: string, kind?: EntityKind): ParsedId | null {
  const match = LENIENT_ID_REGEX.exec(id.trim().toLowerCase());
  if (!match) return null;

  const [, parsedKind, code, rawPayload] = match;
  if (kind && parsedKind !== kind) return null;

  const country = CODE_TO_COUNTRY.get(code);
  if (!country) return null;

  const payload = rawPayload
    .replace(/[\s_-]/g, "")
    .replace(/[il]/g, "1")
    .replace(/o/g, "0");
  if (payload.length !== PAYLOAD_CHARS) return null;

  const bytes = decodeBase32(payload);
  if (!bytes) return null;

  return {
    kind: parsedKind as EntityKind,
    code: code as Lowercase<TrackedCountryCode>,
    country,
    shard: bytes[0].toString(16).padStart(2, "0"),
    canonical: `${parsedKind}_${code}_${payload}` as EntityId,
  };
}

/** Today's donor id format: 40 lowercase hex chars (SHA-1 of the raw name). */
export const isLegacyDonorId = (id: string): boolean =>
  /^[0-9a-f]{40}$/i.test(id);

export const donorIdFor = (
  countryConfig: IdCountry,
  donorName: string,
): DonorId => generateDonorId(countryConfig.code, donorName);

export const partyIdFor = (
  countryConfig: IdCountry,
  receiverId: string,
): PartyId => generatePartyId(countryConfig.code, receiverId);

export const donationIdFor = (
  countryConfig: IdCountry,
  donation: Pick<
    Donation,
    | DonationField.DonorName
    | DonationField.Receiver
    | DonationField.Date
    | DonationField.Amount
    | DonationField.DuplicateIndex
  >,
): DonationId =>
  generateDonationId(countryConfig.code, {
    donorId: donorIdFor(countryConfig, donation[DonationField.DonorName]),
    partyId: partyIdFor(countryConfig, donation[DonationField.Receiver]),
    date: donation[DonationField.Date],
    amount: donation[DonationField.Amount],
    duplicateIndex: donation[DonationField.DuplicateIndex],
  });

/**
 * Where a legacy (40-hex SHA-1) donor id lives in the permanent
 * `/data/{country}/legacy-donor-ids/{file}.json` redirect table:
 * the file is the first hex char, the key the next 10 hex chars;
 * the value is the 16-char `dnr_` payload. Never remove the table.
 */
export const legacyDonorIdLookup = (
  sha1: string,
): { file: string; key: string } => {
  const lower = sha1.toLowerCase();
  return { file: lower[0], key: lower.substring(1, 11) };
};

/** The by-donor shard (2 hex chars) holding a donor's donations. */
export const donorShard = (
  countryConfig: IdCountry,
  donorName: string,
): string =>
  decodeBase32(idPayload(donorIdFor(countryConfig, donorName)))![0]
    .toString(16)
    .padStart(2, "0");
