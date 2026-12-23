import { parseLocaleAmount } from "../amount";

export interface PartyTotalMismatch {
  party: string;
  /** The total in the summary table; undefined when the party is not in it. */
  total: number | undefined;
  /** The sum of the donations extracted for the party. */
  extracted: number;
}

/**
 * Reads the summary table at the top of the sheet: the total the ministry
 * states for each party, keyed by the party name used in the donation rows.
 */
export const readPartyTotals = (rows: string[][]): Map<string, number> => {
  const headerIdx = rows.findIndex(
    (row) => row[0] === "Politieke partij" && row[2] === "Totaalbedrag",
  );
  const totals = new Map<string, number>();
  if (headerIdx !== -1) {
    for (const [party, , total] of rows.slice(headerIdx + 1)) {
      if (!party || party === "Totaal") break;
      totals.set(party.trim(), parseLocaleAmount(total, { decimal: "," }));
    }
  }
  if (totals.size === 0) {
    throw new Error(
      "No party totals found in the summary table, the sheet layout may have changed",
    );
  }
  return totals;
};

/** Compares the stated total of each party with the sum of its extracted donations. */
export const findPartyTotalMismatches = (
  totals: Map<string, number>,
  donations: Array<{ party: string; amount: number }>,
): PartyTotalMismatch[] => {
  const extracted = new Map<string, number>();
  for (const { party, amount } of donations) {
    const name = party.trim();
    extracted.set(name, (extracted.get(name) ?? 0) + amount);
  }

  const parties = new Set([...totals.keys(), ...extracted.keys()]);
  return [...parties]
    .map((party) => ({
      party,
      total: totals.get(party),
      extracted: extracted.get(party) ?? 0,
    }))
    .filter(
      ({ total, extracted }) =>
        total === undefined || Math.abs(total - extracted) >= 0.005,
    );
};
