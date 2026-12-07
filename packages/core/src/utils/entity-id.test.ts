import { describe, expect, test } from "vitest";

import type { Donation, ReceiverId } from "../types/donation";

import { TrackedCountry } from "../types/country";
import { DonationField } from "../types/donation";
import { COUNTRIES } from "./countries";
import {
  decodeBase32,
  donationIdFor,
  encodeBase32,
  generateDonationId,
  generateDonorId,
  generatePartyId,
  idCountryCode,
  isLegacyDonorId,
  normalizeName,
  parseId,
} from "./entity-id";

// Pinned vectors computed by an independent implementation (Python hashlib +
// RFC 4648 base32 translated to the Crockford alphabet). If any of these change,
// every published ID changes: never update them, add a new scheme version instead.
describe("scheme lock-in (dw1)", () => {
  test("party id", () => {
    expect(generatePartyId("DE", "CDU")).toBe("pty_de_fngsrhz377scz2d0");
  });

  test("donor id", () => {
    expect(generateDonorId("DE", "Winfried Stöcker")).toBe(
      "dnr_de_b653ekt4vp4ekqzq",
    );
    expect(generateDonorId("UK", "Christopher Harborne")).toBe(
      "dnr_uk_2w0zxy3shecyp2c0",
    );
  });

  test("accepts the country slug as well as the code", () => {
    expect(generateDonorId(TrackedCountry.germany, "Winfried Stöcker")).toBe(
      "dnr_de_b653ekt4vp4ekqzq",
    );
  });

  test("donation id", () => {
    const donorId = generateDonorId("DE", "Winfried Stöcker");
    const partyId = generatePartyId("DE", "CDU");
    const base = { donorId, partyId, date: "2024-03-01", amount: 50000 };

    expect(generateDonationId("DE", { ...base, duplicateIndex: 0 })).toBe(
      "txn_de_b4w3ytejee3y14pc",
    );
    expect(generateDonationId("DE", { ...base, duplicateIndex: 1 })).toBe(
      "txn_de_b7k8g8x493e775fh",
    );
    expect(
      generateDonationId("DE", {
        donorId,
        partyId,
        date: "2023",
        amount: 1234.5,
      }),
    ).toBe("txn_de_b6ynw6jpc4d5ywy9");
  });
});

describe("normalizeName", () => {
  test.each([
    ["  Winfried   Stöcker ", "winfried stöcker"],
    ["Winfried\tStöcker\n", "winfried stöcker"],
    // NFD (o + combining diaeresis) collapses to the NFC form
    ["Winfried Sto\u0308cker", "winfried stöcker"],
    ["WINFRIED STÖCKER", "winfried stöcker"],
  ])("%j -> %j", (input, expected) => {
    expect(normalizeName(input)).toBe(expected);
  });

  test("names differing only by case, whitespace or NFC/NFD share an id", () => {
    expect(generateDonorId("DE", "  winfried   STO\u0308CKER ")).toBe(
      "dnr_de_b653ekt4vp4ekqzq",
    );
  });
});

describe("shard", () => {
  test("a donation's shard equals its donor's shard", () => {
    const donorId = generateDonorId("DE", "Winfried Stöcker");
    const donationId = generateDonationId("DE", {
      donorId,
      partyId: generatePartyId("DE", "CDU"),
      date: "2024-03-01",
      amount: 50000,
    });
    // 0x59 is byte 0 of sha1("dw1:donor:de:winfried stöcker")
    expect(parseId(donorId)?.shard).toBe("59");
    expect(parseId(donationId)?.shard).toBe("59");
  });
});

describe("parseId", () => {
  test("parses a canonical id", () => {
    expect(parseId("dnr_de_b653ekt4vp4ekqzq")).toEqual({
      kind: "dnr",
      code: "de",
      country: TrackedCountry.germany,
      shard: "59",
      canonical: "dnr_de_b653ekt4vp4ekqzq",
    });
  });

  test.each([
    "TXN-DE-B4W3-YTEJ-EE3Y-14PC",
    "txn de b4w3 ytej ee3y 14pc",
    "txn__de__b4w3ytejee3y14pc",
    // look-alikes: I/l -> 1, O -> 0
    "txn_de_b4w3ytejee3yI4pc",
    "TXN_DE_B4W3YTEJEE3YL4PC",
  ])("accepts lenient input %j", (input) => {
    expect(parseId(input)?.canonical).toBe("txn_de_b4w3ytejee3y14pc");
  });

  test("maps o to 0", () => {
    expect(parseId("DNR_UK_2W0ZXY3SHECYP2CO")?.canonical).toBe(
      "dnr_uk_2w0zxy3shecyp2c0",
    );
  });

  test.each([
    ["unknown kind", "abc_de_b653ekt4vp4ekqzq"],
    ["unknown country", "dnr_xx_b653ekt4vp4ekqzq"],
    ["too short", "dnr_de_b653ekt4vp4ekqz"],
    ["too long", "dnr_de_b653ekt4vp4ekqzqq"],
    ["u is not in the alphabet", "dnr_de_b653ekt4vp4ekqzu"],
    ["legacy sha1", "3b2c6e3b3c3e1f7a0d7c8b6a5f4e3d2c1b0a9f8e"],
    ["empty", ""],
  ])("rejects %s", (_, input) => {
    expect(parseId(input)).toBeNull();
  });

  test("can require a kind", () => {
    expect(parseId("dnr_de_b653ekt4vp4ekqzq", "txn")).toBeNull();
    expect(parseId("dnr_de_b653ekt4vp4ekqzq", "dnr")?.kind).toBe("dnr");
  });
});

describe("isLegacyDonorId", () => {
  test("detects 40-hex sha1 ids", () => {
    expect(isLegacyDonorId("3b2c6e3b3c3e1f7a0d7c8b6a5f4e3d2c1b0a9f8e")).toBe(
      true,
    );
    expect(isLegacyDonorId("dnr_de_b653ekt4vp4ekqzq")).toBe(false);
  });
});

describe("base32", () => {
  test("round trips 10 bytes to 16 chars", () => {
    const bytes = Uint8Array.from([0, 1, 2, 127, 128, 200, 250, 254, 255, 42]);
    const encoded = encodeBase32(bytes);
    expect(encoded).toHaveLength(16);
    expect(decodeBase32(encoded)).toEqual(bytes);
  });

  test("rejects characters outside the alphabet", () => {
    expect(decodeBase32("abcu")).toBeNull();
  });
});

describe("donationIdFor", () => {
  const donation: Donation = {
    [DonationField.Id]: "2024-0",
    [DonationField.DonorName]: "Winfried Stöcker",
    [DonationField.Receiver]: "CDU" as ReceiverId,
    [DonationField.Date]: "2024-03-01",
    [DonationField.Amount]: 50000,
    [DonationField.Address]: { 0: "DE" },
  };

  test("computes the id from the donation's own fields", () => {
    expect(donationIdFor({ code: "DE" }, donation)).toBe(
      "txn_de_b4w3ytejee3y14pc",
    );
    expect(
      donationIdFor(
        { code: "DE" },
        { ...donation, [DonationField.DuplicateIndex]: 1 },
      ),
    ).toBe("txn_de_b7k8g8x493e775fh");
  });
});

describe("country codes", () => {
  test("every tracked country has a unique, frozen 2-letter id code", () => {
    const codes = [...COUNTRIES].map((country) => idCountryCode(country));
    expect(codes.every((code) => /^[a-z]{2}$/.test(code))).toBe(true);
    expect(new Set(codes).size).toBe(codes.length);
  });
});
