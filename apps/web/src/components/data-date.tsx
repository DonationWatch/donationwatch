import type { TrackedCountry } from "@donationwatch/core/types/country";
import type { ConstLocale } from "@donationwatch/core/utils/locales";

import { formatDonationDate } from "@donationwatch/core/utils/formatter";
import { getTranslations } from "next-intl/server";

import { dataDateFor } from "@/utils/data-date";

/**
 * "As of {date}": the day the country's data was last updated. It never stands
 * for the date of a donation, so every "As of" on a page agrees.
 */
export const DataDate = async ({
  locale,
  country,
  className,
}: {
  locale: ConstLocale;
  country: TrackedCountry;
  className?: string;
}) => {
  const t = await getTranslations({ locale, namespace: "footer" });
  const dataDate = dataDateFor(country);

  return (
    <time dateTime={dataDate} className={className}>
      {t("build", { date: formatDonationDate(locale, dataDate) })}
    </time>
  );
};
