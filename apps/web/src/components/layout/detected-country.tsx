"use client";
import type { TrackedCountryCode } from "@donationwatch/core/types/country";

import { countryCodesToCountry } from "@donationwatch/core/utils/countries";
import { Card } from "@donationwatch/ui/components/card";
import { ArrowUpRight } from "lucide-react";
import { useLocale } from "next-intl";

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
    <Card
      variant="action"
      className="inline-flex flex-col justify-between gap-6 rounded-lg !py-2 text-sm lg:flex-row lg:items-center"
      render={
        <a
          data-testid="detected-country"
          aria-hidden={!detectedCountryCode}
          rel="nofollow"
          href={destinationLink}
          title={t("detect_country.action", {
            country: detectedCountry,
          })}
        />
      }
    >
      <div className="flex items-center gap-3">
        <ArrowUpRight size={18} />
        <div>
          {t("detect_country.title", { country: detectedCountry })}
          <br />
          {t("detect_country.description", {
            country: detectedCountry,
          })}
        </div>
      </div>
    </Card>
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
