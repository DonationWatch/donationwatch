import type { TrackedCountry } from "@donationwatch/core/types/country";
import type { ConstLocale } from "@donationwatch/core/utils/locales";

import { COUNTRY_CONFIG } from "@donationwatch/core/utils/country-config";
import {
  dataAttributionFor,
  dataLicenseFor,
  sourceTermsFor,
} from "@donationwatch/core/utils/source-terms";
import { getTranslations } from "next-intl/server";

import { ExternalTextLink } from "@/components/text-link";
import { Translation } from "@/components/translation";
import { dataDateFor } from "@/utils/data-date";

/**
 * Which licence covers a country's records: DonationWatch's own, then the
 * terms of the official source and the credit line it requires.
 */
export const SourceTerms = async ({
  locale,
  country,
  attribution: recordAttribution,
}: {
  locale: ConstLocale;
  country: TrackedCountry;
  // credit line of a single donation, default: the country's
  attribution?: string;
}) => {
  const t = await getTranslations({ locale, namespace: "source_terms" });
  const { source } = COUNTRY_CONFIG[country];
  const { reuse, terms } = sourceTermsFor(country);
  const attribution =
    recordAttribution ??
    dataAttributionFor(country, { dataDate: dataDateFor(country) });
  const license = dataLicenseFor(country);
  const licenseLink = (
    <ExternalTextLink href={license.url}>{license.name}</ExternalTextLink>
  );

  return (
    <div className="space-y-3">
      <p>
        <Translation
          t={t}
          translationId="own"
          variables={{ license: licenseLink }}
        />
      </p>
      {terms ? (
        <p>
          <Translation
            t={t}
            translationId="terms"
            variables={{
              source: (
                <ExternalTextLink href={source.url}>
                  {source.name}
                </ExternalTextLink>
              ),
              terms: terms.url ? (
                <ExternalTextLink href={terms.url}>
                  {terms.name}
                </ExternalTextLink>
              ) : (
                terms.name
              ),
            }}
          />
        </p>
      ) : null}
      {reuse === "share-alike" ? (
        <p>
          <Translation
            t={t}
            translationId="share_alike"
            variables={{ license: licenseLink }}
          />
        </p>
      ) : null}
      {reuse === "restricted" ? <p>{t("restricted")}</p> : null}
      {reuse === "unverified" ? <p>{t("unverified")}</p> : null}
      <p>{t("credit")}</p>
      <blockquote className="border-border border-l-2 pl-4 break-words select-all">
        {attribution}
      </blockquote>
    </div>
  );
};
