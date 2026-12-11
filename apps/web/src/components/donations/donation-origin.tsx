"use client";
import type { OriginBucket } from "@donationwatch/data/queries/origin-stats";

import { TrackedCountry } from "@donationwatch/core/types/country";
import { getCountryName } from "@donationwatch/core/utils/countries";
import {
  formatCountryCurrency,
  formatNumber,
  formatYearsRange,
} from "@donationwatch/core/utils/formatter";
import { sumOriginBuckets } from "@donationwatch/data/queries/origin-stats";
import { useState } from "react";

import {
  ArticleSectionColumn,
  ArticleSectionOneColumns,
  ArticleSectionTitle,
  ArticleSectionWrapper,
} from "@/components/layout/article";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

import {
  DonationOriginVisual,
  DonationOriginVisualLoading,
} from "./donation-origin-visual";
import { OriginDonationsItem } from "./origin-donations-item";
import { useOriginStats } from "./origin-stats-context";

// The bucket with the most donations; the first one wins a tie
const mostDonationsBucket = (buckets: OriginBucket[]) =>
  buckets.reduce((most, bucket) => (most.count < bucket.count ? bucket : most));

const useExpandedKeys = () => {
  const [expanded, setExpanded] = useState<string[]>([]);
  const toggle = (key: string) => {
    setExpanded((prev) =>
      prev.includes(key) ? prev.filter((id) => id !== key) : [...prev, key],
    );
  };
  return [expanded, toggle] as const;
};

const CurrentCountryPart = ({ subtitle }: { subtitle: string }) => {
  const {
    state: { stats, loadedDonations, donationsByBucket },
    meta: { years, parties },
  } = useOriginStats();
  const buckets = stats?.inCountry ?? [];
  const country = useRequiredCountryConfig();
  const t = useTranslations();
  const tCountries = useTranslations("countries");
  const browserBasedLocale = useBrowserBasedLocale();
  const [expandedKeys, toggleExpanded] = useExpandedKeys();

  if (!stats || buckets.length === 0) return null;

  const largestSum = buckets[0];
  const largestCount = mostDonationsBucket(buckets);
  const isEU = country.id === TrackedCountry.europeanunion;
  const stateName = (bucket: OriginBucket) =>
    isEU
      ? // @ts-expect-error - we know that state is defined because it is used in the bucket
        t(`countries.${bucket.state!}`)
      : // @ts-expect-error - we know that state is defined because it is used in the bucket
        t(`state.${country.id}.${bucket.state!}`);
  const title = t("origin.country.title", {
    country: getCountryName(country, tCountries),
  });

  return (
    <ArticleSectionWrapper id={"sec-current-country"}>
      <ArticleSectionOneColumns>
        <ArticleSectionColumn>
          <ArticleSectionTitle
            as={"h2"}
            id={"sec-current-country"}
            title={title}
          />
          <p className="mb-6">
            {t("origin.country.summary", {
              from: years.at(0)!,
              until: years.at(-1)!,
              stateCount: buckets.length,
              formattedStateCount: formatNumber(
                browserBasedLocale,
                buckets.length,
              ),
              highestState: stateName(largestSum),
              highestSum: formatCountryCurrency(
                browserBasedLocale,
                largestSum.sum,
                country,
              ),
              largesDonationCountNum: largestCount.count,
              largesDonationCountState: stateName(largestCount),
            })}
          </p>

          <div className="mb-6">
            {loadedDonations ? (
              <DonationOriginVisual
                donations={loadedDonations}
                years={years}
                parties={parties}
                title={title}
                subtitle={subtitle}
              />
            ) : (
              <DonationOriginVisualLoading
                title={title}
                subtitle={subtitle}
                years={years}
              />
            )}
          </div>

          <ul className="mb-6 space-y-1">
            {buckets.map((bucket, idx) => (
              <OriginDonationsItem
                rank={idx + 1}
                key={bucket.key}
                bucket={bucket}
                sum={stats.sum}
                donations={donationsByBucket?.get(bucket.key)}
                expanded={expandedKeys.includes(bucket.key)}
                onToggleExpanded={() => toggleExpanded(bucket.key)}
              />
            ))}
          </ul>
        </ArticleSectionColumn>
      </ArticleSectionOneColumns>
    </ArticleSectionWrapper>
  );
};

