import type { IsoDate } from "./brand";

export type ElectionType =
  | "parliamentary"
  | "presidential"
  | "european"
  | "regional";

export interface PartyElectionResult {
  /** Official valid votes received (e.g. Zweitstimmen in Germany). */
  votes?: number;
  /** Share of valid votes as a percentage in [0, 100]. */
  voteShare: number;
  /** Seats won in the elected body (0 when the party missed the threshold). */
  seats?: number;
  /** Share of total seats as a percentage in [0, 100]. */
  seatShare?: number;
  /** Whether the party joined the governing coalition formed after this election. */
  inGovernment?: boolean;
}

export interface ElectionRecord {
  /** Election day in ISO format (YYYY-MM-DD). */
  date: IsoDate;
  /** Election year (YYYY). */
  year: string;
  type: ElectionType;
  /** Official name of the election (e.g. "Bundestagswahl 2025"). */
  name: string;
  /** Total valid votes cast nationwide. */
  totalVotes?: number;
  /** Total seats in the elected body. */
  totalSeats?: number;
  /** Results keyed by the country's party ID (`PartyField.Id` / `ReceiverId`). */
  results: Record<string, PartyElectionResult>;
}

export interface CountryElectionResults {
  source: {
    name: string;
    url: string;
    /** Short description of the ballot counted (e.g. "Second votes (Zweitstimmen)"). */
    ballot?: string;
  };
  /** Ordered chronologically, oldest first. */
  elections: ElectionRecord[];
}
