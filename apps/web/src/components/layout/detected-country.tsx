"use client";
import type { TrackedCountryCode } from "@donationwatch/core/types/country";

import { countryCodesToCountry } from "@donationwatch/core/utils/countries";
import { ArrowUpRight } from "lucide-react";
import { useLocale } from "next-intl";

import { AlertLink } from "@/components/alert";
import { useDetectedCountry } from "@/hooks/use-api";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

export const DetectedCountryContent = ({
  detectedCountryCode,
}: {
  detectedCountryCode?: TrackedCountryCode;
}) => {
  const t = useTranslations();
  const locale = useLocale();
  const detectedCountry = t.raw(`countries.${detectedCountryCode ?? "??"}`);

  const destinationLink = detectedCountryCode
    ? `/${locale}/${countryCodesToCountry[detectedCountryCode]}`
    : "#";

  return (
    <AlertLink
      icon={ArrowUpRight}
      className="inline-flex"
      data-testid="detected-country"
      aria-hidden={!detectedCountryCode}
      rel="nofollow"
      href={destinationLink}
      title={t("detect_country.action", {
        country: detectedCountry,
      })}
    >
      {t("detect_country.title", { country: detectedCountry })}
      <br />
      {t("detect_country.description", {
        country: detectedCountry,
      })}
    </AlertLink>
  );
};

const DetectedCountryFallback = () => {
  return (
    <div className="hidden lg:invisible lg:block" aria-hidden={true}>
      <DetectedCountryContent />
    </div>
  );
};

export const DetectedCountry = ({
  countryCode,
}: {
  countryCode?: TrackedCountryCode;
}) => {
  const { data, isLoading, error } = useDetectedCountry();

  const notDoneLoadingComponent = <DetectedCountryFallback />;

  if (isLoading) return notDoneLoadingComponent;
  if (error) return notDoneLoadingComponent;
  if (!data?.country) return notDoneLoadingComponent;
  if (countryCode && data.country === countryCode)
    return notDoneLoadingComponent;

  return <DetectedCountryContent detectedCountryCode={data.country} />;
};
