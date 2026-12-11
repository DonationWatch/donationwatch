"use client";
import type { Donation } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";
import type { PartyCountBucket } from "@donationwatch/data/queries/years-donor-highlights";

import { DonationField } from "@donationwatch/core/types/donation";
import { PartyField } from "@donationwatch/core/types/party";
import { donationYear } from "@donationwatch/core/utils/date";
import {
  formatCountryCurrency,
  formatNumber,
  formatOneFractionNumber,
  formatPercentFormat,
  formatYearsRange,
} from "@donationwatch/core/utils/formatter";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useEffect, useRef, useState } from "react";

import { UnrankedRankingItem } from "@/components/donations/ranking-item";
import { DonorLink } from "@/components/donors/donor-link";
import Loading from "@/components/loading/loading";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";
import { useBreakpoint } from "@/hooks/use-media-query";

const HistogramItemDetailLine = ({
  amount,
  donor,
}: {
  amount: number;
  donor: string;
}) => {
  const country = useRequiredCountryConfig();
  const browserBasedLocale = useBrowserBasedLocale();
  const fmtAmount = formatCountryCurrency(browserBasedLocale, amount, country);

  return (
    <div className="border-border mb-2 grow flex-wrap items-center justify-between space-y-2 overflow-hidden border-t px-1 py-1.5 leading-none first:border-t-0 odd:bg-white/5 sm:mb-0 sm:flex sm:flex-nowrap sm:space-y-0 dark:odd:bg-zinc-900/5">
      <div className="order-last flex grow basis-full justify-between overflow-hidden font-semibold sm:order-none sm:basis-auto">
        <DonorLink className="truncate" donor={donor} />
      </div>
      <div className="shrink-0 basis-1/2 pr-2 tabular-nums sm:basis-auto sm:text-right">
        {fmtAmount}
      </div>
    </div>
  );
};

export const HistogramItemDetail = ({
  sums,
}: {
  sums: { donor: string; sum: number }[];
}) => {
  const t = useTranslations();
  const parentRef = useRef<HTMLDivElement>(null);
  const isSm = useBreakpoint("sm");

  const rowVirtualizer = useVirtualizer({
    count: sums.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => (isSm ? 28 : 81) + 1,
    overscan: 5,
    directDomUpdates: true,
    directDomUpdatesMode: "transform",
  });

  // re-trigger measure if mobile changes
  useEffect(() => {
    rowVirtualizer?.measure?.();
    // We can't have rowVirtualizer in the list of dependency due to its always being recreated and in turn causing the effect to fire
    // oxlint-disable-next-line eslint-plugin-react-hooks/exhaustive-deps
  }, [isSm]);

  return (
    <div
      className="@container max-h-[500px] overflow-x-hidden overflow-y-auto"
      ref={parentRef}
    >
      <ul
        className="relative w-full"
        aria-label={t("party_donations")}
        ref={rowVirtualizer.containerRef}
      >
        {rowVirtualizer.getVirtualItems().map((virtualItem) => {
          const { donor, sum } = sums[virtualItem.index];

          return (
            <li
              key={virtualItem.key}
              ref={rowVirtualizer.measureElement}
              data-index={virtualItem.index}
              className="border-border absolute top-0 right-0 left-0 flex w-full items-center justify-between space-x-2 border-t first:border-t-0"
            >
              <HistogramItemDetailLine donor={donor} amount={sum} />
            </li>
          );
        })}
      </ul>
    </div>
  );
};

interface DonorSumRow {
  donor: string;
  sum: number;
}

/** The donor count at `index` of all donors sorted by their party count. */
const partyCountAt = (buckets: PartyCountBucket[], index: number) => {
  let seen = 0;
  for (const bucket of buckets) {
    seen += bucket.donors;
    if (index < seen) return bucket.parties;
  }
  return 0;
};

