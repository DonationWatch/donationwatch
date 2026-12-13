import type { TrackedCountry } from "@donationwatch/core/types/country";
import type { ConstLocale } from "@donationwatch/core/utils/locales";

import { formatDate } from "@donationwatch/core/utils/formatter";
import { dataLicenseFor } from "@donationwatch/core/utils/source-terms";
import { getBuild } from "@donationwatch/data/loader/build";
import { getCountryConfig } from "@donationwatch/data/queries/get-country-config";
import { PageLogo } from "@donationwatch/ui/components/page-logo";
import { getTranslations } from "next-intl/server";

import { AppLink } from "@/components/app-link";
import { methodologyLicensePath } from "@/utils/entity-routes";

export interface CountryFooterProps {
  locale: ConstLocale;
  country: TrackedCountry;
}

export const CountryFooter = async ({
  locale,
  country,
}: CountryFooterProps) => {
  const [t, { source }] = await Promise.all([
    getTranslations({ locale }),
    getCountryConfig(country),
  ]);

  const license = dataLicenseFor(country);

  return (
    <section className="text-muted-foreground container mx-auto shrink-0 px-4">
      <div className="grid-cols-3 items-start justify-between py-2 sm:grid sm:justify-items-center">
        <div className="sm:justify-self-start">
          <AppLink
            href={`/${locale}/${country}`}
            className="group hover:text-primary-700 dark:hover:text-primary-400 flex items-center space-x-1 p-2 dark:text-white"
          >
            <PageLogo size={16} />
            <div className="text-sm font-semibold">DonationWatch</div>
          </AppLink>
        </div>

        <div className="px-2 text-sm sm:p-2 sm:text-center">
          <div suppressHydrationWarning>
            {t("footer.build", {
              date: formatDate(locale, new Date(getBuild(country).t)),
            })}
          </div>
          {/* per country: a share-alike source changes the licence */}
          <div className="mt-1 text-xs">
            {t.rich("footer.charts_license", {
              license: license.name,
              licenseLink: (chunks) => (
                <a
                  href={license.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-primary-800 dark:hover:text-primary-400 underline underline-offset-2"
                >
                  {chunks}
                </a>
              ),
              attribution: (chunks) => (
                <AppLink
                  href={methodologyLicensePath(locale, country)}
                  className="hover:text-primary-800 dark:hover:text-primary-400 underline underline-offset-2"
                >
                  {chunks}
                </AppLink>
              ),
            })}
          </div>
        </div>

        <div className="flex sm:justify-self-end">
          <a
            className="hover:text-primary-800 dark:hover:text-primary-400 p-2 text-sm"
            target="_blank"
            href={source.url}
            rel="noreferrer"
          >
            {t("navigation.sources")}
          </a>
          <AppLink
            className="hover:text-primary-800 dark:hover:text-primary-400 p-2 text-sm"
            href={`/${locale}/${country}/methodology`}
          >
            {t("navigation.methodology")}
          </AppLink>
        </div>
      </div>
      <div className="border-t border-t-zinc-200 dark:border-t-zinc-800"></div>
    </section>
  );
};
