import type {
  Currency,
  TrackedCountry,
} from "@donationwatch/core/types/country";
import type { Metadata } from "next";

import { PartyStatField } from "@donationwatch/core/types/party-stats";
import {
  BRAND_COLOR,
  GITHUB_URL,
  THUMBNAIL_PREFIX,
} from "@donationwatch/core/utils/config";
import { COUNTRIES } from "@donationwatch/core/utils/countries";
import { COUNTRY_CONFIG } from "@donationwatch/core/utils/country-config";
import { LOCALES } from "@donationwatch/core/utils/locales";
import { isValidLocale } from "@donationwatch/core/utils/validate";
import { getPartiesSync } from "@donationwatch/data/config/parties";
import {
  getGlobalBiggestDonations,
  getGlobalBiggestDonors,
} from "@donationwatch/data/loader/global-biggest-donations";
import { getPartyYearStatsByYear } from "@donationwatch/data/loader/party-year-stats";
import { getCountryConfig } from "@donationwatch/data/queries/get-country-config";
import { Button } from "@donationwatch/ui/components/button";
import { Server } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import { AbsoluteMultipleColorsGradient } from "@/components/absolute-multiple-colors-gradient";
import { AppLink } from "@/components/app-link";
import {
  FormattedCompactCurrency,
  FormattedNumber,
} from "@/components/browser-based-formatter";
import { GlobalBiggestDonations } from "@/components/donations/global-biggest-donations";
import { FlagBackdrop } from "@/components/flag-backdrop";
import {
  ArticleSection,
  ArticleSectionSplitHeader,
  ArticleSectionTitle,
  ArticleSectionWrapper,
} from "@/components/layout/article";
import {
  COUNTRY_REGION_LABEL_KEY,
  COUNTRY_REGION_ORDER,
  type CountryRegion,
  getSortedCountries,
} from "@/components/layout/country-regions";
import { DetectedCountry } from "@/components/layout/detected-country";
import { SiteShell } from "@/components/layout/site-shell";
import { ExternalTextLink } from "@/components/text-link";
import { Translation } from "@/components/translation";
import { countryFlags } from "@/utils/country-flags";
import { baseOpenGraph, baseTwitter, generateAlternates } from "@/utils/meta";
import { notFoundMetadata } from "@/utils/not-found-metadata";

export const dynamicParams = false;
export const dynamic = "error";

const HAIRLINE = "border-zinc-200 dark:border-zinc-800";
const TILE_RING = "ring-1 ring-inset ring-zinc-950/8 dark:ring-white/10";

interface HomeCountry {
  id: TrackedCountry;
  name: string;
  currency: Currency;
  sum: number;
  flag: string;
  href: string;
}

interface HomeRegion {
  region: CountryRegion;
  label: string;
  countries: HomeCountry[];
}

