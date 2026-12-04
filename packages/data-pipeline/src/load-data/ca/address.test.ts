import { AddressField } from "@donationwatch/core/types/donation";
import { describe, expect, test, vi } from "vitest";

import { extractAddress } from "./address";

describe("extractAddress (Canada)", () => {
  test("uses valid province when postal code format is valid", () => {
    expect(extractAddress("M5V 3L9", "ON", "Toronto")).toEqual({
      [AddressField.Country]: "CA",
      [AddressField.State]: "ON",
    });
  });

  test("accepts NU and NT directly when provided as province even for unmapped X-prefix codes", () => {
    expect(extractAddress("X9A 1A1", "NU", "Arctic Bay")).toEqual({
      [AddressField.Country]: "CA",
      [AddressField.State]: "NU",
    });
    expect(extractAddress("X9A 1A1", "NT", "Inuvik")).toEqual({
      [AddressField.Country]: "CA",
      [AddressField.State]: "NT",
    });
  });

  test("derives province from first letter of postal code when province is missing", () => {
    expect(extractAddress("h2y 1c6", "", "Montreal")).toEqual({
      [AddressField.Country]: "CA",
      [AddressField.State]: "QC",
    });
    expect(extractAddress("V6B1A1", "", "Vancouver")).toEqual({
      [AddressField.Country]: "CA",
      [AddressField.State]: "BC",
    });
  });

  test("maps X-prefix postal codes to Nunavut vs Northwest Territories", () => {
    expect(extractAddress("X0A 0H0", "", "Iqaluit")).toEqual({
      [AddressField.Country]: "CA",
      [AddressField.State]: "NU",
    });
    expect(extractAddress("X1A 2N7", "", "Yellowknife")).toEqual({
      [AddressField.Country]: "CA",
      [AddressField.State]: "NT",
    });
  });

  test("returns unknown country (??) for invalid Canadian postal codes", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(extractAddress("90210", "CA", "Beverly Hills")).toEqual({
      [AddressField.Country]: "??",
    });
    expect(warnSpy).toHaveBeenCalledOnce();
    warnSpy.mockRestore();
  });
});
