"use client";
import type { Donation } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";

import { DonationField } from "@donationwatch/core/types/donation";
import { PartyField } from "@donationwatch/core/types/party";
import { donationYear } from "@donationwatch/core/utils/date";
import {
  formatAnd,
  formatCountryCurrency,
  formatNumber,
  formatYearsRange,
} from "@donationwatch/core/utils/formatter";
import { useLocale } from "next-intl";

import { DonorLink } from "@/components/donors/donor-link";
import { FormatAnd } from "@/components/formatter";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { Translation } from "@/components/translation";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

const TOP_DONORS_TO_SHOW = 5;

export const YearsDonorPageText = ({
  years,
  parties,
  donations,
}: {
  years: string[];
  parties: Party[];
  donations: Donation[];
}) => {
  const country = useRequiredCountryConfig();
  const t = useTranslations();
  const locale = useLocale();
  const browserBasedLocale = useBrowserBasedLocale();

  const biggestDonor: { donor: string; amount: number } = {
    donor: "",
    amount: 0,
  };
  const mostDonationsDonor: {
    donor: string;
    count: number;
    sum: number;
  } = {
    donor: "",
    count: 0,
    sum: 0,
  };
  const mostUniquePartiesDonor: {
    donor: string;
    count: number;
    sum: number;
  } = {
    donor: "",
    count: 0,
    sum: 0,
  };

  const yearsSet = new Set<string>(years);
  const partiesSet = new Set<string>(parties.map((p) => p[PartyField.Id]));
  const donorDonations: Record<string, Donation[]> = {};

  donations.forEach((donation) => {
    if (!yearsSet.has(donationYear(donation))) return;
    if (!partiesSet.has(donation[DonationField.Receiver])) return;

    donorDonations[donation[DonationField.DonorName]] ??= [];
    donorDonations[donation[DonationField.DonorName]].push(donation);
  });

  const topDonors = Object.entries(donorDonations)
    .map(([donor, donations]) => ({
      donor,
      amount: donations.reduce(
        (sum, donation) => sum + donation[DonationField.Amount],
        0,
      ),
    }))
    .toSorted((a, b) => b.amount - a.amount)
    .slice(0, TOP_DONORS_TO_SHOW);

  Object.entries(donorDonations).forEach(([donor, donations]) => {
    const groupedDonations = Map.groupBy(
      donations,
      (donation) => donation[DonationField.Receiver],
    );
    const uniquePartiesCount = groupedDonations.size;
    const donorSum = donations.reduce(
      (sum, donation) => sum + donation[DonationField.Amount],
      0,
    );

    if (mostUniquePartiesDonor.count < uniquePartiesCount) {
      mostUniquePartiesDonor.donor = donor;
      mostUniquePartiesDonor.count = uniquePartiesCount;
      mostUniquePartiesDonor.sum = donorSum;
    } else if (
      mostUniquePartiesDonor.count === uniquePartiesCount &&
      mostUniquePartiesDonor.sum < donorSum
    ) {
      mostUniquePartiesDonor.donor = donor;
      mostUniquePartiesDonor.count = uniquePartiesCount;
      mostUniquePartiesDonor.sum = donorSum;
    }

    groupedDonations.forEach((donations) => {
      const sum = donations.reduce(
        (sum, donation) => sum + donation[DonationField.Amount],
        0,
      );

      if (biggestDonor.amount < sum) {
        biggestDonor.donor = donor;
        biggestDonor.amount = sum;
      }
      if (mostDonationsDonor.count < donations.length) {
        mostDonationsDonor.donor = donor;
        mostDonationsDonor.count = donations.length;
        mostDonationsDonor.sum = sum;
      }
    });
  });

  return (
    <>
      <p className="mb-6">
        {t("donors.detail.unique_donors", {
          years: formatAnd(browserBasedLocale, years),
          count: Object.keys(donorDonations).length,
          formattedCount: formatNumber(
            browserBasedLocale,
            Object.keys(donorDonations).length,
          ),
        })}
      </p>

      {topDonors.length > 0 ? (
        <p className="mb-6">
          <Translation
            t={t}
            translationId={"donors.detail.top_3"}
            variables={{
              count: topDonors.length,
              formattedCount: formatNumber(
                browserBasedLocale,
                topDonors.length,
              ),
              years: formatYearsRange(years),
              donors: (
                <FormatAnd
                  locale={locale}
                  items={topDonors.map((d, i) => (
                    <span key={i}>
                      <DonorLink donor={d.donor} /> (
                      {formatCountryCurrency(
                        browserBasedLocale,
                        d.amount,
                        country,
                      )}
                      )
                    </span>
                  ))}
                />
              ),
            }}
          />
        </p>
      ) : null}

      {biggestDonor.amount > 0 ? (
        <p className="mb-6">
          <Translation
            t={t}
            translationId={"donors.detail.biggest_donor"}
            variables={{
              amount: formatCountryCurrency(
                browserBasedLocale,
                biggestDonor.amount,
                country,
              ),
              donor: <DonorLink donor={biggestDonor.donor} />,
            }}
          />
        </p>
      ) : null}
      {mostDonationsDonor.sum > 0 ? (
        <p className="mb-6">
          <Translation
            t={t}
            translationId={"donors.detail.most_donations"}
            variables={{
              count: mostDonationsDonor.count,
              formattedCount: formatNumber(
                browserBasedLocale,
                mostDonationsDonor.count,
              ),
              sum: formatCountryCurrency(
                browserBasedLocale,
                mostDonationsDonor.sum,
                country,
              ),
              donor: <DonorLink donor={mostDonationsDonor.donor} />,
            }}
          />
        </p>
      ) : null}

      {mostUniquePartiesDonor.count > 1 ? (
        <p>
          <Translation
            t={t}
            translationId={"donors.detail.most_unique_parties"}
            variables={{
              count: mostUniquePartiesDonor.count,
              formattedCount: formatNumber(
                browserBasedLocale,
                mostUniquePartiesDonor.count,
              ),
              sum: formatCountryCurrency(
                browserBasedLocale,
                mostUniquePartiesDonor.sum,
                country,
              ),
              donor: <DonorLink donor={mostUniquePartiesDonor.donor} />,
            }}
          />
        </p>
      ) : null}
    </>
  );
};
