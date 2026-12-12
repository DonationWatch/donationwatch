"use client";

import type { Donation } from "@donationwatch/core/types/donation";
import type { ConstLocale } from "@donationwatch/core/utils/locales";
import type { PartySum } from "@donationwatch/data/queries/years-overview-stats";

import { RankingList } from "@/components/donations/ranking-item";
import { TopYearDonationsItem } from "@/components/donations/top-year-donations-item";

export const LoadedTopPartyDonations = ({
  locale,
  sum,
  sums,
  donations,
}: {
  locale: ConstLocale;
  donations: Donation[];
  sums: PartySum[];
  sum: number;
}) => {
  return (
    <RankingList.Provider>
      <div className="@container space-y-1">
        {sums.map(([party, data], idx) => (
          <TopYearDonationsItem
            locale={locale}
            rank={idx + 1}
            key={party}
            partyId={party}
            donations={donations}
            amount={data.sum}
            sum={sum}
          />
        ))}
      </div>
    </RankingList.Provider>
  );
};
