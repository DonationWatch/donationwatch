import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { ConstLocale } from "@donationwatch/core/utils/locales";

import { Features, hasFeature } from "@donationwatch/core/utils/features";
import { formatYearsRange } from "@donationwatch/core/utils/formatter";
import { ChevronRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Children, type PropsWithChildren } from "react";

import { FormattedCompactCountryCurrency } from "@/components/browser-based-formatter";
import {
  ArticleSectionTitle,
  ArticleSectionWrapper,
} from "@/components/layout/article";
import {
  splitTextBlocks,
  StructuredTextBlocks,
} from "@/components/structured-text-blocks";
import { ExternalTextLink, TextLink } from "@/components/text-link";

const HAIRLINE = "border-zinc-200 dark:border-zinc-800";
const LONG_SOURCE_THRESHOLD = 400;

export const StructuredSourceSection = async ({
  id,
  title,
  locale,
  countryConfig,
  sourceText,
  children,
}: PropsWithChildren<{
  id: string;
  title: string;
  locale: ConstLocale;
  countryConfig: CountryConfig;
  sourceText: string;
}>) => {
  const t = await getTranslations({ locale, namespace: "home" });
  const [lead, ...rest] = splitTextBlocks(sourceText);
  const coverageRange = formatYearsRange(countryConfig.years);
  const restChars = rest.join("\n\n").length;
  const isLong = restChars > LONG_SOURCE_THRESHOLD;
  const extraNotes = Children.toArray(children);
  const hasDetails = rest.length > 0 || extraNotes.length > 0;

  const detailsBody = hasDetails ? (
    <div className="space-y-4">
      <StructuredTextBlocks blocks={rest} />
      {extraNotes}
    </div>
  ) : null;

  return (
    <ArticleSectionWrapper
      id={id}
      className={`@container space-y-4 border-t pt-8 lg:mt-0 ${HAIRLINE}`}
    >
      <div className="grid items-center gap-8 @5xl:grid-cols-[1fr_24rem] @5xl:gap-16">
        <div className="max-w-[54rem] min-w-0 space-y-4">
          <ArticleSectionTitle id={id} title={title} className="pt-0" />
          {lead ? <p>{lead}</p> : null}
          {isLong && detailsBody ? (
            <p>{t("source_facts.methodology_note")}</p>
          ) : (
            detailsBody
          )}
        </div>

        <dl
          className={`grid grid-cols-2 gap-6 border-t pt-6 @xl:grid-cols-4 @5xl:grid-cols-2 @5xl:border-t-0 @5xl:pt-0 ${HAIRLINE}`}
        >
          <div>
            <dt className="text-muted-foreground text-sm">
              {t("source_facts.official_source")}
            </dt>
            <dd className="mt-1 font-medium">
              <ExternalTextLink href={countryConfig.source.url}>
                {t("what.source_link")}
              </ExternalTextLink>
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-sm">
              {t("source_facts.coverage")}
            </dt>
            <dd className="mt-1 font-medium tabular-nums">{coverageRange}</dd>
          </div>
          {countryConfig.minPublicDonationAmount > 0 ? (
            <div>
              <dt className="text-muted-foreground text-sm">
                {t(
                  hasFeature(countryConfig, Features.Donors)
                    ? "source_facts.threshold"
                    : "source_facts.threshold_total",
                )}
              </dt>
              <dd className="mt-1 font-medium tabular-nums">
                <FormattedCompactCountryCurrency
                  value={countryConfig.minPublicDonationAmount}
                />
              </dd>
            </div>
          ) : null}
          <div>
            <dt className="text-muted-foreground text-sm">
              {t("source_facts.documentation")}
            </dt>
            <dd className="mt-1 font-medium">
              <TextLink href={`/${locale}/${countryConfig.id}/methodology`}>
                {t("source_facts.methodology_link")}
              </TextLink>
            </dd>
          </div>
        </dl>
      </div>

      {isLong && detailsBody ? (
        <details
          className={`group max-w-[54rem] rounded-lg border bg-zinc-50/60 dark:bg-zinc-900/60 ${HAIRLINE}`}
        >
          <summary className="focus-visible:ring-ring flex cursor-pointer items-center justify-between gap-2 rounded-lg px-4 py-3 font-medium select-none focus-visible:ring-2 focus-visible:outline-none">
            <span>{t("source_facts.details_summary")}</span>
            <ChevronRight
              aria-hidden="true"
              className="size-4 shrink-0 transition-transform duration-200 group-open:rotate-90"
            />
          </summary>
          <div className={`border-t px-4 py-4 ${HAIRLINE}`}>{detailsBody}</div>
        </details>
      ) : null}
    </ArticleSectionWrapper>
  );
};
