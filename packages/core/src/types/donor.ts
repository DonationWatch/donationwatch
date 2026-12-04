import type { DonorInterestAttribution } from "./interests";
import type { PartyYearStatsByYear } from "./party-stats";

export const enum DonorType {
  Other,
  Individual,
  Company,
  TradeUnion,
  PublicFund,
  UnincorporatedAssociation,
  RegisteredPoliticalParty,
  Trust,
  FriendlySociety,
  LimitedLiabilityPartnership,
  BuildingSociety,
  NonProfitLegalEntity,
  AnonymizedDonor,
}

// Type for defining that's later post processed into DonorMeta
// This won't reach the next app
export interface DonorMetaSourceItem {
  wiki?: number;
  interests?: DonorInterestAttribution[];
}

export interface DonorMetaSource {
  donors: Record<string, DonorMetaSourceItem>;
  relations?: [donor: string, kind: RelationKind][][];
}

export type DonorMetaRelation = [
  donor: string,
  kind: RelationKind,
  partySum: PartyYearStatsByYear,
];

export interface DonorMeta {
  wiki?: number;
  relations?: DonorMetaRelation[];
  interests?: DonorInterestAttribution[];
}

export const enum RelationKind {
  family,
  company,
  owner,
  organization,
}
