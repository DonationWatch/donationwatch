"use client";

import type { Donation, ReceiverId } from "@donationwatch/core/types/donation";

import { DonationField } from "@donationwatch/core/types/donation";
import { getCountryName } from "@donationwatch/core/utils/countries";
import {
  donationYear,
  fillYears,
  isYearOnlyDate,
} from "@donationwatch/core/utils/date";
import { getDonorName } from "@donationwatch/core/utils/donor";
import {
  formatCountryCurrency,
  formatPercentFormat,
} from "@donationwatch/core/utils/formatter";

import { DonationStackedTimeseriesChart } from "@/components/charts/donation-sum-chart";
import {
  ArticleSectionColumn,
  ArticleSectionOneColumns,
  ArticleSectionTitle,
  ArticleSectionWrapper,
} from "@/components/layout/article";
import {
  usePartiesMap,
  useRequiredCountryConfig,
} from "@/components/providers/country-provider";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

export const DonorDonationTimeline = ({
  donations,
}: {
  donations: Donation[];
}) => {
  const countryConfig = useRequiredCountryConfig();
  const tCountries = useTranslations("countries");
  const tDonor = useTranslations("donor");
  const tCommon = useTranslations("common");
  const browserBasedLocale = useBrowserBasedLocale();
  const partiesMap = usePartiesMap();

  if (!donations || donations.length === 0) {
    return null;
  }

  const firstYear = donationYear(donations[0]);
  const lastYear = donationYear(donations[donations.length - 1]);
  const donorName = getDonorName(
    donations.at(0)?.[DonationField.DonorName] ?? "",
    tCommon,
  );

  const parties = new Set<ReceiverId>();
  const sumPerYear: Record<string, number> = {};

  let donationsHaveYearsOnly: boolean = true;
  let sum = 0;

  donations.forEach((donation) => {
    parties.add(donation[DonationField.Receiver]);

    sum += donation[DonationField.Amount];
    const year = donationYear(donation);
    sumPerYear[year] ??= 0;
    sumPerYear[year] += donation[DonationField.Amount];

    if (!isYearOnlyDate(donation[DonationField.Date])) {
      donationsHaveYearsOnly = false;
    }
  });

  return (
    <ArticleSectionWrapper id={"sec-donor-timeseries"}>
      <ArticleSectionOneColumns>
        <ArticleSectionColumn>
          <ArticleSectionTitle
            id={"sec-donor-timeseries"}
            title={tDonor("timeline.title")}
            tocTitle={tDonor("timeline.toc_title")}
          />

          <p className="mb-6">
            {tDonor("timeline.p0", {
              donor: donorName,
              year: firstYear,
            })}
          </p>
          <p className="mb-6">{tDonor("timeline.years")}</p>
          <div className="mb-6">
            <DonationStackedTimeseriesChart
              donations={donations}
              donationsHaveYearsOnly={donationsHaveYearsOnly}
              title={tDonor("timeline.title")}
              subtitle={tDonor("timeline.chart_subtitle", {
                country: getCountryName(countryConfig, tCountries),
                donor: donorName,
                minYear: firstYear,
              })}
              years={fillYears(firstYear, lastYear)}
              parties={[...parties].map((id) => partiesMap[id])}
            />
          </div>
          <ul className="mx-2 py-2 text-sm *:py-1">
            {Object.entries(sumPerYear).map(([year, yearSum]) => (
              <li key={year} className="">
                <div className="flex w-full items-center justify-between text-sm font-semibold">
                  <span>{year}</span>
                  <span className="tabular-nums">
                    <span>
                      {formatCountryCurrency(
                        browserBasedLocale,
                        yearSum,
                        countryConfig,
                      )}
                    </span>{" "}
                    <span
                      className={
                        "text-muted-foreground hidden w-14 text-right lg:inline-block"
                      }
                    >
                      ({formatPercentFormat(browserBasedLocale, yearSum / sum)})
                    </span>
                  </span>
                </div>
              </li>
            ))}
          </ul>
          <p className="mb-6">{tDonor("timeline.p1")}</p>
        </ArticleSectionColumn>
      </ArticleSectionOneColumns>
    </ArticleSectionWrapper>
  );
};
