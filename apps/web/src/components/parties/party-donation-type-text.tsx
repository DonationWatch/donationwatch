"use client";

import type { Donation } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";

import {
  DonationField,
  DonationType,
} from "@donationwatch/core/types/donation";
import { PartyField } from "@donationwatch/core/types/party";
import {
  formatAnd,
  formatCountryCurrency,
  formatNumber,
  formatPercentFormat,
} from "@donationwatch/core/utils/formatter";
import { capitalize } from "@donationwatch/core/utils/string";

import { RankBadge } from "@/components/donations/ranking-item";
import { PercentageHint } from "@/components/percentage-hint";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

export type PartyDonationTypeEntry = [
  DonationType,
  { sum: number; count: number },
];

export function summarizePartyDonationTypes(
  party: Party,
  donations: Donation[],
  ssrDonationTypes?: Partial<
    Record<DonationType, { sum: number; count: number }>
  >,
): { entries: PartyDonationTypeEntry[]; totalSum: number } {
  const sumByType: Partial<
    Record<DonationType, { sum: number; count: number }>
  > = {};
  let totalSum = 0;

  if (donations.length > 0) {
    donations.forEach((donation) => {
      if (donation[DonationField.Receiver] !== party[PartyField.Id]) return;

      const donationType =
        donation[DonationField.DonationType] ?? DonationType.Money;

      sumByType[donationType] ??= { sum: 0, count: 0 };
      sumByType[donationType]!.sum += donation[DonationField.Amount];
      sumByType[donationType]!.count++;

      totalSum += donation[DonationField.Amount];
    });
  } else if (ssrDonationTypes) {
    for (const [type, stats] of Object.entries(ssrDonationTypes)) {
      if (!stats) continue;
      sumByType[Number(type) as DonationType] = stats;
      totalSum += stats.sum;
    }
  }

  const entries: PartyDonationTypeEntry[] = Object.entries(sumByType)
    .map(
      ([type, stats]) =>
        [Number(type) as DonationType, stats] as PartyDonationTypeEntry,
    )
    .toSorted(([, a], [, b]) => b.sum - a.sum);

  return { entries, totalSum };
}

/** The intro above the donation types treemap. */
export const PartyDonationTypeIntro = ({
  party,
  entries,
  totalSum,
}: {
  party: Party;
  entries: PartyDonationTypeEntry[];
  totalSum: number;
}) => {
  const country = useRequiredCountryConfig();
  const browserBasedLocale = useBrowserBasedLocale();
  const tParty = useTranslations("party");
  const tDonationType = useTranslations("donation_type");

  const partyShort = party[PartyField.Short];
  const topEntry = entries[0];
  const topType = topEntry?.[0];

  const topTypeName = topType !== undefined ? tDonationType(`${topType}`) : "";
  const topAmount = topEntry
    ? formatCountryCurrency(browserBasedLocale, topEntry[1].sum, country)
    : "";
  const topPercent =
    topEntry && totalSum > 0
      ? formatPercentFormat(browserBasedLocale, topEntry[1].sum / totalSum)
      : "";
  const topCount = topEntry ? topEntry[1].count : 0;

  const remainingEntries = entries.slice(1);
  const remainingItems = remainingEntries.map(([donationType, stats]) => {
    const typeName = tDonationType(`${donationType}`);
    const amount = formatCountryCurrency(
      browserBasedLocale,
      stats.sum,
      country,
    );
    const percent =
      totalSum > 0
        ? formatPercentFormat(browserBasedLocale, stats.sum / totalSum)
        : "";
    return tParty("donation_types.summary_item", {
      amount,
      percentage: percent,
      type: typeName,
    });
  });

  const remainingTypesText = formatAnd(browserBasedLocale, remainingItems);

  return (
    <div className="space-y-4">
      <p>
        {tParty("donation_types.p0", { party: partyShort })}
        {entries.length === 1 ? (
          <>
            {" "}
            {tParty("donation_types.all_single", {
              party: partyShort,
              type: topTypeName,
              amount: topAmount,
              percentage: topPercent,
              count: topCount,
              formattedCount: formatNumber(browserBasedLocale, topCount),
            })}
          </>
        ) : entries.length > 1 ? (
          <>
            {" "}
            {tParty("donation_types.largest_share", {
              type: topTypeName,
              amount: topAmount,
              percentage: topPercent,
            })}
            {remainingEntries.length > 0 ? (
              <>
                {" "}
                {tParty("donation_types.remaining_share", {
                  types: remainingTypesText,
                })}
              </>
            ) : null}
          </>
        ) : null}
      </p>
      <p>{tParty("donation_types.treemap_guide")}</p>
    </div>
  );
};

/** The ranked donation-type findings below the treemap. */
export const PartyDonationTypeFindings = ({
  entries,
  totalSum,
}: {
  entries: PartyDonationTypeEntry[];
  totalSum: number;
}) => {
  const country = useRequiredCountryConfig();
  const browserBasedLocale = useBrowserBasedLocale();
  const tDonationType = useTranslations("donation_type");

  return (
    <ul className="mx-2 py-2 *:py-1">
      {entries.map(([donationType, stats], idx) => {
        const typeName = capitalize(tDonationType(`${donationType}`));

        return (
          <li
            key={donationType}
            className="flex w-full items-center justify-between text-sm font-semibold"
          >
            <div className="flex items-center overflow-x-hidden">
              <RankBadge rank={idx + 1} />
              <span className="truncate">{typeName}</span>
            </div>
            <div className="ml-2 flex tabular-nums">
              <span className="lg:mr-1">
                {formatCountryCurrency(browserBasedLocale, stats.sum, country)}
              </span>
              <PercentageHint
                browserBasedLocale={browserBasedLocale}
                percentage={stats.sum / totalSum}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
};