const CountryTile = ({ country }: { country: HomeCountry }) => (
  <li>
    <AppLink
      href={country.href}
      className="group focus-visible:ring-ring flex items-center gap-2.5 rounded-sm focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none md:block"
    >
      <div className="relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-sm bg-zinc-100 md:aspect-[3/2] md:size-auto dark:bg-zinc-800">
        <FlagBackdrop
          src={country.flag}
          className="opacity-70 blur-md transition-transform duration-300 group-hover:scale-[2.6] motion-reduce:transition-none motion-reduce:group-hover:scale-[2.2] md:blur-2xl"
        />
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 rounded-sm ${TILE_RING}`}
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          aria-hidden="true"
          alt=""
          src={country.flag}
          className="relative h-4 rounded-xs shadow-lg ring-1 ring-black/10 md:h-10 dark:ring-white/15"
        />
      </div>
      <div className="min-w-0">
        <div className="group-hover:text-primary-700 dark:group-hover:text-primary-400 truncate text-sm font-medium md:mt-2">
          {country.name}
        </div>
        <div className="text-xs tabular-nums">
          <FormattedCompactCurrency
            value={country.sum}
            currency={country.currency}
          />
        </div>
      </div>
    </AppLink>
  </li>
);

const RegionBlock = ({
  region,
  gridClassName,
}: {
  region: HomeRegion;
  gridClassName: string;
}) => (
  <div className={`space-y-3 border-t py-4 md:space-y-4 md:py-6 ${HAIRLINE}`}>
    <h3 id={`region-${region.region}`} className="text-base font-semibold">
      {region.label}
    </h3>
    <ul
      className={`grid list-none gap-x-3 gap-y-3 p-0 md:gap-y-5 ${gridClassName}`}
    >
      {region.countries.map((country) => (
        <CountryTile key={country.id} country={country} />
      ))}
    </ul>
  </div>
);

export async function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata(
  props: PageProps<"/[locale]">,
): Promise<Metadata> {
  const { locale } = await props.params;

  if (!isValidLocale(locale)) return notFoundMetadata;
  setRequestLocale(locale);

  const [t, tRoot] = await Promise.all([
    getTranslations({ locale }),
    getTranslations({ locale, namespace: "root" }),
  ]);
  const imageUrl = `${THUMBNAIL_PREFIX}/${locale}/cover.png`;

  return {
    title: `DonationWatch – ${tRoot("title")}`,
    description: t("description"),
    alternates: generateAlternates(""),
    openGraph: baseOpenGraph({
      locale,
      title: `DonationWatch – ${tRoot("title")}`,
      images: [{ url: imageUrl, width: 800, height: 418 }],
    }),
    twitter: baseTwitter({
      card: "summary_large_image",
      images: [imageUrl],
    }),
  };
}

export default async function RootPage(props: PageProps<"/[locale]">) {
  const params = await props.params;

  if (!isValidLocale(params.locale)) return notFound();
  setRequestLocale(params.locale);

  const { locale } = params;
  const [t, tCountries, tRoot, tSidebar] = await Promise.all([
    getTranslations({ locale }),
    getTranslations({ locale, namespace: "countries" }),
    getTranslations({ locale, namespace: "root" }),
    getTranslations({ locale, namespace: "sidebar" }),
  ]);
  const countriesArray = [...COUNTRIES];

  const [globalBiggestDonations, globalBiggestDonors, countryDatas] =
    await Promise.all([
      getGlobalBiggestDonations(),
      getGlobalBiggestDonors(),
      Promise.all(
        countriesArray.map((country) =>
          Promise.all([
            country,
            getCountryConfig(country),
            getPartyYearStatsByYear(country),
          ]),
        ),
      ),
    ]);

  const sumPerCountry: Partial<Record<TrackedCountry, number>> = {};
  const currencyTotals: Partial<Record<Currency, number>> = {};
  const trackedCountries = countryDatas.length;
  let trackedParties = 0;
  let trackedDonations = 0;

  countryDatas.forEach(([, config, partyYearsSums]) => {
    trackedParties += getPartiesSync(config.id).length;
    currencyTotals[config.currency] ??= 0;
    sumPerCountry[config.id] ??= 0;

    Object.entries(partyYearsSums).forEach(([, partyStats]) => {
      Object.values(partyStats).forEach((stats) => {
        trackedDonations += stats[PartyStatField.Count];
        currencyTotals[config.currency]! += stats[PartyStatField.Sum];
        sumPerCountry[config.id]! += stats[PartyStatField.Sum];
      });
    });
  });

  const statItems = [
    [tRoot("stats.countries"), trackedCountries],
    [tRoot("stats.parties"), trackedParties],
    [tRoot("stats.donations"), trackedDonations],
    [tRoot("stats.currencies"), Object.keys(currencyTotals).length],
  ] as const;

  const sortedCountries = getSortedCountries(locale, tCountries).map(
    ({ id, name, region }) => ({
      id,
      name,
      region,
      currency: COUNTRY_CONFIG[id].currency,
      sum: sumPerCountry[id] ?? 0,
      flag: countryFlags[id],
      href: `/${locale}/${id}`,
    }),
  );

  const regions: HomeRegion[] = COUNTRY_REGION_ORDER.map((region) => ({
    region,
    label: tSidebar(COUNTRY_REGION_LABEL_KEY[region]),
    countries: sortedCountries.filter((c) => c.region === region),
  })).filter((r) => r.countries.length > 0);

  const largeRegions = regions.filter((r) => r.countries.length > 4);
  const smallRegions = regions.filter((r) => r.countries.length <= 4);

  return (
    <SiteShell locale={locale}>
      <AbsoluteMultipleColorsGradient
        colors={[{ color: BRAND_COLOR, width: 100 }]}
      />

      <article className="relative z-1 container mx-auto mb-16 space-y-8 p-4">
        <header
          aria-labelledby="hero-title"
          className="@container mb-6 pt-14 lg:pt-20 2xl:mb-10 2xl:pb-2"
        >
          <div className="grid items-end gap-6 @5xl:grid-cols-[1fr_24rem] @5xl:gap-16">
            <div>
              <div className="font-semibold">DonationWatch</div>
              <h1
                id="hero-title"
                className="mt-3 max-w-2xl text-3xl font-semibold text-balance sm:text-4xl"
              >
                {tRoot("title")}
              </h1>
              <p className="mt-5 max-w-xl text-lg">{tRoot("subtitle")}</p>
              <DetectedCountry />
            </div>

            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 @xl:grid-cols-4 @5xl:grid-cols-2">
              {statItems.map(([label, value]) => (
                <div key={label} className="flex flex-col-reverse gap-1">
                  <dt className="text-muted-foreground text-sm">{label}</dt>
                  <dd className="text-2xl font-medium tabular-nums sm:text-3xl">
                    <FormattedNumber value={value} />
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </header>

        <ArticleSectionWrapper
          id="countries"
          className="@container space-y-4 lg:mt-0"
        >
          <ArticleSectionSplitHeader>
            <ArticleSectionTitle
              id="countries"
              title={tRoot("countries.title")}
              className="mb-0 pt-0"
            />
            <p className="text-muted-foreground text-sm">
              {tRoot("countries.subtitle")}
            </p>
          </ArticleSectionSplitHeader>

          <nav aria-label={t("header.country_selection")}>
            {largeRegions.map((region) => (
              <RegionBlock
                key={region.region}
                region={region}
                gridClassName="grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6"
              />
            ))}
            {smallRegions.length > 0 ? (
              <div className="grid lg:grid-cols-2 lg:gap-x-10">
                {smallRegions.map((region) => (
                  <RegionBlock
                    key={region.region}
                    region={region}
                    gridClassName="grid-cols-2 sm:grid-cols-3"
                  />
                ))}
              </div>
            ) : null}
          </nav>
        </ArticleSectionWrapper>

        <div className="max-w-[54rem]">
          <ArticleSection title={tRoot("why.title")} id="why-transparency">
            <p>{tRoot("why.p0")}</p>
          </ArticleSection>
        </div>

        <GlobalBiggestDonations
          donations={globalBiggestDonations}
          donors={globalBiggestDonors}
          locale={locale}
        />

        <div
          className={`mt-4 grid gap-8 border-t pt-2 lg:grid-cols-2 xl:gap-12 ${HAIRLINE}`}
        >
          <ArticleSection
            title={tRoot("enterprise.title")}
            id="enterprise-api-beta"
          >
            <p>{tRoot("enterprise.p0")}</p>
            <div>
              <Button
                variant="outline"
                nativeButton={false}
                render={
                  <AppLink href={`/${locale}/enterprise`}>
                    <Server aria-hidden="true" />
                    {tRoot("enterprise.cta")}
                  </AppLink>
                }
              />
            </div>
          </ArticleSection>
          <ArticleSection title={tRoot("open_source.title")} id="open-source">
            <p>
              <Translation
                t={tRoot}
                translationId={"open_source.p0"}
                variables={{
                  github: (
                    <ExternalTextLink href={GITHUB_URL}>
                      GitHub
                    </ExternalTextLink>
                  ),
                }}
              />
            </p>
          </ArticleSection>
        </div>
      </article>
    </SiteShell>
  );
}
