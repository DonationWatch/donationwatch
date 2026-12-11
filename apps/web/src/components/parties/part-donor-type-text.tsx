"use client";

import type { Donation } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";

import { DonationField } from "@donationwatch/core/types/donation";
import { DonorType } from "@donationwatch/core/types/donor";
import { PartyField } from "@donationwatch/core/types/party";
import { formatCountryCurrency } from "@donationwatch/core/utils/formatter";

import { RankBadge } from "@/components/donations/ranking-item";
import { PercentageHint } from "@/components/percentage-hint";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

export type PartyDonorTypeEntry = [DonorType, { sum: number; count: number }];

export function summarizePartyDonorTypes(
  party: Party,
  donations: Donation[],
  ssrDonorTypes?: Partial<Record<DonorType, { sum: number; count: number }>>,
): { entries: PartyDonorTypeEntry[]; totalSum: number } {
  const sumByType: Partial<Record<DonorType, { sum: number; count: number }>> =
    {};
  let totalSum = 0;

  if (donations.length > 0) {
    donations.forEach((donation) => {
      if (donation[DonationField.Receiver] !== party[PartyField.Id]) return;

      const donorType = donation[DonationField.DonorType] ?? DonorType.Other;

      sumByType[donorType] ??= { sum: 0, count: 0 };
      sumByType[donorType].sum += donation[DonationField.Amount];
      sumByType[donorType].count++;

      totalSum += donation[DonationField.Amount];
    });
  } else if (ssrDonorTypes) {
    for (const [type, stats] of Object.entries(ssrDonorTypes)) {
      if (!stats) continue;
      sumByType[type as unknown as DonorType] = stats;
      totalSum += stats.sum;
    }
  }

  const entries = (
    Object.entries(sumByType) as unknown as PartyDonorTypeEntry[]
  ).toSorted(([, a], [, b]) => b.sum - a.sum);

  return { entries, totalSum };
}

/** The intro above the donor types treemap. */
export const PartyDonorTypeIntro = ({
  party,
  typeCount,
}: {
  party: Party;
  typeCount: number;
}) => {
  const t = useTranslations();

  return (
    <div className="space-y-2">
      <p>
        {t("party.donor_types.p0")}
        <br />
        {t("party.donor_types.p1", {
          count: typeCount,
          party: party[PartyField.Short],
        })}
      </p>
      <p>{t("party.donor_types.p2")}</p>
    </div>
  );
};

/** The ranked donor-type findings below the treemap. */
export const PartyDonorTypeFindings = ({
  entries,
  totalSum,
}: {
  entries: PartyDonorTypeEntry[];
  totalSum: number;
}) => {
  const country = useRequiredCountryConfig();
  const t = useTranslations();
  const browserBasedLocale = useBrowserBasedLocale();

  return (
    <ul className="mx-2 py-2 *:py-1">
      {entries.map(([donorType, stats], idx) => (
        <li
          key={donorType}
          className="flex w-full items-center justify-between text-sm font-semibold"
        >
          <div className="flex items-center overflow-x-hidden">
            <RankBadge rank={idx + 1} />
            <span className="truncate">{t(`donor_type.${donorType}`)}</span>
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
      ))}
    </ul>
  );
};
