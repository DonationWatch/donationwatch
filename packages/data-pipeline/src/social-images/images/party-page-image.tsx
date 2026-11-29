/* eslint-disable react/no-unknown-property */

import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { ImageLocale } from "@donationwatch/core/utils/locales";
import type { Donation, ReceiverId } from "@donationwatch/core/utils/types";

import { PartyField } from "@donationwatch/core/types/party";
import { getCountryName } from "@donationwatch/core/utils/countries";
import { getDonorName } from "@donationwatch/core/utils/donor";
import {
  formatCompactCountryCurrency,
  formatYearsRange,
} from "@donationwatch/core/utils/formatter";
import { getLongName } from "@donationwatch/core/utils/party";
import { DonationField } from "@donationwatch/core/utils/types";
import { getParty } from "@donationwatch/data/config/parties";

import type { CreateTranslator } from "../utils";

import { OgFrame, OgRankingRow } from "../components/og-frame";
import {
  buildCountryHeaderStats,
  buildLocalizedCountryFooter,
  formatSharePct,
  resolvePartyColor,
  truncateText,
} from "../components/og-helpers";

export const PartyPageImage = async (
  locale: ImageLocale,
  getTranslations: CreateTranslator,
  countryConfig: CountryConfig,
  partyId: ReceiverId,
  donations: Donation[],
) => {
  const t = getTranslations();
  const tCommon = getTranslations("common");
  const tCountries = getTranslations("countries");
  const countryName = getCountryName(countryConfig, tCountries);
  const party = getParty(countryConfig.id, partyId)!;
  const partyColor = resolvePartyColor(party[PartyField.Color]);

  const partyDonations = donations.filter(
    (d) => d[DonationField.Receiver] === party[PartyField.Id],
  );

  const donorAgg = new Map<
    string,
    { name: string; sum: number; count: number }
  >();
  let partyDonationsSum = 0;

  for (const d of partyDonations) {
    const name = d[DonationField.DonorName];
    const amt = d[DonationField.Amount];
    partyDonationsSum += amt;
    const prev = donorAgg.get(name) ?? { name, sum: 0, count: 0 };
    prev.sum += amt;
    prev.count += 1;
    donorAgg.set(name, prev);
  }

  const sortedDonors = Array.from(donorAgg.values()).toSorted(
    (a, b) => b.sum - a.sum,
  );
  const top5 = sortedDonors.slice(0, 5);
  const totalPartySum =
    party[PartyField.Sum] > 0 ? party[PartyField.Sum] : partyDonationsSum;

  const { footerPrimary, footerSecondary } = buildLocalizedCountryFooter(
    locale,
    getTranslations,
    countryConfig,
  );

  const longName = getLongName(party);
  const subtitle =
    longName !== party[PartyField.Short]
      ? truncateText(longName, 48)
      : countryName;

  return (
    <OgFrame
      contextTitle={countryName}
      kicker={formatYearsRange(party[PartyField.Years])}
      headlineDotColor={partyColor}
      headline={truncateText(party[PartyField.Short], 26)}
      subtitle={subtitle}
      gradientColors={[{ color: partyColor, width: 100 }]}
      stats={buildCountryHeaderStats(
        locale,
        t,
        countryConfig,
        totalPartySum,
        partyDonations.length,
      )}
      footerPrimary={footerPrimary}
      footerSecondary={footerSecondary}
    >
      {top5.length > 0 ? (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            flex: 1,
          }}
        >
          {top5.map((entry, idx) => (
            <OgRankingRow
              key={entry.name}
              rank={idx + 1}
              label={truncateText(getDonorName(entry.name, tCommon), 34)}
              amount={formatCompactCountryCurrency(
                locale,
                entry.sum,
                countryConfig,
              )}
              share={formatSharePct(entry.sum, totalPartySum)}
              fontSize={18.5}
              shareFontSize={15}
              showDivider={idx < top5.length - 1}
            />
          ))}
        </div>
      ) : null}
    </OgFrame>
  );
};
