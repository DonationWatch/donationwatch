"use client";
import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { Donation } from "@donationwatch/core/types/donation";
import type { ConstLocale } from "@donationwatch/core/utils/locales";
import type { SourceNotice } from "@donationwatch/core/utils/source-terms";
import type { Messages, createTranslator } from "next-intl";

import {
  AddressField,
  DonationField,
} from "@donationwatch/core/types/donation";
import { PartyField } from "@donationwatch/core/types/party";
import { PROD_URL } from "@donationwatch/core/utils/config";
import { getCountryName } from "@donationwatch/core/utils/countries";
import { toIsoDate } from "@donationwatch/core/utils/date";
import { getDonorName } from "@donationwatch/core/utils/donor";
import {
  donationIdFor,
  donorIdFor,
  partyIdFor,
} from "@donationwatch/core/utils/entity-id";
import { Features, hasFeature } from "@donationwatch/core/utils/features";
import { Button } from "@donationwatch/ui/components/button";
import { DownloadIcon } from "lucide-react";

import type { PartiesMap } from "@/components/providers/country-provider";
import type { StrictNamespacedTranslator } from "@/utils/translator";

import { CitationGenerator } from "@/components/citation/citation-generator";
import {
  usePartiesMap,
  useRequiredCountryConfig,
} from "@/components/providers/country-provider";
import { useDonationsByYears } from "@/hooks/use-api";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

function escapeCSVField(field: string): string {
  if (field.includes(",") || field.includes('"') || field.includes("\n")) {
    return `"${field.replace(/"/g, '""')}"`;
  }
  return field;
}

// stable ids, identical to the website, static data files and API
const entityIds = (country: CountryConfig, donation: Donation) => ({
  id: donationIdFor(country, donation),
  donorId: donorIdFor(country, donation[DonationField.DonorName]),
  partyId: partyIdFor(country, donation[DonationField.Receiver]),
});

// plain-text companion of the CSV, whose rows cannot carry a notice
const noticeText = (notice: SourceNotice): string =>
  [
    `License: ${notice.license.name} (${notice.license.url})`,
    "The license covers what DonationWatch adds (normalization, IDs, compilation).",
    ...(notice.source.reuse === "share-alike"
      ? [
          `Because the source uses a share-alike license, this dataset uses ${notice.license.name} instead of CC BY 4.0.`,
        ]
      : []),
    `Source: ${notice.source.name} (${notice.source.url})`,
    notice.source.terms
      ? `Source terms: ${[notice.source.terms.name, notice.source.terms.url].filter(Boolean).join(", ")}`
      : "Source terms: none published",
    `Source reuse class: ${notice.source.reuse}`,
    "",
    "Credit line:",
    notice.attribution,
    "",
  ].join("\n");

function generateJSON(
  donations: Donation[],
  country: CountryConfig,
  partiesMap: PartiesMap,
  t: ReturnType<typeof createTranslator<Messages>>,
  tCommon: StrictNamespacedTranslator<"common">,
  notice: SourceNotice,
): string {
  return JSON.stringify({
    ...notice,
    donations: donations.map((d) => {
      const receiver = d[DonationField.Receiver];
      const donorType = d[DonationField.DonorType];

      return {
        ...entityIds(country, d),
        date: d[DonationField.Date],
        donor: getDonorName(d[DonationField.DonorName], tCommon),
        receiver: partiesMap[receiver][PartyField.Short],
        amount: d[DonationField.Amount],
        currency: country.currency,
        donor_type:
          donorType !== undefined ? t(`donor_type.${donorType}`) : undefined,
        donor_registration_number: hasFeature(
          country,
          Features.DonorRegistrationNumber,
        )
          ? d[DonationField.DonorRegistrationNumber]
          : undefined,
        country: d[DonationField.Address]?.[AddressField.Country],
        state: d[DonationField.Address]?.[AddressField.State],
      };
    }),
  });
}

