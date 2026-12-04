"use client";

import type { Donation } from "@donationwatch/core/types/donation";

import {
  AddressField,
  DonationField,
} from "@donationwatch/core/types/donation";

import { CurrencyRankingItem } from "@/components/donations/ranking-item";
import { TopDonationsItemDetailWithParty } from "@/components/loading/loading-top-year-donations-item-detail";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

export const OriginDonationsItem = ({
  id,
  amount,
  rank,
  sum,
  donations,
  expanded,
  onToggleExpanded,
}: {
  id: string;
  amount: number;
  rank: number;
  sum: number;
  donations: Donation[];
  expanded: boolean;
  onToggleExpanded: (expanded: boolean) => void;
}) => {
  const country = useRequiredCountryConfig();
  const t = useTranslations();
  const address = donations.at(0)?.[DonationField.Address];

  if (!address) return null;

  return (
    <li>
      <CurrencyRankingItem
        id={id}
        amount={amount}
        rank={rank}
        sum={sum}
        country={country}
        expanded={expanded}
        onToggleExpanded={onToggleExpanded}
        detail={<TopDonationsItemDetailWithParty donations={donations} />}
      >
        {address[AddressField.State] &&
        address[AddressField.State] !== address[AddressField.Country]
          ? // @ts-expect-error - The translation key is dynamic, but we ensure that it exists by checking the presence of the state and country fields.
            t(`state.${country.id}.${address[AddressField.State]}`)
          : t(`countries.${address[AddressField.Country]}`)}
      </CurrencyRankingItem>
    </li>
  );
};
