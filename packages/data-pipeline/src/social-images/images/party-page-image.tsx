/* eslint-disable react/no-unknown-property */

import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { Donation, ReceiverId } from "@donationwatch/core/types/donation";
import type { ImageLocale } from "@donationwatch/core/utils/locales";

import { PartyField } from "@donationwatch/core/types/party";
import { getCountryName } from "@donationwatch/core/utils/countries";
import { getDonorName } from "@donationwatch/core/utils/donor";
import {
  formatCompactCountryCurrency,
  formatYearsRange,
} from "@donationwatch/core/utils/formatter";
import { getLongName } from "@donationwatch/core/utils/party";
import { truncate } from "@donationwatch/core/utils/string";
import { getParty } from "@donationwatch/data/config/parties";

import type { PrecomputedPartyData } from "../donation-index";
import type { CreateTranslator } from "../utils";

import { resolvePartyColor } from "../chart-helpers";
import { OgFrame, OgRankingList, OgRankingRow } from "../components/og-frame";
import {
  buildCountryHeaderStats,
  buildLocalizedCountryFooter,
  formatSharePct,
} from "../components/og-helpers";
import { computePartyData } from "../donation-index";

export const PartyPageImage = async (
  locale: ImageLocale,
  getTranslations: CreateTranslator,
  countryConfig: CountryConfig,
  partyId: ReceiverId,
  donationsOrData: Donation[] | PrecomputedPartyData,
) => {
  const t = getTranslations();
  const tCommon = getTranslations("common");
  const tCountries = getTranslations("countries");
  const countryName = getCountryName(countryConfig, tCountries);
  const party = getParty(countryConfig.id, partyId)!;
  const partyColor = resolvePartyColor(party[PartyField.Color]);

  const data = Array.isArray(donationsOrData)
    ? computePartyData(donationsOrData, party[PartyField.Id])
    : donationsOrData;

  const top5 = data.top5Donors;
  const totalPartySum =
    party[PartyField.Sum] > 0 ? party[PartyField.Sum] : data.partyDonationsSum;

  const { footerPrimary, footerSecondary } = buildLocalizedCountryFooter(
    locale,
    getTranslations,
    countryConfig,
  );

  const longName = getLongName(party);
  const subtitle =
    longName !== party[PartyField.Short] ? truncate(longName, 48) : countryName;

  return (
    <OgFrame
      contextTitle={countryName}
      kicker={formatYearsRange(party[PartyField.Years])}
      headlineDotColor={partyColor}
      headline={truncate(party[PartyField.Short], 26)}
      subtitle={subtitle}
      gradientColors={[{ color: partyColor, width: 100 }]}
      stats={buildCountryHeaderStats(
        locale,
        t,
        countryConfig,
        totalPartySum,
        data.donationCount,
      )}
      footerPrimary={footerPrimary}
      footerSecondary={footerSecondary}
    >
      {top5.length > 0 ? (
        <OgRankingList>
          {top5.map((entry, idx) => (
            <OgRankingRow
              key={entry.name}
              rank={idx + 1}
              label={truncate(getDonorName(entry.name, tCommon), 34)}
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
        </OgRankingList>
      ) : null}
    </OgFrame>
  );
};