function generateCSV(
  donations: Donation[],
  country: CountryConfig,
  partiesMap: PartiesMap,
  t: ReturnType<typeof createTranslator<Messages>>,
  tCommon: StrictNamespacedTranslator<"common">,
): string {
  const headers = [
    "ID",
    "Donor ID",
    "Party ID",
    "Date",
    "Donor Name",
    "Receiver",
    "Amount",
    "Currency",
  ];

  if (hasFeature(country, Features.DonorType)) {
    headers.push("Donor Type");
  }
  if (hasFeature(country, Features.DonorRegistrationNumber)) {
    headers.push("Registration Number");
  }
  if (hasFeature(country, Features.Origin)) {
    headers.push("Country", "State");
  }

  const rows: string[] = [headers.join(",")];

  for (const donation of donations) {
    const party = partiesMap[donation[DonationField.Receiver]];
    const { id, donorId, partyId } = entityIds(country, donation);
    const row = [
      id,
      donorId,
      partyId,
      escapeCSVField(donation[DonationField.Date]),
      escapeCSVField(getDonorName(donation[DonationField.DonorName], tCommon)),
      escapeCSVField(
        party?.[PartyField.Short] ?? donation[DonationField.Receiver],
      ),
      String(donation[DonationField.Amount]),
      country.currency,
    ];

    if (hasFeature(country, Features.DonorType)) {
      const donorType = donation[DonationField.DonorType];
      row.push(donorType !== undefined ? t(`donor_type.${donorType}`) : "");
    }

    if (hasFeature(country, Features.DonorRegistrationNumber)) {
      row.push(
        escapeCSVField(donation[DonationField.DonorRegistrationNumber] ?? ""),
      );
    }

    if (hasFeature(country, Features.Origin)) {
      const address = donation[DonationField.Address];
      row.push(
        escapeCSVField(address?.[AddressField.Country] ?? ""),
        escapeCSVField(address?.[AddressField.State] ?? ""),
      );
    }

    rows.push(row.join(","));
  }

  return rows.join("\n");
}

function downloadFile(
  mimeType: string,
  fileContent: string,
  fileName: string,
): void {
  const blob = new Blob([fileContent], { type: `${mimeType};charset=utf-8;` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

interface DataExportProps {
  locale: ConstLocale;
  notice: SourceNotice;
}

export function DataExport({ locale, notice }: DataExportProps) {
  const country = useRequiredCountryConfig();
  const t = useTranslations();
  const tCountries = useTranslations("countries");
  const tData = useTranslations("data");
  const tCommon = useTranslations("common");
  const tCitation = useTranslations("citation");
  const partiesMap = usePartiesMap();

  const {
    data: donations,
    isLoading,
    error,
  } = useDonationsByYears(country, country.years);

  const handleDownload = (format: "csv" | "json") => {
    if (!donations) return;
    const extension = format === "csv" ? "csv" : "json";
    const fileContent =
      format === "csv"
        ? generateCSV(donations, country, partiesMap, t, tCommon)
        : generateJSON(donations, country, partiesMap, t, tCommon, notice);
    const baseName = `DonationWatch-donations-${country.id}-${toIsoDate()}`;

    downloadFile(
      format === "csv" ? "text/csv" : "application/json",
      fileContent,
      `${baseName}.${extension}`,
    );
    // the JSON carries the notice itself
    if (format === "csv") {
      downloadFile("text/plain", noticeText(notice), `${baseName}-LICENSE.txt`);
    }
  };

  if (error) return <div>{tData("error")}</div>;

  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex flex-wrap items-center gap-4">
        <Button
          variant={"default"}
          type="button"
          onClick={() => handleDownload("csv")}
          disabled={isLoading}
          className="bg-primary-600 hover:bg-primary-700 disabled:bg-primary-600/50 flex cursor-pointer items-center gap-2 rounded-md px-4 py-2 text-white disabled:cursor-not-allowed"
        >
          <DownloadIcon className="size-4" />
          {tCommon("download_format", {
            format: "CSV",
          })}
        </Button>

        <Button
          variant={"default"}
          type="button"
          onClick={() => handleDownload("json")}
          disabled={isLoading}
          className="bg-primary-600 hover:bg-primary-700 disabled:bg-primary-600/50 flex cursor-pointer items-center gap-2 rounded-md px-4 py-2 text-white disabled:cursor-not-allowed"
        >
          <DownloadIcon className="size-4" />
          {tCommon("download_format", {
            format: "JSON",
          })}
        </Button>
      </div>
      <CitationGenerator
        locale={locale}
        title={tCitation("data", {
          country: getCountryName(country, tCountries),
        })}
        url={`${PROD_URL}/${locale}/${country.id}`}
      />
    </div>
  );
}
