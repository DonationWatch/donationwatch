"use client";

import type { Party } from "@donationwatch/core/types/party";
import type { DonorChurnSummary } from "@donationwatch/core/utils/donor-insights";

import { PartyField } from "@donationwatch/core/types/party";
import {
  formatCompactCountryCurrency,
  formatNumber,
  formatPercentFormat,
} from "@donationwatch/core/utils/formatter";

import { DonorLink } from "@/components/donors/donor-link";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { Translation } from "@/components/translation";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

/** The intro above the chart: the question and how to read the chart. */
export const PartyDonorChurnIntro = ({ party }: { party: Party }) => {
  const t = useTranslations("party.donor_churn");
  return <p>{t("intro", { party: party[PartyField.Short] })}</p>;
};

/** The findings below the chart. */
export const PartyDonorChurnText = ({
  party,
  summary,
}: {
  party: Party;
  summary: DonorChurnSummary;
}) => {
  const country = useRequiredCountryConfig();
  const locale = useBrowserBasedLocale();
  const t = useTranslations("party.donor_churn");

  const partyName = party[PartyField.Short];
  const money = (v: number) => formatCompactCountryCurrency(locale, v, country);
  const num = (n: number) => formatNumber(locale, n);

  if (!summary.comparableYearCount) {
    return <p>{t("needs_two_years", { party: partyName })}</p>;
  }

  const last = summary.lastComplete;
  const lastTotalNamedSum = last
    ? last.newSum + last.stayedSum + last.cameBackSum
    : 0;

  return (
    <>
      <p>
        {t("since_first_year", {
          year: summary.firstYear,
          count: summary.totalNew,
          formattedCount: num(summary.totalNew),
          party: partyName,
        })}
        {summary.couldStayCount
          ? ` ${t("avg_retention", {
              share: formatPercentFormat(
                locale,
                summary.stayedCount / summary.couldStayCount,
              ),
            })}`
          : null}
        {summary.totalCameBack
          ? ` ${t("came_back_total", {
              count: summary.totalCameBack,
              formattedCount: num(summary.totalCameBack),
            })}`
          : null}
      </p>
      {last ? (
        <p>
          {t("last_year_new", {
            year: last.year,
            count: last.newCount,
            formattedCount: num(last.newCount),
            party: partyName,
            amount: money(last.newSum),
            share: formatPercentFormat(
              locale,
              lastTotalNamedSum ? last.newSum / lastTotalNamedSum : 0,
            ),
          })}{" "}
          {t("last_year_stayed", {
            count: last.stayedCount,
            formattedCount: num(last.stayedCount),
            prevYear: String(Number(last.year) - 1),
            amount: money(last.stayedSum),
          })}
          {last.cameBackCount
            ? ` ${t("last_year_came_back", {
                count: last.cameBackCount,
                formattedCount: num(last.cameBackCount),
                amount: money(last.cameBackSum),
              })}`
            : null}{" "}
          {t("last_year_lost", {
            count: last.lostCount,
            formattedCount: num(last.lostCount),
            prevYear: String(Number(last.year) - 1),
          })}
          {last.biggestNew ? (
            <>
              {" "}
              <Translation
                t={t}
                translationId="last_year_biggest_new"
                variables={{
                  donor: <DonorLink donor={last.biggestNew.name} />,
                  amount: money(last.biggestNew.sum),
                }}
              />
            </>
          ) : null}
        </p>
      ) : null}
      {summary.mostNew ? (
        <p>
          {t("most_new", {
            year: summary.mostNew.year,
            count: summary.mostNew.newCount,
            formattedCount: num(summary.mostNew.newCount),
          })}
          {summary.mostLost ? (
            <>
              {" "}
              {summary.mostLost.biggestLost ? (
                <Translation
                  t={t}
                  translationId="most_lost_with_biggest"
                  variables={{
                    year: summary.mostLost.year,
                    count: summary.mostLost.lostCount,
                    formattedCount: num(summary.mostLost.lostCount),
                    prevYear: String(Number(summary.mostLost.year) - 1),
                    donor: (
                      <DonorLink donor={summary.mostLost.biggestLost.name} />
                    ),
                  }}
                />
              ) : (
                t("most_lost", {
                  year: summary.mostLost.year,
                  count: summary.mostLost.lostCount,
                  formattedCount: num(summary.mostLost.lostCount),
                  prevYear: String(Number(summary.mostLost.year) - 1),
                })
              )}
            </>
          ) : null}
        </p>
      ) : null}
      {summary.partialYear ? (
        <p>
          {t("partial_year", {
            year: summary.partialYear,
            prevYear: String(Number(summary.partialYear) - 1),
          })}
        </p>
      ) : null}
    </>
  );
};
