"use client";
import type { Donation } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";
import type { OriginPartySum } from "@donationwatch/data/queries/get-origin-donations";

import { TrackedCountry } from "@donationwatch/core/types/country";
import {
  AddressField,
  DonationField,
} from "@donationwatch/core/types/donation";
import { PartyField } from "@donationwatch/core/types/party";
import { getCountryName } from "@donationwatch/core/utils/countries";
import {
  formatCountryCurrency,
  formatYearsRange,
} from "@donationwatch/core/utils/formatter";
import { getOriginDonations } from "@donationwatch/data/queries/get-origin-donations";
import { useState } from "react";

import {
  Article,
  ArticleSectionColumn,
  ArticleSectionOneColumns,
  ArticleSectionTitle,
  ArticleSectionWrapper,
} from "@/components/layout/article";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

import { DonationOriginVisual } from "./donation-origin-visual";
import { OriginDonationsItem } from "./origin-donations-item";

const CurrentCountryPart = ({
  sums,
  donations,
  sum,
  years,
  parties,
  subtitle,
}: {
  sums: OriginPartySum[];
  donations: Donation[];
  years: string[];
  parties: Party[];
  sum: number;
  subtitle: string;
}) => {
  const country = useRequiredCountryConfig();
  const t = useTranslations();
  const tCountries = useTranslations("countries");
  const browserBasedLocale = useBrowserBasedLocale();
  const [expandedDonors, setExpandedDonors] = useState<string[]>([]);
  const onToggleExpanded = (state: string) => {
    setExpandedDonors((prev) =>
      prev.includes(state)
        ? prev.filter((id) => id !== state)
        : [...prev, state],
    );
  };

  if (sums.length === 0) return null;

  const largestDonationSum: OriginPartySum | undefined = sums[0];
  let largesDonationCount: OriginPartySum | undefined = sums[0];

  sums.forEach((sum) => {
    if (
      (largesDonationCount?.[1].donations.length ?? 0) < sum[1].donations.length
    )
      largesDonationCount = sum;
  });

  const isEU = country.id === TrackedCountry.europeanunion;

  return (
    <ArticleSectionWrapper id={"sec-current-country"}>
      <ArticleSectionOneColumns>
        <ArticleSectionColumn>
          <ArticleSectionTitle
            as={"h2"}
            id={"sec-current-country"}
            title={t("origin.country.title", {
              country: getCountryName(country, tCountries),
            })}
          />
          <p className="mb-6">
            {t("origin.country.summary", {
              from: years.at(0)!,
              until: years.at(-1)!,
              stateCount: sums.length,
              highestState: isEU
                ? // @ts-expect-error - we know that state is defined because it is used in the bucket
                  t(`countries.${largestDonationSum[1].state!}`)
                : // @ts-expect-error - we know that state is defined because it is used in the bucket
                  t(`state.${country.id}.${largestDonationSum[1].state!}`),
              highestSum: formatCountryCurrency(
                browserBasedLocale,
                largestDonationSum[1].sum,
                country,
              ),
              largesDonationCountNum: largesDonationCount[1].donations.length,
              largesDonationCountState: isEU
                ? // @ts-expect-error - we know that state is defined because it is used in the bucket
                  t(`countries.${largesDonationCount[1].state!}`)
                : // @ts-expect-error - we know that state is defined because it is used in the bucket
                  t(`state.${country.id}.${largesDonationCount[1].state!}`),
            })}
          </p>

          <div className="mb-6">
            <DonationOriginVisual
              donations={donations}
              years={years}
              parties={parties}
              subtitle={subtitle}
            />
          </div>

          <ul className="mb-6 space-y-1">
            {sums.map(([bucket, data], idx) => (
              <OriginDonationsItem
                rank={idx + 1}
                key={bucket}
                amount={data.sum}
                sum={sum}
                donations={data.donations}
                expanded={expandedDonors.includes(data.state!)}
                onToggleExpanded={() => onToggleExpanded(data.state!)}
              />
            ))}
          </ul>
        </ArticleSectionColumn>
      </ArticleSectionOneColumns>
    </ArticleSectionWrapper>
  );
};

