"use client";

import { OLD_DATA_MONTHS_THRESHOLD } from "@donationwatch/core/utils/config";
import { getCountryName } from "@donationwatch/core/utils/countries";
import { isYearOnlyDate } from "@donationwatch/core/utils/date";
import { formatDonationDate } from "@donationwatch/core/utils/formatter";
import { Snail } from "lucide-react";

import { WarnAlert } from "@/components/alert";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

export const checkOldData = (lastDonationDate?: string) => {
  if (!lastDonationDate) {
    return { isOld: false, lastDate: null, lastDonationDate: null };
  }

  let lastDate: Date;
  if (isYearOnlyDate(lastDonationDate)) {
    lastDate = new Date(`${lastDonationDate}-12-31T00:00:00Z`);
  } else {
    lastDate = new Date(lastDonationDate);
  }

  if (isNaN(lastDate.getTime())) {
    return { isOld: false, lastDate: null, lastDonationDate: null };
  }

  const thresholdDate = new Date();
  thresholdDate.setMonth(thresholdDate.getMonth() - OLD_DATA_MONTHS_THRESHOLD);
  const isOld = lastDate < thresholdDate;

  return { isOld, lastDate, lastDonationDate };
};

export const OldDataWarning = () => {
  const countryConfig = useRequiredCountryConfig();
  const locale = useBrowserBasedLocale();
  const t = useTranslations("old_data_warning");
  const tCountries = useTranslations("countries");

  const { isOld, lastDate, lastDonationDate } = checkOldData(
    countryConfig.lastDonationDate,
  );

  if (!isOld || !lastDate || !lastDonationDate) return null;

  const formattedDate = formatDonationDate(locale, lastDonationDate);

  return (
    <WarnAlert
      role="alert"
      icon={Snail}
      className="mt-4 inline-flex self-start"
    >
      <span className="whitespace-pre-wrap">
        {t("description", {
          country: getCountryName(countryConfig, tCountries),
          date: formattedDate,
          source: countryConfig.source.name,
        })}
      </span>
    </WarnAlert>
  );
};
