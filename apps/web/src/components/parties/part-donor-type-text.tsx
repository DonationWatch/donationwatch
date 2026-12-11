"use client";

import type { Donation } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";

import { DonationField } from "@donationwatch/core/types/donation";
import { DonorType } from "@donationwatch/core/types/donor";
import { PartyField } from "@donationwatch/core/types/party";
import { Features, hasFeature } from "@donationwatch/core/utils/features";
import {
  formatCountryCurrency,
  formatNumber,
  formatPercentFormat,
  formatWholeCountryCurrency,
} from "@donationwatch/core/utils/formatter";

import { RankBadge } from "@/components/donations/ranking-item";
import { DonorLink } from "@/components/donors/donor-link";
import { usePartyDonations } from "@/components/parties/party-donations-context";
import { PercentageHint } from "@/components/percentage-hint";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { Translation } from "@/components/translation";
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

/**
 * Answers "how much does {donor type} give {party}" for the party's largest
 * donor type, all-time and in the latest full year. Uses the server-computed
 * answer so the sentence does not change with the filters.
 */
export const PartyDonorTypeAnswerText = () => {
  const {
    meta: { party, donorTypeAnswer: answer },
  } = usePartyDonations();
  const country = useRequiredCountryConfig();
  const t = useTranslations();
  const browserBasedLocale = useBrowserBasedLocale();

  if (!answer) return null;

  // Whole amounts ("£4,947,943"): precise enough to quote, without cents
  const money = (sum: number) =>
    formatWholeCountryCurrency(browserBasedLocale, sum, country);
  const percent = (share: number) =>
    formatPercentFormat(browserBasedLocale, share);
  const { latestFullYear } = answer;
  const variables = {
    party: party[PartyField.Short],
    type: t("party.donor_types.answer.type", {
      type: String(answer.donorType),
    }),
    firstYear: answer.firstYear,
    sum: money(answer.sum),
    share: percent(answer.share),
  };
  // Rows in countries without Features.Donors are aggregates, not named donors
  const topDonor = hasFeature(country, Features.Donors)
    ? latestFullYear?.topDonor
    : undefined;

  return (
    <p>
      {latestFullYear
        ? t("party.donor_types.answer.with_year", {
            ...variables,
            year: latestFullYear.year,
            yearSum: money(latestFullYear.sum),
            yearShare: percent(latestFullYear.share),
          })
        : t("party.donor_types.answer.all_time", variables)}
      {latestFullYear && topDonor ? (
        <>
          {" "}
          <Translation
            t={t}
            translationId={"party.donor_types.answer.top_donor"}
            variables={{
              year: latestFullYear.year,
              donor: <DonorLink donor={topDonor.name} />,
              sum: money(topDonor.sum),
            }}
          />
        </>
      ) : null}
    </p>
  );
};

/** The intro above the donor types charts (per year and treemap). */
export const PartyDonorTypeIntro = ({
  party,
  typeCount,
}: {
  party: Party;
  typeCount: number;
}) => {
  const t = useTranslations();
  const browserBasedLocale = useBrowserBasedLocale();

  return (
    <div className="space-y-2">
      <p>
        {t("party.donor_types.p0")}
        <br />
        {t("party.donor_types.p1", {
          count: typeCount,
          formattedCount: formatNumber(browserBasedLocale, typeCount),
          party: party[PartyField.Short],
        })}
      </p>
      <p>{t("party.donor_types.p2")}</p>
    </div>
  );
};

/** The ranked donor-type findings below the charts. */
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
