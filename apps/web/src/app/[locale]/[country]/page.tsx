import type { Metadata } from "next";
import type { PropsWithChildren, ReactNode } from "react";

import { PartyStatField } from "@donationwatch/core/types/party-stats";
import { BRAND_COLOR } from "@donationwatch/core/utils/config";
import {
  COUNTRIES,
  getCountryName,
  getReferencingCountryName,
} from "@donationwatch/core/utils/countries";
import { Features, hasFeature } from "@donationwatch/core/utils/features";
import { LOCALES } from "@donationwatch/core/utils/locales";
import { sumBy } from "@donationwatch/core/utils/math";
import {
  isValidCountry,
  isValidLocale,
} from "@donationwatch/core/utils/validate";
import { getPartiesSync } from "@donationwatch/data/config/parties";
import { getBiggestDonors } from "@donationwatch/data/loader/biggest-donors";
import { loadCountryData } from "@donationwatch/data/loader/country-data-loaders";
import { getParties } from "@donationwatch/data/loader/parties";
import { getPartyYearStatsByYear } from "@donationwatch/data/loader/party-year-stats";
import { getCountryConfig } from "@donationwatch/data/queries/get-country-config";
import { getCountryDonationTotals } from "@donationwatch/data/queries/get-country-donation-totals";
import { Card, cardVariants } from "@donationwatch/ui/components/card";
import { cn } from "@donationwatch/ui/lib/utils";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import { AbsoluteMultipleColorsGradient } from "@/components/absolute-multiple-colors-gradient";
import { AppLink } from "@/components/app-link";
import {
  FormattedCompactCountryCurrency,
  FormattedCountryCurrency,
  FormattedNumber,
} from "@/components/browser-based-formatter";
import { DonationStackedYears } from "@/components/charts/donation-stacked-years";
import { DynamicStackedPartyDonations } from "@/components/charts/dynamic-stacked-party-line";
import { DataDate } from "@/components/data-date";
import { BiggestDonationsHero } from "@/components/donations/biggest-donations-hero";
import { ExternalThanks } from "@/components/external-thanks";
import { HistoryComponent } from "@/components/history-component";
import { CountrySpotlightPodiums } from "@/components/home/country-spotlight-podiums";
import { LegislativePeriodsTiles } from "@/components/home/legislative-periods-tiles";
import { StructuredSourceSection } from "@/components/home/structured-source-section";
import { CountryScopedIntl } from "@/components/i18n/scoped-intl";
import {
  ArticleSectionSplitHeader,
  ArticleSectionTitle,
  ArticleSectionWrapper,
} from "@/components/layout/article";
import { DetectedCountry } from "@/components/layout/detected-country";
import { OldDataWarning } from "@/components/old-data-warning";
import { PartiesHero } from "@/components/parties/parties-hero";
import { LastModifiedSchema } from "@/components/schema";
import { Translation } from "@/components/translation";
import { CountryTotalsLead } from "@/components/years/country-totals-lead";
import { YearsCards } from "@/components/years/years-cards";
import { UnfilteredYearsHeader } from "@/components/years/years-header";
import { countryFlags } from "@/utils/country-flags";
import { dataDateFor } from "@/utils/data-date";
import { generateAlternates } from "@/utils/meta";
import { notFoundMetadata } from "@/utils/not-found-metadata";

export const dynamicParams = false;
export const dynamic = "error";

const HAIRLINE = "border-zinc-200 dark:border-zinc-800";

/** A country home section: a hairline on top and a split title + summary. */
const HomeSection = ({
  id,
  title,
  summary,
  className = "space-y-6",
  children,
}: PropsWithChildren<{
  id: string;
  title: string;
  summary: ReactNode;
  className?: string;
}>) => (
  <ArticleSectionWrapper
    id={id}
    className={cn("border-t pt-4 lg:mt-0", HAIRLINE, className)}
  >
    <ArticleSectionSplitHeader>
      <ArticleSectionTitle id={id} title={title} className="mb-0 pt-0" />
      <p>{summary}</p>
    </ArticleSectionSplitHeader>
    {children}
  </ArticleSectionWrapper>
);

