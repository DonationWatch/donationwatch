import "server-only";

export type {
  CountryPartyDonorStats,
  PartyDonorStats,
} from "../queries/get-party-donor-stats";
export { getPartyDonorStats } from "../queries/server-loaders";
