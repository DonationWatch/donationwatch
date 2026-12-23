import type { SourceReuse, SourceTerms } from "../types/country-config";

import { TrackedCountry } from "../types/country";
import {
  DATA_LICENSE,
  DATA_LICENSE_SHARE_ALIKE,
  DATA_LICENSE_SHARE_ALIKE_URL,
  DATA_LICENSE_URL,
  PROD_URL,
  SITE_NAME,
} from "./config";
import { COUNTRY_CONFIG } from "./country-config";

// The terms each official source publishes its data under, kept apart from
// `COUNTRY_CONFIG` so the generated web config does not carry them. Findings
// and links: https://github.com/makepanic/powered-by/issues/433
export const SOURCE_TERMS: Record<TrackedCountry, SourceTerms> = {
  // DIP clauses 4b-4d also ask for "BT-Drs. <Nr.>" per reproduced record,
  // added from `DonationField.SourceDocument`
  [TrackedCountry.germany]: {
    reuse: "attribution",
    terms: {
      name: "Nutzungsbedingungen DIP",
      url: "https://dip.bundestag.de/documents/nutzungsbedingungen_dip.pdf",
    },
    attribution:
      "Quelle: Deutscher Bundestag/Bundesrat – DIP (kostenfrei abrufbar unter https://dip.bundestag.de). Die Daten wurden von DonationWatch verändert.",
  },
  [TrackedCountry.austria]: {
    reuse: "open",
    terms: {
      name: "Gebührenfreie Weiterverwendung (Impressum)",
      url: "https://www.rechnungshof.gv.at/rh/home/service/Impressum.de.html",
    },
  },
  [TrackedCountry.switzerland]: {
    reuse: "open",
    terms: {
      name: "opendata.swiss: Open use",
      url: "https://opendata.swiss/de/dataset/politikfinanzierung",
    },
  },
  [TrackedCountry.netherlands]: {
    reuse: "open",
    terms: {
      name: "CC0 1.0",
      url: "https://www.rijksoverheid.nl/service/copyright",
    },
  },
  // covers the JSON API the loader reads
  [TrackedCountry.estonia]: {
    reuse: "share-alike",
    terms: {
      name: "CC BY-SA 3.0",
      url: "https://www.erjk.ee/en/open-data",
    },
    attribution:
      "Erakondade Rahastamise Järelevalve Komisjon (ERJK), open data API, CC BY-SA 3.0 (https://www.erjk.ee/en/open-data). Transformed by DonationWatch.",
  },
  // statutory default, not confirmed by the office
  [TrackedCountry.czechrepublic]: {
    reuse: "open",
    terms: {
      name: "Standardní podmínky užití (zákon č. 106/1999 Sb., § 4b)",
    },
  },
  [TrackedCountry.latvia]: {
    reuse: "open",
    terms: {
      name: "CC0 1.0",
      url: "https://data.gov.lv/dati/lv/dataset/politisko-partiju-to-apvienibu-sanemtie-davinajumi-ziedojumi-biedru-naudas-un-iestasanas-naudas",
    },
  },
  // commercial exploitation needs the APPF's written authorisation
  [TrackedCountry.europeanunion]: {
    reuse: "restricted",
    terms: {
      name: "APPF Decision 2020/C 258/02, Art. 9(1)",
      url: "http://publications.europa.eu/resource/oj/JOC_2020_258_R_0002",
    },
    attribution:
      "Source: Authority for European Political Parties and European Political Foundations (APPF), https://www.appf.europa.eu/en/donations-and-contributions",
  },
  // from the Commission's 2018 copyright page, the current site has none
  [TrackedCountry.unitedkingdom]: {
    reuse: "attribution",
    terms: {
      name: "Open Government Licence v3.0",
      url: "https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/",
    },
    attribution:
      "Electoral Commission, political finance register (https://search.electoralcommission.org.uk/). Contains public sector information licensed under the Open Government Licence v3.0.",
    attributionDate: "Accessed {date}.",
  },
  [TrackedCountry.australia]: {
    reuse: "attribution",
    terms: {
      name: "CC BY 4.0",
      url: "https://www.aec.gov.au/footer/Copyright.htm",
    },
    attribution:
      "© Commonwealth of Australia (Australian Electoral Commission), CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).",
  },
  // CINS gave DonationWatch permission, it does not extend to third parties
  [TrackedCountry.serbia]: {
    reuse: "restricted",
    terms: {
      name: "All rights reserved, used with permission of CINS",
      url: "https://www.cins.rs/en/terms-of-use/",
    },
    attribution:
      "Informacije su preuzete od Centra za istraživačko novinarstvo Srbije (CINS), https://www.cins.rs/baze-podataka/stranacka-kasa-2024/pretrazi-bazu/",
  },
  // statutory default (ZPPI Art. 27, 31), not confirmed by DIP
  [TrackedCountry.croatia]: {
    reuse: "attribution",
    terms: {
      name: "Otvorena dozvola",
      url: "https://narodne-novine.nn.hr/clanci/sluzbeni/2017_07_67_1577.html",
    },
    attribution:
      "Sadrži informacije tijela javne vlasti u skladu s Otvorenom dozvolom (https://narodne-novine.nn.hr/clanci/sluzbeni/2017_07_67_1577.html). Izvor: Državno izborno povjerenstvo (https://www.izbori.hr/site/nadzor-financiranja/redovito-financiranje/financijska-izvjesca-subjekata-nad-kojima-se-provodi-redoviti-nadzor-financiranja/1996). Podatke je izmijenio DonationWatch.",
    attributionDate: "Pristupljeno {date}.",
  },
  // the downloaded file is OGL-listed, the elections.ca site terms are
  // non-commercial
  [TrackedCountry.canada]: {
    reuse: "attribution",
    terms: {
      name: "Open Government Licence – Canada",
      url: "https://open.canada.ca/data/en/dataset/6495ea57-3824-48f0-a2b2-88477122a286",
    },
    attribution:
      "Contains information licensed under the Open Government Licence – Canada.",
  },
  // no terms on monitoring.sao.ge, only "all rights reserved" footers
  [TrackedCountry.georgia]: {
    reuse: "unverified",
    attribution: "Source: State Audit Office of Georgia (monitoring.sao.ge)",
  },
  // no licence published, offentleglova §7 allows use for any purpose
  [TrackedCountry.norway]: {
    reuse: "unverified",
    attribution: "Kilde: partifinansiering.no (KDD; data innsamlet av SSB)",
  },
  [TrackedCountry.ukraine]: {
    reuse: "attribution",
    terms: {
      name: "CC BY 4.0",
      url: "https://politdata.nazk.gov.ua/",
    },
    attribution:
      "Національне агентство з питань запобігання корупції (НАЗК), POLITDATA (https://politdata.nazk.gov.ua/), CC BY 4.0",
  },
  // Etalab asks for the date of the last update; ours is the date we last
  // loaded the data, not the CNCCFP's own update date
  [TrackedCountry.france]: {
    reuse: "attribution",
    terms: {
      name: "Licence Ouverte 2.0 (Etalab)",
      url: "https://www.data.gouv.fr/datasets/comptes-des-partis-et-groupements-politiques",
    },
    attribution:
      "Source : CNCCFP, Comptes des partis et groupements politiques (https://www.data.gouv.fr/datasets/comptes-des-partis-et-groupements-politiques), Licence Ouverte 2.0.",
    attributionDate: "Données consultées le {date}.",
  },
  // no licence published, Lag 2022:818 defines reuse for any purpose
  [TrackedCountry.sweden]: {
    reuse: "unverified",
  },
  // no licence on the datasets page; the site notice
  // (https://www.vaalirahoitusvalvonta.fi/fi/index/yhteystiedot/ja-muuta-tietoa-palvelusta.html)
  // covers text ("kunhan lähde mainitaan"), not explicitly the CSV files
  [TrackedCountry.finland]: {
    reuse: "unverified",
    attribution:
      "Lähde: Valtiontalouden tarkastusvirasto (VTV), vaalirahoitusvalvonta.fi",
  },
  // commercial use needs the IEC's prior written consent
  [TrackedCountry.southafrica]: {
    reuse: "restricted",
    terms: {
      name: "IEC Copyright Notice",
      url: "https://www.elections.org.za/pw/Copyright-Notice",
    },
  },
  // the restriction covers individual contributors, not committees
  [TrackedCountry.unitedstates]: {
    reuse: "restricted",
    terms: {
      name: "Public domain, with 52 U.S.C. § 30111(a)(4)",
      url: "https://www.law.cornell.edu/uscode/text/52/30111",
    },
    attribution:
      "Source: Federal Election Commission. Information on individual contributors may not be sold or used for soliciting contributions or for commercial purposes (52 U.S.C. § 30111(a)(4)).",
  },
  [TrackedCountry.brazil]: {
    reuse: "attribution",
    terms: {
      name: "Creative Commons Attribution",
      url: "https://dadosabertos.tse.jus.br/",
    },
    attribution:
      "Tribunal Superior Eleitoral (TSE), Portal de Dados Abertos (https://dadosabertos.tse.jus.br/), CC BY",
  },
  // non-commercial use only, unchanged and with the source named; derived
  // works need the Camera's prior written authorisation. The notice is the
  // one of camera.it, the register's own portal publishes none
  [TrackedCountry.italy]: {
    reuse: "restricted",
    terms: {
      name: "Avviso legale (CC BY-NC-ND 4.0)",
      url: "https://comunicazione.camera.it/policy/avvisolegale",
    },
    attribution: "Fonte: Camera dei deputati, parlamento18.camera.it",
  },
  // the licence's own compatibility clause (4.2) accepts CC BY 4.0 reuse;
  // the credit line follows its "顯名聲明" annex (agency, year, dataset name),
  // without which the licence counts as never granted (3.2).
  // ardata.cy.gov.tw itself shows a notice against profit-making and credit
  // investigation use, like the one applicants sign under Art. 3 of
  // https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=A0020139. We rely on
  // data.gov.tw, where the Control Yuan releases the same download URLs under
  // this licence for every year we load: datasets 128917 (2018), 130206,
  // 145322, 157117, 165384, 169914, 175227 and 178960 (2025). Check that a new
  // year is listed there too
  [TrackedCountry.taiwan]: {
    reuse: "attribution",
    terms: {
      name: "Open Government Data License, version 1.0",
      url: "https://data.gov.tw/license",
    },
    attribution:
      "監察院 2018年 (107年度) 起各年度 政黨政治獻金會計報告書 (https://ardata.cy.gov.tw/). 此開放資料依政府資料開放授權條款 (Open Government Data License) 進行公眾釋出，使用者於遵守本條款各項規定之前提下，得利用之。政府資料開放授權條款：https://data.gov.tw/license. Transformed by DonationWatch.",
    attributionDate: "Data as of {date}.",
  },
  // no reuse terms found on vrk.lt yet
  [TrackedCountry.lithuania]: {
    reuse: "unverified",
    attribution:
      "Vyriausioji rinkimų komisija (VRK), political campaign finance accounting data (https://www.rinkejopuslapis.lt/ataskaitu-formavimas).",
  },
};

