import type { Brand } from "./brand";
import type { AddressCountryCode } from "./country";
import type { DonorType } from "./donor";

export type ReceiverId = Brand<string, "ReceiverId">;

export const enum AddressField {
  Country,
  State,
  Zip,
}

export interface DonationAddress {
  [AddressField.Country]: AddressCountryCode;
  [AddressField.State]?: string;
}

export interface ExtractedDonationAddress extends DonationAddress {
  [AddressField.Zip]?: string;
}

export const enum DonationType {
  // Private monetary donations
  Money,
  // Regular member dues
  MembershipFee,
  // One-time entry fees
  JoiningFee,
  // In-kind / Non-cash donations
  PropertyOrService,
  // State subsidies (e.g., Short Money, Cranborne Money)
  PublicFunds,
  // Annual total of donations and member or mandate holder fees of one natural person
  // (German annual donor lists, § 25 Abs. 3 PartG: the reports do not separate them)
  DonationsAndFees,
}

export const enum DonationField {
  Id,
  Date,
  DonationType,
  DonorName,
  Amount,
  Receiver,
  Address,
  DonorIndex,
  DonorType,
  // Ultimate Beneficial Owners
  // see https://en.wikipedia.org/wiki/Beneficial_ownership
  UBOs,
  // Official registration / entity number (e.g. UK Companies House CRN, Norwegian OrgNr, French SIREN)
  DonorRegistrationNumber,
  // Initial recipient committee, PAC, or sub-organization when consolidated under a party
  OriginalReceiver,
  OriginalReceiverIndex,
  // Counts earlier rows with the same (donor, party, date, amount); only set when > 0.
  // Input of the donation's stable `txn_` id, see utils/entity-id.ts
  DuplicateIndex,
  // Official publication that lists the donation, where the source publishes
  // one per row (e.g. the German "BT-Drs." number "20/14692" or the id of the
  // Australian donor return). Several donations can share a document, so this
  // is not an id.
  SourceDocument,
}

export interface Donation {
  [DonationField.Id]: string;
  [DonationField.Amount]: number;
  // name of the donor
  [DonationField.DonorName]: string;
  // either year or year-month-day
  [DonationField.Date]: string;
  [DonationField.Address]: DonationAddress;
  [DonationField.Receiver]: ReceiverId;
  [DonationField.DonorType]?: DonorType;
  [DonationField.UBOs]?: string[];
  // being unset = DonationType.Money
  [DonationField.DonationType]?: DonationType;
  [DonationField.DonorRegistrationNumber]?: string;
  [DonationField.OriginalReceiver]?: string;
  [DonationField.DuplicateIndex]?: number;
  [DonationField.SourceDocument]?: string;
}
