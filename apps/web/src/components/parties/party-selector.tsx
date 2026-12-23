"use client";

import type { ReceiverId } from "@donationwatch/core/types/donation";

import { PartyField } from "@donationwatch/core/types/party";
import { Button } from "@donationwatch/ui/components/button";
import { useState } from "react";

import { PartyDot } from "@/components/parties/party-dot";
import { useParties } from "@/components/providers/country-provider";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

/**
 * Buttons that switch the country's parties on and off. Needs the `filter`
 * namespace.
 */
export const PartySelector = ({
  selectedPartyIds,
  toggleParty,
  selectAll,
  maxSelection = Number.POSITIVE_INFINITY,
  visibleCount = Number.POSITIVE_INFINITY,
}: {
  selectedPartyIds: ReadonlySet<ReceiverId>;
  toggleParty: (partyId: ReceiverId) => void;
  /** Adds an "All parties" button, for tools where no selection means all. */
  selectAll?: () => void;
  /** The other parties are disabled once so many are selected. */
  maxSelection?: number;
  /** Further parties wait behind a "Show all" button. */
  visibleCount?: number;
}) => {
  const tFilter = useTranslations("filter");
  const tSidebar = useTranslations("sidebar");
  const parties = useParties();
  const [showsAll, setShowsAll] = useState(false);
  // a button that hides a single party would take the same space
  const canCollapse = parties.length > visibleCount + 1;
  const shown =
    canCollapse && !showsAll
      ? parties.filter(
          (party, index) =>
            index < visibleCount || selectedPartyIds.has(party[PartyField.Id]),
        )
      : parties;

  return (
    <fieldset className="m-0 border-0 p-0">
      <legend className="mb-2 text-sm font-medium">{tFilter("parties")}</legend>
      <div className="flex flex-wrap gap-2">
        {selectAll ? (
          <Button
            variant={selectedPartyIds.size === 0 ? "default" : "outline"}
            aria-pressed={selectedPartyIds.size === 0}
            onClick={selectAll}
          >
            {tFilter("all_parties")}
          </Button>
        ) : null}
        {shown.map((party) => {
          const id = party[PartyField.Id];
          const isSelected = selectedPartyIds.has(id);
          return (
            <Button
              key={id}
              variant={isSelected ? "default" : "outline"}
              aria-pressed={isSelected}
              disabled={!isSelected && selectedPartyIds.size >= maxSelection}
              onClick={() => toggleParty(id)}
            >
              <PartyDot party={id} />
            </Button>
          );
        })}
        {canCollapse ? (
          <Button
            variant="ghost"
            aria-expanded={showsAll}
            onClick={() => setShowsAll(!showsAll)}
          >
            {showsAll
              ? tSidebar("show_less")
              : tSidebar("show_all", { num: parties.length })}
          </Button>
        ) : null}
      </div>
    </fieldset>
  );
};