const DonorHistogramTextText = ({
  buckets,
  years,
}: {
  buckets: PartyCountBucket[];
  years: string[];
}) => {
  const t = useTranslations();
  const browserBasedLocale = useBrowserBasedLocale();

  const donorsCount = buckets.reduce((acc, b) => acc + b.donors, 0);
  const maxBucket = buckets.at(-1);
  const maxParties = maxBucket?.parties ?? 0;
  const maxPartiesDonors = maxBucket?.donors ?? 0;
  const justOne = buckets.find((b) => b.parties === 1);

  const mean =
    donorsCount > 0
      ? buckets.reduce((acc, b) => acc + b.parties * b.donors, 0) / donorsCount
      : 0;

  let median = 0;
  if (donorsCount > 0) {
    const mid = Math.floor(donorsCount / 2);
    median =
      donorsCount % 2 === 1
        ? partyCountAt(buckets, mid)
        : (partyCountAt(buckets, mid - 1) + partyCountAt(buckets, mid)) / 2;
  }

  return (
    <>
      <p className="mb-6">
        {t("donors.histogram.p1", {
          years: formatYearsRange(years),
          max: maxParties,
          formattedMax: formatNumber(browserBasedLocale, maxParties),
          donors: maxPartiesDonors,
          formattedDonors: formatNumber(browserBasedLocale, maxPartiesDonors),
          median: formatOneFractionNumber(browserBasedLocale, median),
          // Rounded like `formattedMean`, so `plural` picks the form of the shown number.
          mean: Math.round(mean * 10) / 10,
          formattedMean: formatOneFractionNumber(browserBasedLocale, mean),
        })}
      </p>
      <p className="mb-6"></p>
      {justOne ? (
        <p className="mb-6">
          {t("donors.histogram.p2", {
            percentage: formatPercentFormat(
              browserBasedLocale,
              justOne.donors / donorsCount,
            ),
            formattedSinglePartyDonors: formatNumber(
              browserBasedLocale,
              justOne.donors,
            ),
            totalDonors: donorsCount,
            formattedTotalDonors: formatNumber(browserBasedLocale, donorsCount),
          })}
        </p>
      ) : null}
    </>
  );
};

const DonorHistogramTextList = ({
  buckets,
  donorSumsByPartyCount,
}: {
  buckets: PartyCountBucket[];
  donorSumsByPartyCount: DonorSumsByPartyCount | null;
}) => {
  const t = useTranslations();
  const browserBasedLocale = useBrowserBasedLocale();
  const [expandedBuckets, setExpandedBuckets] = useState<number[]>([]);
  const onToggleExpanded = (partyCount: number) => {
    setExpandedBuckets((prev) =>
      prev.includes(partyCount)
        ? prev.filter((id) => id !== partyCount)
        : [...prev, partyCount],
    );
  };

  return (
    <ul className="mb-6 space-y-1">
      {buckets.map(({ parties, donors }, idx) => {
        const donorSums = donorSumsByPartyCount?.get(parties);
        return (
          <li key={parties}>
            <UnrankedRankingItem
              rank={idx + 1}
              expanded={expandedBuckets.includes(parties)}
              onToggleExpanded={() => onToggleExpanded(parties)}
              detail={
                donorSums ? (
                  <HistogramItemDetail sums={donorSums} />
                ) : (
                  <Loading heightClass="h-20" />
                )
              }
            >
              {t("donors.histogram.item", {
                donors,
                formattedDonors: formatNumber(browserBasedLocale, donors),
                parties,
                formattedParties: formatNumber(browserBasedLocale, parties),
              })}
            </UnrankedRankingItem>
          </li>
        );
      })}
    </ul>
  );
};

/** Party count → the donors who gave to that many parties, biggest first. */
export type DonorSumsByPartyCount = ReadonlyMap<number, DonorSumRow[]>;

/** The donors of `years` and `parties`, biggest first, by the number of parties they gave to. */
export const groupDonorSumsByPartyCount = (
  donations: readonly Donation[],
  years: readonly string[],
  parties: readonly Party[],
): Map<number, DonorSumRow[]> => {
  const yearsSet = new Set<string>(years);
  const partyIdsSet = new Set<string>(parties.map((p) => p[PartyField.Id]));
  const donorSums = new Map<string, number>();
  const donorReceivers = new Map<string, Set<string>>();

  for (const donation of donations) {
    if (!yearsSet.has(donationYear(donation))) continue;
    if (!partyIdsSet.has(donation[DonationField.Receiver])) continue;

    const donor = donation[DonationField.DonorName];
    donorSums.set(
      donor,
      (donorSums.get(donor) ?? 0) + donation[DonationField.Amount],
    );
    const receivers = donorReceivers.get(donor) ?? new Set<string>();
    receivers.add(donation[DonationField.Receiver]);
    donorReceivers.set(donor, receivers);
  }

  const byPartyCount = new Map<number, DonorSumRow[]>();
  for (const [donor, receivers] of donorReceivers) {
    const list = byPartyCount.get(receivers.size) ?? [];
    list.push({ donor, sum: donorSums.get(donor) ?? 0 });
    byPartyCount.set(receivers.size, list);
  }
  for (const list of byPartyCount.values()) {
    list.sort((a, b) => b.sum - a.sum);
  }

  return byPartyCount;
};

/** The histogram summary and the expandable donor list per party count. */
export const YearsDonorHistogramText = ({
  years,
  buckets,
  donorSumsByPartyCount,
}: {
  years: string[];
  buckets: PartyCountBucket[];
  // Null until the donations are loaded; the rows show a loader until then
  donorSumsByPartyCount: DonorSumsByPartyCount | null;
}) => {
  if (buckets.length === 0) return null;

  return (
    <>
      <DonorHistogramTextText buckets={buckets} years={years} />
      <DonorHistogramTextList
        buckets={buckets}
        donorSumsByPartyCount={donorSumsByPartyCount}
      />
    </>
  );
};
