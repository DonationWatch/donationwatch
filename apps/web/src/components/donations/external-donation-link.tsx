import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { ComponentProps, PropsWithChildren } from "react";

import {
  externalDonationUrl,
  sourceDocumentRef,
} from "@/utils/external-donation-url";

/**
 * Links to the official page of the donation, or else to the official document
 * that lists it.
 */
export const ExternalDonationLink = ({
  countryConfig,
  id,
  sourceDocument,
  children,
  ...props
}: PropsWithChildren<
  {
    countryConfig: CountryConfig;
    id: string;
    sourceDocument?: string;
  } & ComponentProps<"a">
>) => {
  const externalUrl =
    externalDonationUrl(countryConfig.id, id) ??
    (sourceDocument
      ? sourceDocumentRef(countryConfig.id, sourceDocument)?.url
      : undefined);

  if (!externalUrl) return null;

  return (
    <a
      {...props}
      href={externalUrl}
      rel="nofollow noopener noreferrer"
      target="_blank"
    >
      {children}
    </a>
  );
};