const OtherCountryPart = ({
  sums,
  sum,
  years,
}: {
  sums: OriginPartySum[];
  years: string[];
  sum: number;
}) => {
  const country = useRequiredCountryConfig();
  const t = useTranslations();
  const tCountries = useTranslations("countries");
  const browserBasedLocale = useBrowserBasedLocale();
  const [expandedCountries, setExpandedCountries] = useState<string[]>([]);
  const onToggleExpanded = (state: string) => {
    setExpandedCountries((prev) =>
      prev.includes(state)
        ? prev.filter((id) => id !== state)
        : [...prev, state],
    );
  };

  if (sums.length === 0) return null;

  const largesOtherDonationSum: OriginPartySum | undefined = sums[0];
  let largesOtherDonationCount: OriginPartySum | undefined = sums[0];

  sums.forEach((sum) => {
    if (
      (largesOtherDonationCount?.[1].donations.length ?? 0) <
      sum[1].donations.length
    )
      largesOtherDonationCount = sum;
  });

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
              countryCount: sums.length,
              highestCountry: t(
                `countries.${
                  largesOtherDonationSum[1].donations[0][DonationField.Address][
                    AddressField.Country
                  ]!
                }`,
              ),
              highestSum: formatCountryCurrency(
                browserBasedLocale,
                largesOtherDonationSum[1].sum,
                country,
              ),
              largesDonationCountNum:
                largesOtherDonationCount[1].donations.length,
              largesDonationCountState: t(
                `countries.${
                  largesOtherDonationCount[1].donations[0][
                    DonationField.Address
                  ][AddressField.Country]
                }`,
              ),
            })}
          </p>

          <ul className="mb-6 space-y-1">
            {sums.map(([bucket, data], idx) => (
              <OriginDonationsItem
                rank={idx + 1}
                key={bucket}
                amount={data.sum}
                sum={sum}
                donations={data.donations}
                expanded={expandedCountries.includes(
                  data.donations.at(0)![DonationField.Address][
                    AddressField.Country
                  ],
                )}
                onToggleExpanded={() =>
                  onToggleExpanded(
                    data.donations.at(0)![DonationField.Address][
                      AddressField.Country
                    ],
                  )
                }
              />
            ))}
          </ul>
        </ArticleSectionColumn>
      </ArticleSectionOneColumns>
    </ArticleSectionWrapper>
  );
};

export const DonationYearOrigin = ({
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
  const tCountries = useTranslations("countries");

  return (
    <DonationOrigin
      years={years}
      parties={parties}
      donations={donations}
      subtitle={t("origin.country.subtitle", {
        country: getCountryName(country, tCountries),
        years: formatYearsRange(years),
      })}
    />
  );
};

export const DonationPartyOrigin = ({
  years,
  party,
  donations,
}: {
  years: string[];
  party: Party;
  donations: Donation[];
}) => {
  const country = useRequiredCountryConfig();
  const t = useTranslations();
  const tCountries = useTranslations("countries");

  return (
    <DonationOrigin
      years={years}
      parties={[party]}
      donations={donations}
      headingAs="h2"
      subtitle={t("origin.party.subtitle", {
        party: party[PartyField.Short],
        country: getCountryName(country, tCountries),
      })}
    />
  );
};

const DonationOrigin = ({
  years,
  parties,
  donations,
  subtitle,
  headingAs = "h1",
}: {
  years: string[];
  parties: Party[];
  donations: Donation[];
  subtitle: string;
  headingAs?: "h1" | "h2";
}) => {
  const country = useRequiredCountryConfig();
  const t = useTranslations();
  const tCountries = useTranslations("countries");
  const browserBasedLocale = useBrowserBasedLocale();
  const { sum, sums } = getOriginDonations(country, donations, parties, years);

  const isEu = country.id === TrackedCountry.europeanunion;

  const countryDonationSums = sums.filter((sum) =>
    isEu
      ? country.states.includes(
          sum[1].donations[0][DonationField.Address][AddressField.State]!,
        )
      : sum[1].donations[0][DonationField.Address][AddressField.Country] ===
          country.code &&
        sum[1].donations[0][DonationField.Address][AddressField.State],
  );
  const otherDonationSums = sums.filter((sum) =>
    isEu
      ? !country.states.includes(
          sum[1].donations[0][DonationField.Address][AddressField.State]!,
        )
      : sum[1].donations[0][DonationField.Address][AddressField.Country] !==
          country.code ||
        !sum[1].donations[0][DonationField.Address][AddressField.State],
  );

  const sumCountry = countryDonationSums.reduce(
    (all, [, { sum }]) => all + sum,
    0,
  );
  const sumOthers = otherDonationSums.reduce(
    (all, [, { sum }]) => all + sum,
    0,
  );

  return (
    <Article>
      <ArticleSectionWrapper id={"sec-origin"}>
        <ArticleSectionOneColumns>
          <ArticleSectionColumn>
            <ArticleSectionTitle
              as={headingAs}
              id={"sec-origin"}
              title={t("origin.detail.title")}
            />
            <p className="mb-6">
              {t("origin.detail.summary", {
                country: getCountryName(country, tCountries),
              })}
            </p>
            {country.id === TrackedCountry.austria ? (
              <p className="mb-6">
                {t(`origin.detail.country.${country.id}`, {
                  country: getCountryName(country, tCountries),
                })}
              </p>
            ) : null}
            <p>
              {t("origin.detail.sum", {
                years:
                  years.length > 1
                    ? formatYearsRange(years)
                    : (years.at(0) as string),
                country: getCountryName(country, tCountries),
                sumCountry: formatCountryCurrency(
                  browserBasedLocale,
                  sumCountry,
                  country,
                ),
                sumOthers: formatCountryCurrency(
                  browserBasedLocale,
                  sumOthers,
                  country,
                ),
              })}
            </p>
          </ArticleSectionColumn>
        </ArticleSectionOneColumns>
      </ArticleSectionWrapper>
      <CurrentCountryPart
        donations={donations}
        sums={countryDonationSums}
        years={years}
        parties={parties}
        sum={sum}
        subtitle={subtitle}
      />
      <OtherCountryPart sums={otherDonationSums} years={years} sum={sum} />
    </Article>
  );
};
