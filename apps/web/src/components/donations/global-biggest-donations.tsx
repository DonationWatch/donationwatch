import type { TrackedCountry } from "@donationwatch/core/types/country";
import type { ReceiverId } from "@donationwatch/core/types/donation";
import type { ConstLocale } from "@donationwatch/core/utils/locales";
import type {
  GlobalBiggestDonation,
  GlobalBiggestDonor,
} from "@donationwatch/data/loader/global-biggest-donations";

import { DonationField } from "@donationwatch/core/types/donation";
import { PartyField } from "@donationwatch/core/types/party";
import { getCountryName } from "@donationwatch/core/utils/countries";
import { COUNTRY_CONFIG } from "@donationwatch/core/utils/country-config";
import {
  CURRENCY_RATES_DATE,
  getCurrencyRatesSummary,
} from "@donationwatch/core/utils/currency";
import { donationIdFor } from "@donationwatch/core/utils/entity-id";
import { getPartySync } from "@donationwatch/data/config/parties";
import { getTranslations } from "next-intl/server";

import { AppLink } from "@/components/app-link";
import { FormattedNumber } from "@/components/browser-based-formatter";
import { CompactConvertedCurrency } from "@/components/donations/converted-currency";
import { DonationPageLink } from "@/components/donations/donation-id";
import { ArticleSectionTitle } from "@/components/layout/article";
import { Podium } from "@/components/podium";
import { Translation } from "@/components/translation";
import { countryFlags } from "@/utils/country-flags";
import { donorPath, partyPath } from "@/utils/entity-routes";

const LINK_HOVER = "hover:text-primary-700 dark:hover:text-primary-400";
const SECTION_ID = "sec-global-biggest-donations";
const UNKNOWN_PARTY_COLOR = "#71717a";

const Flag = ({ src }: { src: string }) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img
    aria-hidden="true"
    alt=""
    src={src}
    className="h-3 w-4 shrink-0 rounded-xs object-cover ring-1 ring-black/10 dark:ring-white/15"
  />
);

interface CountryTarget {
  name: string;
  flag: string;
  href: string;
}

const CountryLink = ({ country }: { country: CountryTarget }) => (
  <AppLink
    href={country.href}
    className={`inline-flex min-w-0 items-center gap-1.5 ${LINK_HOVER}`}
  >
    <Flag src={country.flag} />
    <span className="truncate">{country.name}</span>
  </AppLink>
);

const CountryFlagLink = ({ country }: { country: CountryTarget }) => (
  <AppLink
    href={country.href}
    title={country.name}
    className="inline-flex items-center"
  >
    <Flag src={country.flag} />
    <span className="sr-only">{country.name}</span>
  </AppLink>
);