export interface DataLicense {
  name: string;
  url: string;
}

export interface SourceNotice {
  license: DataLicense;
  attribution: string;
  source: {
    name: string;
    url: string;
    reuse: SourceReuse;
    terms?: SourceTerms["terms"];
  };
}

/** The terms the country's official source publishes its data under. */
export const sourceTermsFor = (country: TrackedCountry): SourceTerms =>
  SOURCE_TERMS[country];

/**
 * The licence of DonationWatch's records for a country: CC BY 4.0, except
 * where a share-alike source licence requires its own.
 *
 * It licenses only what DonationWatch adds (normalization, IDs, compilation).
 * The source's records stay under `sourceTermsFor(country)`, which matters
 * when `reuse` is `restricted` or `unverified`.
 */
export const dataLicenseFor = (country: TrackedCountry): DataLicense =>
  sourceTermsFor(country).reuse === "share-alike"
    ? { name: DATA_LICENSE_SHARE_ALIKE, url: DATA_LICENSE_SHARE_ALIKE_URL }
    : { name: DATA_LICENSE, url: DATA_LICENSE_URL };

/**
 * Ready-to-use credit line: DonationWatch under its licence, followed by the
 * credit the source requires.
 *
 * @param dataDate ISO date of the country's last data update, for sources
 *   that ask for one
 * @param sourceDocument the official document that lists the donation
 *   (e.g. "BT-Drs. 20/14692"), for a single-donation credit
 */