const OtherCountryPart = () => {
  const {
    state: { stats, donationsByBucket },
    meta: { years },
  } = useOriginStats();
  const buckets = stats?.abroad ?? [];
  const country = useRequiredCountryConfig();
  const t = useTranslations();
  const tCountries = useTranslations("countries");
  const browserBasedLocale = useBrowserBasedLocale();
  const [expandedKeys, toggleExpanded] = useExpandedKeys();

  if (!stats || buckets.length === 0) return null;

  const largestSum = buckets[0];
  const largestCount = mostDonationsBucket(buckets);

  return (
    <ArticleSectionWrapper id={"sec-other-country"}>
      <ArticleSectionOneColumns>
        <ArticleSectionColumn>
          <ArticleSectionTitle
            as={"h2"}
            id={"sec-other-country"}
            title={t("origin.elsewhere.title", {
              country: getCountryName(country, tCountries),
            })}
            tocTitle={t("origin.elsewhere.toc_title", {
              country: getCountryName(country, tCountries),
            })}
          />

          <p className="mb-6">
            {t("origin.elsewhere.summary", {
              from: years.at(0)!,
              until: years.at(-1)!,
              countryCount: buckets.length,
              formattedCountryCount: formatNumber(
                browserBasedLocale,
                buckets.length,
              ),
              highestCountry: t(`countries.${largestSum.country}`),
              highestSum: formatCountryCurrency(
                browserBasedLocale,
                largestSum.sum,
                country,
              ),
              largesDonationCountNum: largestCount.count,
              largesDonationCountState: t(`countries.${largestCount.country}`),
            })}
          </p>

          <ul className="mb-6 space-y-1">
            {buckets.map((bucket, idx) => (
              <OriginDonationsItem
                rank={idx + 1}
                key={bucket.key}
                bucket={bucket}
                sum={stats.sum}
                donations={donationsByBucket?.get(bucket.key)}
                expanded={expandedKeys.includes(bucket.key)}
                onToggleExpanded={() => toggleExpanded(bucket.key)}
              />
            ))}
          </ul>
        </ArticleSectionColumn>
      </ArticleSectionOneColumns>
    </ArticleSectionWrapper>
  );
};

/** The sentence comparing donation sums from inside and outside the country. */
export const DonationOriginSumText = () => {
  const country = useRequiredCountryConfig();
  const t = useTranslations();
  const tCountries = useTranslations("countries");
  const browserBasedLocale = useBrowserBasedLocale();
  const {
    state: { stats },
    meta: { years },
  } = useOriginStats();

  if (!stats) return null;

  return (
    <p>
      {t("origin.detail.sum", {
        years:
          years.length > 1 ? formatYearsRange(years) : (years.at(0) as string),
        country: getCountryName(country, tCountries),
        sumCountry: formatCountryCurrency(
          browserBasedLocale,
          sumOriginBuckets(stats.inCountry),
          country,
        ),
        sumOthers: formatCountryCurrency(
          browserBasedLocale,
          sumOriginBuckets(stats.abroad),
          country,
        ),
      })}
    </p>
  );
};

/**
 * Donations grouped by state within the country (with map) and by country
 * abroad, from `OriginStatsProvider`. The text and the rows come from the
 * stats; the map and the opened rows show a loader until the donations load.
 */
export const DonationOriginBreakdown = ({ subtitle }: { subtitle: string }) => {
  const {
    state: { stats },
    meta: { years },
  } = useOriginStats();

  // A year range without precomputed stats, while the donations load
  if (!stats) {
    return <DonationOriginBreakdownLoading subtitle={subtitle} years={years} />;
  }

  return (
    <>
      <CurrentCountryPart subtitle={subtitle} />
      <OtherCountryPart />
    </>
  );
};

/** Height-matched shell of `DonationOriginBreakdown`'s first section while donations load. */
export const DonationOriginBreakdownLoading = ({
  subtitle,
  years,
}: {
  subtitle: string;
  years?: string[];
}) => {
  const country = useRequiredCountryConfig();
  const t = useTranslations();
  const tCountries = useTranslations("countries");
  const title = t("origin.country.title", {
    country: getCountryName(country, tCountries),
  });

  return (
    <ArticleSectionWrapper id={"sec-current-country"}>
      <ArticleSectionOneColumns>
        <ArticleSectionColumn>
          <ArticleSectionTitle
            as={"h2"}
            id={"sec-current-country"}
            title={title}
          />
          <div className="mb-6">
            <DonationOriginVisualLoading
              title={title}
              subtitle={subtitle}
              years={years}
            />
          </div>
        </ArticleSectionColumn>
      </ArticleSectionOneColumns>
    </ArticleSectionWrapper>
  );
};