export const GlobalBiggestDonations = async ({
  donations,
  donors,
  locale,
}: {
  donations: GlobalBiggestDonation[];
  donors: GlobalBiggestDonor[];
  locale: ConstLocale;
}) => {
  const [tRoot, tCountries, tCompareParties] = await Promise.all([
    getTranslations({ locale, namespace: "root" }),
    getTranslations({ locale, namespace: "countries" }),
    getTranslations({ locale, namespace: "compare_parties" }),
  ]);

  if (!donations.length && !donors.length) return null;

  const getParty = (country: TrackedCountry, partyId: ReceiverId) => {
    const party = getPartySync(country, partyId);
    return {
      id: partyId,
      short: party?.[PartyField.Short] ?? partyId,
      color: party?.[PartyField.Color] ?? UNKNOWN_PARTY_COLOR,
      href: partyPath(locale, country, partyId, "donors"),
    };
  };

  const getCountry = (id: GlobalBiggestDonor["country"]): CountryTarget => ({
    name: getCountryName(COUNTRY_CONFIG[id], tCountries),
    flag: countryFlags[id],
    href: `/${locale}/${id}`,
  });

  const ratesSummary = getCurrencyRatesSummary(
    tRoot("biggest_donations.rates_as_of", { date: CURRENCY_RATES_DATE }),
  );

  return (
    <section aria-labelledby={SECTION_ID} className="space-y-6">
      <div className="max-w-[54rem]">
        <ArticleSectionTitle
          title={tRoot("biggest_donations.title")}
          id={SECTION_ID}
        />
        <p>{tRoot("biggest_donations.text")}</p>
      </div>
      <div className="min-w-0">
        <div className="grid gap-x-12 gap-y-10 lg:grid-cols-2">
          {donations.length > 0 ? (
            <Podium.Root
              id="sec-global-single-donations"
              title={tRoot("biggest_donations.single_donations_title")}
            >
              {donations.map((item, idx) => {
                const party = getParty(item.country, item.party);
                const country = getCountry(item.country);
                const year = item.date.slice(0, 4);

                return (
                  <Podium.Entry
                    key={`${item.country}-${item.id}`}
                    rank={idx + 1}
                    accent={
                      <Podium.PartySharesBar
                        shares={[{ ...party, value: 1 }]}
                      />
                    }
                    amount={
                      <CompactConvertedCurrency
                        valueInEur={item.amountInEur}
                        originalValue={item.amount}
                        originalCurrency={item.currency}
                      />
                    }
                    donor={
                      <Podium.DonorLink
                        name={item.donor}
                        href={donorPath(locale, item.country, item.donorId)}
                      />
                    }
                    action={
                      <DonationPageLink
                        id={donationIdFor(COUNTRY_CONFIG[item.country], {
                          [DonationField.DonorName]: item.donor,
                          [DonationField.Receiver]: item.party,
                          [DonationField.Date]: item.date,
                          [DonationField.Amount]: item.amount,
                          [DonationField.DuplicateIndex]: item.duplicateIndex,
                        })}
                      />
                    }
                    meta={
                      <>
                        <Podium.PartyLink
                          href={party.href}
                          color={party.color}
                          name={party.short}
                        />
                        {idx === 0 ? (
                          <CountryLink country={country} />
                        ) : (
                          <CountryFlagLink country={country} />
                        )}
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
                          nameClassName="sr-only sm:not-sr-only sm:max-w-20 sm:truncate"
                        />
                        <CountryFlagLink country={country} />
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

          {donors.length > 0 ? (
            <Podium.Root
              id="sec-global-top-donors"
              title={tRoot("biggest_donations.top_donors_title")}
            >
              {donors.map((item, idx) => {
                const country = getCountry(item.country);
                const shares = item.parties.map(({ party, sum }) => ({
                  ...getParty(item.country, party),
                  value: sum,
                }));
                const topParty = shares[0];
                const countLabel = (
                  <Translation
                    t={tCompareParties}
                    translationId="n_donations"
                    variables={{
                      count: item.donationCount,
                      formattedCount: (
                        <FormattedNumber value={item.donationCount} />
                      ),
                    }}
                  />
                );

                return (
                  <Podium.Entry
                    key={`${item.country}-${item.donorId}`}
                    rank={idx + 1}
                    accent={<Podium.PartySharesBar shares={shares} />}
                    amount={
                      <CompactConvertedCurrency
                        valueInEur={item.sumInEur}
                        originalValue={item.sum}
                        originalCurrency={item.currency}
                      />
                    }
                    donor={
                      <Podium.DonorLink
                        name={item.donor}
                        href={donorPath(locale, item.country, item.donorId)}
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
                        {idx === 0 ? (
                          <CountryLink country={country} />
                        ) : (
                          <CountryFlagLink country={country} />
                        )}
                        {/* runner-up tiles are too narrow for the count */}
                        {idx === 0 ? (
                          <span className="text-muted-foreground tabular-nums">
                            {countLabel}
                          </span>
                        ) : null}
                      </>
                    }
                    rowMeta={
                      <>
                        <span className="text-muted-foreground hidden tabular-nums sm:inline">
                          {countLabel}
                        </span>
                        <CountryFlagLink country={country} />
                      </>
                    }
                  />
                );
              })}
            </Podium.Root>
          ) : null}
        </div>
      </div>
      <p className="text-muted-foreground max-w-[54rem] text-xs">
        {tRoot("biggest_donations.single_donations_footer")} ·{" "}
        {tRoot("biggest_donations.top_donors_footer")} ·{" "}
        <span
          title={ratesSummary}
          className="cursor-help underline decoration-dotted underline-offset-2"
        >
          {tRoot("biggest_donations.converted_to_eur")}
        </span>
      </p>
    </section>
  );
};
