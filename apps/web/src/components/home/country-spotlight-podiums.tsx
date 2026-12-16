import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { Donation, ReceiverId } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";
import type { PartyYearStats } from "@donationwatch/core/types/party-stats";
import type { ConstLocale } from "@donationwatch/core/utils/locales";
import type { BigDonor } from "@donationwatch/data/loader/biggest-donors";

import { DonationField } from "@donationwatch/core/types/donation";
import { PartyField } from "@donationwatch/core/types/party";
import { PartyStatField } from "@donationwatch/core/types/party-stats";
import { BIGGEST_DONATIONS_COUNT } from "@donationwatch/core/utils/config";
import { donationYear } from "@donationwatch/core/utils/date";
import { getDonationDonorName } from "@donationwatch/core/utils/donor";
import { donationIdFor, donorIdFor } from "@donationwatch/core/utils/entity-id";
import { getTranslations } from "next-intl/server";

import {
  FormattedCompactCountryCurrency,
  FormattedNumber,
} from "@/components/browser-based-formatter";
import { DonationPageLink } from "@/components/donations/donation-id";
import { Podium } from "@/components/podium";
import { Translation } from "@/components/translation";
import { donorPath, partyPath } from "@/utils/entity-routes";

const UNKNOWN_PARTY_COLOR = "#71717a";

/** The donor's donation count and sum per party, biggest sum first. */
function getDonorPartyTotals(donor: BigDonor) {
  let count = 0;
  const partySums = new Map<ReceiverId, number>();
  for (const yearStats of Object.values(donor.partyYearSums)) {
    for (const [party, stats] of Object.entries(yearStats) as [
      ReceiverId,
      PartyYearStats,
    ][]) {
      count += stats[PartyStatField.Count];
      partySums.set(
        party,
        (partySums.get(party) ?? 0) + stats[PartyStatField.Sum],
      );
    }
  }
  return {
    count,
    partySums: [...partySums].toSorted(([, a], [, b]) => b - a),
  };
}

export const CountrySpotlightPodiums = async ({
  locale,
  countryConfig,
  biggestDonations,
  biggestDonors,
  parties,
}: {
  locale: ConstLocale;
  countryConfig: CountryConfig;
  biggestDonations: Donation[];
  biggestDonors: BigDonor[];
  parties: Party[];
}) => {
  if (!biggestDonations.length && !biggestDonors.length) return null;

  const [tRoot, tCommon, tCompareParties] = await Promise.all([
    getTranslations({ locale, namespace: "root" }),
    getTranslations({ locale, namespace: "common" }),
    getTranslations({ locale, namespace: "compare_parties" }),
  ]);

  const partiesById = new Map(parties.map((p) => [p[PartyField.Id], p]));
  const getParty = (partyId: ReceiverId) => {
    const party = partiesById.get(partyId);
    return {
      id: partyId,
      short: party?.[PartyField.Short] ?? partyId,
      color: party?.[PartyField.Color] ?? UNKNOWN_PARTY_COLOR,
      href: partyPath(locale, countryConfig.id, partyId, "donors"),
    };
  };

  // side by side, both podiums show the same number of entries
  const podiumSize =
    biggestDonations.length > 0 && biggestDonors.length > 0
      ? Math.min(
          BIGGEST_DONATIONS_COUNT,
          biggestDonations.length,
          biggestDonors.length,
        )
      : BIGGEST_DONATIONS_COUNT;

  return (
    <div className="grid items-start gap-x-12 gap-y-10 lg:grid-cols-2">
      {biggestDonations.length > 0 ? (
        <Podium.Root title={tRoot("biggest_donations.single_donations_title")}>
          {biggestDonations.slice(0, podiumSize).map((donation, idx) => {
            const party = getParty(donation[DonationField.Receiver]);
            const donorName = getDonationDonorName(donation, tCommon);
            const rawDonorName = donation[DonationField.DonorName] || donorName;
            const year = donationYear(donation);

            return (
              <Podium.Entry
                key={donation[DonationField.Id]}
                rank={idx + 1}
                accent={
                  <Podium.PartySharesBar shares={[{ ...party, value: 1 }]} />
                }
                amount={
                  <FormattedCompactCountryCurrency
                    value={donation[DonationField.Amount]}
                  />
                }
                donor={
                  <Podium.DonorLink
                    name={donorName}
                    href={donorPath(
                      locale,
                      countryConfig.id,
                      donorIdFor(countryConfig, rawDonorName),
                    )}
                  />
                }
                action={
                  <DonationPageLink
                    id={donationIdFor(countryConfig, donation)}
                  />
                }
                meta={
                  <>
                    <Podium.PartyLink
                      href={party.href}
                      color={party.color}
                      name={party.short}
                    />
                    <span className="text-muted-foreground tabular-nums">
                      {year}
                    </span>
                  </>
                }
                rowMeta={
                  <>
                    <Podium.PartyLink
                      href={party.href}
                      color={party.color}
                      name={party.short}
                      nameClassName="sr-only sm:not-sr-only sm:max-w-24 sm:truncate"
                    />
                    <span className="text-muted-foreground hidden tabular-nums sm:inline">
                      {year}
                    </span>
                  </>
                }
              />
            );
          })}
        </Podium.Root>
      ) : null}

      {biggestDonors.length > 0 ? (
        <Podium.Root title={tRoot("biggest_donations.top_donors_title")}>
          {biggestDonors.slice(0, podiumSize).map((item, idx) => {
            const { count, partySums } = getDonorPartyTotals(item);
            const shares = partySums.map(([partyId, sum]) => ({
              ...getParty(partyId),
              value: sum,
            }));
            const topParty = shares[0];
            const countLabel = (
              <span className="text-muted-foreground tabular-nums">
                <Translation
                  t={tCompareParties}
                  translationId="n_donations"
                  variables={{
                    count,
                    formattedCount: <FormattedNumber value={count} />,
                  }}
                />
              </span>
            );

            return (
              <Podium.Entry
                key={item.id}
                rank={idx + 1}
                accent={<Podium.PartySharesBar shares={shares} />}
                amount={<FormattedCompactCountryCurrency value={item.sum} />}
                donor={
                  <Podium.DonorLink
                    name={item.name}
                    href={donorPath(locale, countryConfig.id, item.id)}
                  />
                }
                meta={
                  <>
                    {topParty ? (
                      <Podium.PartyLink
                        href={topParty.href}
                        color={topParty.color}
                        name={topParty.short}
                      />
                    ) : null}
                    {countLabel}
                  </>
                }
                rowMeta={<span className="hidden sm:inline">{countLabel}</span>}
              />
            );
          })}
        </Podium.Root>
      ) : null}
    </div>
  );
};
