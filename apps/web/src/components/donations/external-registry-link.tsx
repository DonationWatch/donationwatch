import type { AddressCountryCode } from "@donationwatch/core/types/country";
import type { ComponentProps, PropsWithChildren } from "react";

const externalRegistryUrls: Partial<
  Record<AddressCountryCode, (registrationNumber: string) => string>
> = {
  UK: (registrationNumber: string) =>
    `https://find-and-update.company-information.service.gov.uk/company/${registrationNumber}`,
  BE: (registrationNumber: string) =>
    `https://kbopub.economie.fgov.be/kbopub/toonondernemingps.html?ondernemingsnummer=${registrationNumber}`,
  BG: (registrationNumber: string) =>
    `https://portal.registryagency.bg/CR/en/Reports/ActiveConditionTabResult?uic=${registrationNumber}`,
  CZ: (registrationNumber: string) =>
    `https://ares.gov.cz/ekonomicke-subjekty/ros/${registrationNumber}`,
  EE: (registrationNumber: string) =>
    `https://ariregister.rik.ee/eng/company/${registrationNumber}`,
  FI: (registrationNumber: string) =>
    `https://tietopalvelu.ytj.fi/yritys/${registrationNumber}`,
  FR: (registrationNumber: string) =>
    `https://annuaire-entreprises.data.gouv.fr/entreprise/${registrationNumber}`,
  // the public search of the Register of Legal Entities; it also finds the
  // 7-digit codes issued before 2004
  LT: (registrationNumber: string) =>
    `https://www.registrucentras.lt/jar/p/dok.php?kod=${registrationNumber}`,
  LU: (registrationNumber: string) =>
    `https://www.lbr.lu/mjrcs-web-front/consult-company/${registrationNumber}`,
  LV: (registrationNumber: string) =>
    `https://info.ur.gov.lv/?#/legal-entity/${registrationNumber}`,
  // the search by number, as `/fts/company/<number>` is for companies only and
  // donors are also small businesses
  TW: (registrationNumber: string) =>
    `https://findbiz.nat.gov.tw/fts/query/QueryBar/queryInit.do?banNo=${registrationNumber}`,
};

export const ExternalRegistryLink = ({
  country,
  registrationNumber,
  children,
  ...props
}: PropsWithChildren<
  {
    country: AddressCountryCode;
    registrationNumber: string;
  } & ComponentProps<"a">
>) => {
  const externalUrl = externalRegistryUrls[country]?.(registrationNumber);

  if (!externalUrl) {
    return <span>{registrationNumber}</span>;
  }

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
