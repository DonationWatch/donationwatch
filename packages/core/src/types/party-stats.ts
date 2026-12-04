import type { ReceiverId } from "./donation";

export const enum PartyStatField {
  Sum,
  Count,
  LastDonation,
  HasYearOnlyDonations,
}

export interface PartyYearStats {
  [PartyStatField.Sum]: number;
  [PartyStatField.Count]: number;
  [PartyStatField.LastDonation]: string;
  [PartyStatField.HasYearOnlyDonations]?: boolean;
}

// [year]: { [party]: PartyYearStats }
export type PartyYearStatsByYear = Record<
  string,
  Record<ReceiverId, PartyYearStats>
>;
