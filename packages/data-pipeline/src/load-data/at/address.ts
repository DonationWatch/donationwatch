import type { AddressCountryCode } from "@donationwatch/core/types/country";
import type { DonationAddress } from "@donationwatch/core/types/donation";

import { AddressField } from "@donationwatch/core/types/donation";

import { findZipRegion } from "../zip-ranges";
import { zipMappings } from "./zip-data";

export const extractAddress = (zip: string): DonationAddress => {
  const address: DonationAddress = { [AddressField.Country]: "AT" };

  if (zip.includes("-")) {
    // external donation
    const zipParts = zip.split("-");
    zip = zipParts[1];
    address[AddressField.Country] = zipParts[0] as AddressCountryCode;
  }

  if (zip.length === 5) {
    return { [AddressField.Country]: "DE" };
  }

  if (Number.isNaN(parseInt(zip, 10))) {
    console.log("unknown zip", zip);
  }

  try {
    if (address[AddressField.Country] === "AT") {
      address[AddressField.State] = zipToBundesland(zip);
    }
  } catch (e) {
    console.error(zip);
    throw e;
  }

  return address;
};

export const zipToBundesland = (zip: string): string =>
  findZipRegion(zipMappings, zip);
