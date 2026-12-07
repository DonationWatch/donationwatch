import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { ComponentProps, PropsWithChildren } from "react";

import { externalDonationUrl } from "@/utils/external-donation-url";

export const ExternalDonationLink = ({
  countryConfig,
  id,
  children,
  ...props
}: PropsWithChildren<
  {
    countryConfig: CountryConfig;
    id: string;
  } & ComponentProps<"a">
>) => {
  const externalUrl = externalDonationUrl(countryConfig.id, id);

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
