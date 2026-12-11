"use client";

import type { Donation } from "@donationwatch/core/types/donation";
import type { OriginBucket } from "@donationwatch/data/queries/origin-stats";

import { CurrencyRankingItem } from "@/components/donations/ranking-item";
import { TopDonationsItemDetailWithParty } from "@/components/donations/top-year-donations-item-detail";
import Loading from "@/components/loading/loading";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

export const OriginDonationsItem = ({
  bucket,
  rank,
  sum,
  donations,
  expanded,
  onToggleExpanded,
}: {
  bucket: OriginBucket;
  rank: number;
  sum: number;
  // The bucket's donations, once loaded; the detail shows a loader until then
  donations?: Donation[];
  expanded: boolean;
  onToggleExpanded: (expanded: boolean) => void;
}) => {
  const country = useRequiredCountryConfig();
  const t = useTranslations();

  return (
    <li>
      <CurrencyRankingItem
        amount={bucket.sum}
        rank={rank}
        sum={sum}
        country={country}
        expanded={expanded}
        onToggleExpanded={onToggleExpanded}
        detail={
          donations ? (
            <TopDonationsItemDetailWithParty donations={donations} />
          ) : (
            <Loading heightClass="h-20" />
          )
        }
      >
        {bucket.state && bucket.state !== bucket.country
          ? // @ts-expect-error - The translation key is dynamic, but we ensure that it exists by checking the presence of the state and country fields.
            t(`state.${country.id}.${bucket.state}`)
          : t(`countries.${bucket.country}`)}
      </CurrencyRankingItem>
    </li>
  );
};