export const dataAttributionFor = (
  country: TrackedCountry,
  {
    dataDate,
    sourceDocument,
  }: { dataDate?: string; sourceDocument?: string } = {},
): string => {
  const { source } = COUNTRY_CONFIG[country];
  const { attribution, attributionDate } = sourceTermsFor(country);
  const own = `${SITE_NAME} (${new URL(PROD_URL).host}), ${dataLicenseFor(country).name}`;
  if (!attribution) return `${own}, based on ${source.name}`;

  return [
    `${own}.`,
    attribution,
    sourceDocument ? `${sourceDocument}.` : undefined,
    attributionDate && dataDate
      ? attributionDate.replace("{date}", dataDate)
      : undefined,
  ]
    .filter((part) => part !== undefined)
    .join(" ");
};

/**
 * Combined licence, credit line, and source terms that travel with exports
 * and single-donation JSON records.
 */
export const sourceNoticeFor = (
  country: TrackedCountry,
  {
    dataDate,
    sourceDocument,
    source = COUNTRY_CONFIG[country].source,
  }: {
    dataDate?: string;
    sourceDocument?: string;
    source?: { name: string; url: string };
  } = {},
): SourceNotice => {
  const { reuse, terms } = sourceTermsFor(country);
  return {
    license: dataLicenseFor(country),
    attribution: dataAttributionFor(country, { dataDate, sourceDocument }),
    source: { ...source, reuse, terms },
  };
};