export async function generateStaticParams() {
  return [...COUNTRIES].flatMap((country) =>
    LOCALES.map((locale) => ({ locale, country })),
  );
}

export async function generateMetadata(
  props: PageProps<"/[locale]/[country]">,
): Promise<Metadata> {
  const { country, locale } = await props.params;

  if (!isValidLocale(locale)) return notFoundMetadata;
  if (!isValidCountry(country)) return notFoundMetadata;
  setRequestLocale(locale);

  return {
    alternates: generateAlternates(country),
  };
}

export default async function YearsPage(
  props: PageProps<"/[locale]/[country]">,
) {
  const params = await props.params;

  if (!isValidLocale(params.locale)) return notFound();
  if (!isValidCountry(params.country)) return notFound();
  setRequestLocale(params.locale);

  const { locale, country } = params;

  const [
    t,
    tRoot,
    tRefCountries,
    tHome,
    tCountries,
    countryConfig,
    partySums,
    biggestDonors,
    biggestDonations,
    parties,
  ] = await Promise.all([
    getTranslations({ locale }),
    getTranslations({ locale, namespace: "root" }),
    getTranslations({ locale, namespace: "ref_countries" }),
    getTranslations({ locale, namespace: "home" }),
    getTranslations({ locale, namespace: "countries" }),
    getCountryConfig(country),
    getPartyYearStatsByYear(country),
    getBiggestDonors(country),
    loadCountryData(country, "biggestDonations"),
    getParties(country),
  ]);

  const yearsWithDonations = Object.entries(partySums)
    .filter(([, partyStats]) =>
      Object.values(partyStats).some((stat) => stat[PartyStatField.Sum] > 0),
    )
    .toSorted(([a], [b]) => parseInt(b, 10) - parseInt(a, 10))
    .map(([year]) => year);

  const totals = getCountryDonationTotals(partySums);
  const countryName = getCountryName(countryConfig, tCountries);
  const referencingCountryName = getReferencingCountryName(
    countryConfig,
    tRefCountries,
  );
  const currentYear = yearsWithDonations[0];
  const previousYear = yearsWithDonations[1];
  const trackedPartyCount = getPartiesSync(countryConfig.id).length;
  const hasDonors = hasFeature(countryConfig, Features.Donors);
  const hasDate = hasFeature(countryConfig, Features.Date);

  const yearTotal = (year: string | undefined) =>
    year && partySums[year]
      ? sumBy(
          Object.values(partySums[year]),
          (stats) => stats[PartyStatField.Sum],
        )
      : 0;

  const peakYear = yearsWithDonations.reduce<{ year: string; sum: number }>(
    (best, year) => {
      const sum = yearTotal(year);
      return sum > best.sum ? { year, sum } : best;
    },
    { year: yearsWithDonations[0] ?? "", sum: 0 },
  );

  const statItems = [
    [
      t("sum"),
      <FormattedCompactCountryCurrency key="sum" value={totals.sum} />,
    ],
    ...(hasDonors
      ? [
          [
            t("donation_count"),
            <FormattedNumber key="count" value={totals.count} />,
          ] as const,
        ]
      : []),
    [
      tRoot("stats.parties"),
      <FormattedNumber key="parties" value={trackedPartyCount} />,
    ],
    [
      tHome("stats.years"),
      <FormattedNumber key="years" value={yearsWithDonations.length} />,
    ],
  ] as const;

  const thresholdNode = countryConfig.knownPartyRequirements ? (
    <Translation
      t={tHome}
      translationId="what.threshold"
      variables={{
        type:
          countryConfig.knownPartyRequirements.count === -1
            ? "sum"
            : countryConfig.knownPartyRequirements.sum === -1
              ? "count"
              : "both",
        count: countryConfig.knownPartyRequirements.count,
        formattedCount: (
          <FormattedNumber value={countryConfig.knownPartyRequirements.count} />
        ),
        sum: (
          <FormattedCompactCountryCurrency
            value={Math.max(0, countryConfig.knownPartyRequirements.sum)}
          />
        ),
      }}
    />
  ) : null;

  const noDonorsText = !hasDonors
    ? tHome("what.no_donors", { country: countryName })
    : undefined;

  return (
    <CountryScopedIntl
      locale={locale}
      namespaces={["home", "biggest_donations", "stacked_years", "chart"]}
    >
      <LastModifiedSchema dateModified={dataDateFor(country)} />
      <AbsoluteMultipleColorsGradient
        colors={[{ color: BRAND_COLOR, width: 100 }]}
      />

      <article className="relative z-1 container mx-auto mb-16 space-y-10 p-4">
        <header
          aria-labelledby="hero-label"
          className="@container mb-6 pt-14 lg:pt-20 2xl:mb-10 2xl:pb-2"
        >
          <div className="grid items-center gap-6 @5xl:grid-cols-[1fr_24rem] @5xl:gap-16">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  aria-hidden="true"
                  alt=""
                  src={countryFlags[country]}
                  className="h-4 w-5.5 rounded-xs object-cover ring-1 ring-black/10 dark:ring-white/15"
                />
                <span>DonationWatch · {countryName}</span>
                <span
                  aria-hidden="true"
                  className="text-muted-foreground font-normal"
                >
                  ·
                </span>
                <DataDate
                  locale={locale}
                  country={country}
                  className="text-muted-foreground text-sm font-normal"
                />
              </div>
              <h1
                id="hero-label"
                className="max-w-2xl text-3xl font-semibold text-balance sm:text-4xl"
              >
                {tHome("hero.subtitle", { country: referencingCountryName })}
              </h1>
              <CountryTotalsLead
                referencingCountryName={referencingCountryName}
                totals={totals}
              />
              <OldDataWarning />
              <DetectedCountry countryCode={countryConfig.code} />
            </div>

            <dl
              className={`grid grid-cols-2 gap-x-6 gap-y-4 @5xl:grid-cols-2 ${statItems.length === 3 ? "@xl:grid-cols-3" : "@xl:grid-cols-4"}`}
            >
              {statItems.map(([label, value]) => (
                <div
                  key={label}
                  // with 3 stats, the last one fills the empty cell of the 2-column grids
                  className="flex flex-col-reverse gap-1 odd:last:col-span-2 @xl:odd:last:col-span-1 @5xl:odd:last:col-span-2"
                >
                  <dt className="text-muted-foreground text-sm">{label}</dt>
                  <dd className="text-2xl font-medium tabular-nums sm:text-3xl">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </header>

        {currentYear || hasDate ? (
          <div
            className={`grid items-center gap-8 xl:gap-12 2xl:border-t 2xl:pt-6 ${currentYear && hasDate ? "lg:grid-cols-2" : "max-w-2xl"} ${HAIRLINE}`}
          >
            {currentYear ? (
              <div className="min-w-0 space-y-2">
                <section aria-labelledby="last-period-title">
                  <UnfilteredYearsHeader
                    className={cardVariants({ variant: "action" })}
                    title={tHome("last_period")}
                    idPrefix="last-period-"
                    locale={locale}
                    years={[`${currentYear}`]}
                    country={countryConfig}
                    partySums={partySums}
                    parties={parties}
                  >
                    <div className="h-2.5">
                      <DynamicStackedPartyDonations
                        years={[`${currentYear}`]}
                        partyYearsSums={partySums}
                      />
                    </div>
                  </UnfilteredYearsHeader>
                </section>
                {currentYear !== previousYear && previousYear ? (
                  <Card
                    variant="action"
                    render={
                      <AppLink
                        title={tHome("previous_period")}
                        scroll={true}
                        href={`/${locale}/${countryConfig.id}/${previousYear}/overview`}
                      />
                    }
                  >
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-semibold">{previousYear}</span>
                      <span className="tabular-nums">
                        <FormattedCountryCurrency
                          value={yearTotal(previousYear)}
                        />
                      </span>
                    </div>
                  </Card>
                ) : null}
              </div>
            ) : null}

            {hasDate ? (
              <section
                aria-labelledby="home-most-recent-donations"
                className="min-w-0"
              >
                <h2
                  id="home-most-recent-donations"
                  className="mb-3 text-base font-semibold"
                >
                  {tHome("most_recent")}
                </h2>
                <HistoryComponent country={countryConfig} />
              </section>
            ) : null}
          </div>
        ) : null}

        <StructuredSourceSection
          id="home-what-title"
          title={tHome("what.title")}
          locale={locale}
          countryConfig={countryConfig}
          sourceText={tHome(`what.source.${country}`)}
        >
          {thresholdNode ? <p>{thresholdNode}</p> : null}
          {noDonorsText ? <p>{noDonorsText}</p> : null}
        </StructuredSourceSection>

        <HomeSection
          id="home-parties-list"
          title={tHome("parties.title")}
          summary={tHome("parties.summary")}
          className="space-y-4"
        >
          <p className="max-w-[54rem]">
            <Translation
              t={tHome}
              translationId="parties.context"
              variables={{
                count: trackedPartyCount,
                formattedCount: <FormattedNumber value={trackedPartyCount} />,
                country: referencingCountryName,
              }}
            />
          </p>
          <PartiesHero country={countryConfig} locale={locale} />
        </HomeSection>

        <HomeSection
          id="year-donations-list"
          title={tHome("years.title")}
          summary={tHome("years.summary")}
        >
          <div className="@container">
            <div className="grid items-start gap-8 @4xl:grid-cols-2">
              <DonationStackedYears partyYearsSums={partySums} />
              <div className="min-w-0 space-y-4">
                {peakYear.year ? (
                  <p>
                    <Translation
                      t={tHome}
                      translationId={
                        hasDonors ? "years.peak_note" : "years.peak_note_total"
                      }
                      variables={{
                        count: yearsWithDonations.length,
                        formattedCount: (
                          <FormattedNumber value={yearsWithDonations.length} />
                        ),
                        country: referencingCountryName,
                        year: peakYear.year,
                        sum: <FormattedCountryCurrency value={peakYear.sum} />,
                        minimumAmount: (
                          <FormattedCompactCountryCurrency
                            value={countryConfig.minPublicDonationAmount}
                          />
                        ),
                      }}
                    />
                  </p>
                ) : null}
                <YearsCards
                  country={countryConfig}
                  locale={locale}
                  partyYearsSums={partySums}
                />
              </div>
            </div>
          </div>
        </HomeSection>

        {hasDonors &&
        (biggestDonations.length > 0 || biggestDonors.length > 0) ? (
          <HomeSection
            id="home-donor-list"
            title={tHome("donors.title")}
            summary={tHome("donors.summary", {
              minYear: countryConfig.minYear,
            })}
          >
            <CountrySpotlightPodiums
              locale={locale}
              countryConfig={countryConfig}
              biggestDonations={biggestDonations}
              biggestDonors={biggestDonors}
              parties={parties}
            />
            <BiggestDonationsHero biggestDonations={biggestDonations} />
          </HomeSection>
        ) : null}

        {countryConfig.legislativeYears?.length ? (
          <HomeSection
            id="home-history-list"
            title={tHome("list.title")}
            summary={tHome("list.summary")}
          >
            <p className="max-w-[54rem]">
              {tHome("list.context", { country: referencingCountryName })}
            </p>
            <LegislativePeriodsTiles
              countryConfig={countryConfig}
              locale={locale}
              partySums={partySums}
              parties={parties}
            />
          </HomeSection>
        ) : null}
      </article>

      <ExternalThanks country={countryConfig} locale={locale} />
    </CountryScopedIntl>
  );
}
