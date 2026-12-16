import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { Party } from "@donationwatch/core/types/party";
import type { ConstLocale } from "@donationwatch/core/utils/locales";
import type { PartyYearStatsByYear } from "@donationwatch/data/loader/party-year-stats";

import { PartyField } from "@donationwatch/core/types/party";
import { Features, hasFeature } from "@donationwatch/core/utils/features";
import { formatYearsRange } from "@donationwatch/core/utils/formatter";
import { serializeYears } from "@donationwatch/core/utils/serializers";
import { getPartiesByYears } from "@donationwatch/data/queries/get-parties-by-years";
import { getPartiesSum } from "@donationwatch/data/queries/years-overview-stats";
import { Card } from "@donationwatch/ui/components/card";
import { getTranslations } from "next-intl/server";

import { AppLink } from "@/components/app-link";
import {
  FormattedCompactCountryCurrency,
  FormattedNumber,
} from "@/components/browser-based-formatter";
import { DynamicStackedPartyDonations } from "@/components/charts/dynamic-stacked-party-line";
import { PartyColorDot } from "@/components/parties/party-color-dot";
import { Translation } from "@/components/translation";

export const LegislativePeriodsTiles = async ({
  countryConfig,
  locale,
  partySums,
  parties,
}: {
  countryConfig: CountryConfig;
  locale: ConstLocale;
  partySums: PartyYearStatsByYear;
  parties: Party[];
}) => {
  const legislativeYears = countryConfig.legislativeYears;
  if (!legislativeYears?.length) return null;

  const tCompareParties = await getTranslations({
    locale,
    namespace: "compare_parties",
  });
  const showCount = hasFeature(countryConfig, Features.Donors);
  const partiesById = new Map(parties.map((p) => [p[PartyField.Id], p]));

  const terms = legislativeYears.map((years) => {
    const yearParties = getPartiesByYears(years, parties);
    const { count, sum, sums } = getPartiesSum(
      countryConfig,
      partySums,
      yearParties,
      years,
    );
    return {
      years,
      label: formatYearsRange(years),
      href: `/${locale}/${countryConfig.id}/${serializeYears(years)}/overview`,
      sum,
      count,
      countLabel: (
        <Translation
          t={tCompareParties}
          translationId="n_donations"
          variables={{
            count,
            formattedCount: <FormattedNumber value={count} />,
          }}
        />
      ),
      topParties: sums.slice(0, 2).map(([partyId]) => {
        const party = partiesById.get(partyId);
        return {
          id: partyId,
          short: party?.[PartyField.Short] ?? partyId,
          color: party?.[PartyField.Color] ?? "#71717a",
        };
      }),
    };
  });

  return (
    <ul className="grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
      {terms.map((term) => (
        <li key={term.label}>
          <Card
            variant="action"
            render={<AppLink href={term.href} />}
            className="group focus-visible:ring-ring flex h-full flex-col justify-between gap-3 rounded-md focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="group-hover:text-primary-700 dark:group-hover:text-primary-400 text-base font-semibold tabular-nums">
                {term.label}
              </span>
              <span className="text-base font-medium tabular-nums">
                <FormattedCompactCountryCurrency value={term.sum} />
              </span>
            </div>

            <div className="h-2 overflow-hidden rounded-full">
              <DynamicStackedPartyDonations
                years={term.years}
                partyYearsSums={partySums}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                {term.topParties.map((p) => (
                  <span key={p.id} className="inline-flex items-center gap-1">
                    <PartyColorDot color={p.color} />
                    <span>{p.short}</span>
                  </span>
                ))}
              </div>
              {showCount && term.count > 0 ? (
                <span className="text-muted-foreground tabular-nums">
                  {term.countLabel}
                </span>
              ) : null}
            </div>
          </Card>
        </li>
      ))}
    </ul>
  );
};
