import type { CountrySourceConfig } from "../types/country-config";

import { TrackedCountry, type TrackedCountryCode } from "../types/country";
import { Features } from "./features";

// This is the static config of each country.
// During build in the data-loader it'll be joined with years and parties to be usable in the next app.
export const COUNTRY_CONFIG: Record<TrackedCountry, CountrySourceConfig> = {
  [TrackedCountry.germany]: {
    id: TrackedCountry.germany,
    minYear: "2010",
    // The annual donor lists of the Rechenschaftsberichte (pdf-extractor) reach 2024;
    // later years have only the dated notices above 35,000 € until the reports are out.
    preliminaryDataSince: "2025",
    legislativeYears: [
      ["2010", "2011", "2012", "2013"],
      ["2014", "2015", "2016", "2017"],
      ["2018", "2019", "2020", "2021"],
      ["2022", "2023", "2024", "2025"],
      ["2026", "2027", "2028", "2029"],
    ],
    features:
      Features.Origin |
      Features.Date |
      Features.Donors |
      Features.DonorInterests |
      Features.ElectionResults |
      Features.DonationType,
    // § 25 Abs. 3 PartG: the annual donor lists name every donor above 10,000 € a year.
    minPublicDonationAmount: 10_000,
    // The annual lists name many small parties with one or two donors; skip parties
    // with fewer than 10 donations unless they received at least 150,000 €
    knownPartyRequirements: {
      count: 10,
      sum: 150_000,
    },
    currency: "EUR",
    source: {
      name: "Deutscher Bundestag",
      url: "https://www.bundestag.de/parlament/praesidium/parteienfinanzierung/fundstellen50000/",
    },
    code: "DE",
    wikiCountry: "de",
    markers: {
      label: "Bundestagswahl",
      dates: ["2013-09-22", "2017-09-24", "2021-09-26", "2025-02-23"],
    },
    states: [
      "BW",
      "BY",
      "BE",
      "BB",
      "HB",
      "HH",
      "HE",
      "MV",
      "NI",
      "NW",
      "RP",
      "SL",
      "SN",
      "ST",
      "SH",
      "TH",
    ],
    projection: {
      phi1: 48,
      phi2: 54,
      phi0: 51,
      lambda0: 10,
    },
  },
  [TrackedCountry.austria]: {
    id: TrackedCountry.austria,
    minYear: "2012",
    preliminaryDataSince: "2025",
    legislativeYears: [
      ["2014", "2015", "2016", "2017"],
      ["2018", "2019"],
      ["2020", "2021", "2022", "2023", "2024"],
      ["2025", "2026", "2027", "2028", "2029"],
    ],
    features: Features.Origin | Features.Date | Features.Donors,
    minPublicDonationAmount: 540,
    currency: "EUR",
    updateCadence: "quarterly",
    source: {
      name: "Rechnungshof Österreich",
      url: "https://www.rechnungshof.gv.at/Parteispenden",
    },
    code: "AT",
    wikiCountry: "de",
    markers: {
      label: "Nationalratswahlen",
      dates: ["2013-09-29", "2017-08-15", "2019-09-29", "2024-09-29"],
    },
    states: ["1", "2", "3", "4", "5", "6", "7", "8", "9"],
    projection: {
      phi1: 49,
      phi2: 46,
      phi0: 47.5,
      lambda0: 13.3333333333333,
    },
    receiverFilters: [
      "^Personenkomitee",
      "^Verein Dialog Lebenswertes Altaussee",
      "^Liste Madeleine Petrovic",
    ],
  },
  [TrackedCountry.switzerland]: {
    id: TrackedCountry.switzerland,
    minYear: "2023",
    legislativeYears: [
      ["2020", "2021", "2022", "2023"],
      ["2024", "2025", "2026", "2027"],
    ],
    features: Features.Date | Features.Donors,
    minPublicDonationAmount: 5_000,
    currency: "CHF",
    source: {
      name: "Eidgenössische Finanzkontrolle",
      url: "https://politikfinanzierung.efk.admin.ch/app/de/exports/elections",
    },
    code: "CH",
    wikiCountry: "de",
    markers: {
      label: "Nationalratswahlen",
      dates: ["2023-10-22"],
    },
    states: [],
  },
  [TrackedCountry.netherlands]: {
    id: TrackedCountry.netherlands,
    minYear: "2022",
    preliminaryDataSince: "2025",
    legislativeYears: [
      ["2022", "2023"],
      ["2024", "2025"],
      ["2026", "2027", "2028", "2029", "2030"],
    ],
    features: Features.Donors,
    minPublicDonationAmount: 1_000,
    currency: "EUR",
    source: {
      name: "Rijksoverheid",
      url: "https://www.rijksoverheid.nl/documenten?q=giften+aan+politieke+partijen",
    },
    code: "NL",
    wikiCountry: "en",
    markers: {
      label: "Tweede Kamerverkiezingen",
      dates: ["2023-11-22", "2025-10-29"],
    },
    states: [],
  },
  [TrackedCountry.estonia]: {
    id: TrackedCountry.estonia,
    minYear: "2014",
    preliminaryDataSince: "2025",
    legislativeYears: [
      ["2012", "2013", "2014", "2015"],
      ["2016", "2017", "2018", "2019"],
      ["2020", "2021", "2022", "2023"],
      ["2024", "2025", "2026", "2027"],
    ],
    features: Features.Date | Features.Donors,
    minPublicDonationAmount: 1,
    currency: "EUR",
    updateCadence: "quarterly",
    source: {
      name: "ERJK",
      url: "https://www.erjk.ee/en",
    },
    code: "EE",
    wikiCountry: "en",
    markers: {
      label: "Riigikogu valimised",
      dates: ["2015-03-01", "2019-03-03", "2023-03-05", "2027-03-07"],
    },
    states: [],
  },
  [TrackedCountry.czechrepublic]: {
    id: TrackedCountry.czechrepublic,
    minYear: "2018",
    preliminaryDataSince: "2024",
    legislativeYears: [
      ["2018", "2019", "2020", "2021"],
      ["2022", "2023", "2024", "2025"],
      ["2026", "2027", "2028", "2029"],
    ],
    features:
      Features.Date |
      Features.Donors |
      Features.DonorType |
      Features.DonorRegistrationNumber,
    minPublicDonationAmount: 25, // approx 1 eur
    currency: "CZK",
    updateCadence: "annual",
    source: {
      name: "ÚDHPSH",
      url: "https://www.udhpsh.cz/vyrocni-financni-zpravy-stran-a-hnuti",
    },
    code: "CZ",
    wikiCountry: "en",
    markers: {
      label: "Volby do PS PČR",
      dates: ["2021-10-09", "2025-09-27"],
    },
    states: [],
    // parties less than 100 donations or 1mio CZK are skipped
    knownPartyRequirements: {
      sum: 1_000_000,
      count: 100,
    },
  },
  [TrackedCountry.latvia]: {
    id: TrackedCountry.latvia,
    minYear: "2015",
    preliminaryDataSince: "2026",
    legislativeYears: [
      ["2015", "2016", "2017", "2018"],
      ["2019", "2020", "2021", "2022"],
      ["2023", "2024", "2025", "2026"],
    ],
    features:
      Features.Date |
      Features.Donors |
      Features.ExternalDonationIds |
      Features.DonationType,
    minPublicDonationAmount: 1.0,
    currency: "EUR",
    source: {
      name: "KNAB",
      url: "https://info.knab.gov.lv/lv/db",
    },
    code: "LV",
    wikiCountry: "en",
    markers: {
      label: "Saeimas vēlēšanas",
      dates: ["2018-10-06", "2022-10-01", "2026-10-03"],
    },
    states: [],
    knownPartyRequirements: {
      count: 100,
      sum: 25_000,
    },
  },
  [TrackedCountry.europeanunion]: {
    id: TrackedCountry.europeanunion,
    minYear: "2018",
    preliminaryDataSince: "2025",
    legislativeYears: [
      ["2018", "2019"],
      ["2020", "2021", "2022", "2023", "2024"],
      ["2025", "2026", "2027", "2028", "2029"],
    ],
    features:
      Features.Origin | Features.Donors | Features.DonorRegistrationNumber,
    minPublicDonationAmount: 1,
    currency: "EUR",
    source: {
      name: "APPF",
      url: "https://www.appf.europa.eu/en/donations-and-contributions",
    },
    code: "EU",
    wikiCountry: "en",
    markers: {
      label: "Elections to the European Parliament",
      dates: ["2019-05-26", "2024-06-09"],
    },
    states: [
      "AT",
      "BE",
      "BG",
      "HR",
      "CY",
      "CZ",
      "DK",
      "EE",
      "FI",
      "FR",
      "DE",
      "GR",
      "HU",
      "IE",
      "IT",
      "LV",
      "LT",
      "LU",
      "MT",
      "NL",
      "PL",
      "PT",
      "RO",
      "SK",
      "SI",
      "ES",
      "SE",
    ],
    projection: {
      phi1: 35,
      phi2: 65,
      phi0: 52,
      lambda0: 10,
    },
  },
  [TrackedCountry.unitedkingdom]: {
    id: TrackedCountry.unitedkingdom,
    minYear: "2010",
    preliminaryDataSince: "2026",
    legislativeYears: [
      ["2011", "2012", "2013", "2014", "2015"],
      ["2016", "2017"],
      ["2018", "2019"],
      ["2020", "2021", "2022", "2023", "2024"],
      ["2025", "2026", "2027", "2028", "2029"],
    ],
    features:
      Features.Date |
      Features.Donors |
      Features.DonorType |
      Features.ExternalDonationIds |
      Features.DonationType |
      Features.DonorRegistrationNumber |
      Features.DonorInterests |
      Features.ElectionResults,
    minPublicDonationAmount: 1000,
    knownPartyRequirements: {
      sum: 10_000,
      count: -1,
    },
    currency: "GBP",
    updateCadence: "quarterly",
    wikiCountry: "en",
    source: {
      name: "Electoral Commission",
      url: "https://search.electoralcommission.org.uk/",
    },
    code: "UK",
    markers: {
      label: "General Election",
      dates: [
        "2010-05-06",
        "2015-05-07",
        "2017-06-08",
        "2019-12-12",
        "2024-07-04",
      ],
    },
    states: [],
  },
  [TrackedCountry.australia]: {
    id: TrackedCountry.australia,
    minYear: "2014",
    preliminaryDataSince: "2025",
    legislativeYears: [
      ["2014", "2015", "2016"],
      ["2017", "2018", "2019"],
      ["2020", "2021", "2022"],
      ["2023", "2024", "2025"],
      ["2026", "2027", "2028"],
    ],
    features:
      Features.Date |
      Features.Donors |
      Features.DonorType |
      Features.DonorInterests,
    minPublicDonationAmount: 1,
    currency: "AUD",
    updateCadence: "annual",
    source: {
      name: "AEC",
      url: "https://transparency.aec.gov.au/Download",
    },
    code: "AU",
    wikiCountry: "en",
    markers: {
      label: "Federal election",
      dates: ["2016-07-02", "2019-05-18", "2022-05-21", "2025-05-03"],
    },
    states: [],
    donorFilters: [
      ".*electoral commission.*",
      ".*commonwealth of australia.*",
      ".*tax(?:ation)? office.*",
      "^ato$",
      "^department of .*",
      "^aec$",
      "labor (?:holdings|services)",
      ".*federal secretariat$",

      // party names
      ".*liberal party.*",
      ".*labor party.*",
      ".*national party.*",
      ".*liberal democratic party.*",
      ".*australian greens.*",
      ".* greens$",
      "^country labor party.*",
      "^australian labor party.*",
      ".*legislative assembly.*",
      ".*branch alp$",
      ".*labor party$",
      "^the nationals$",
      "^LNP Nominees.*",
      "^alp .*",
      "^liberal national party",
      "john mcewen house",
      "cormack foundation",
    ],
    knownPartyRequirements: {
      sum: 15_000,
      count: -1,
    },
  },
  [TrackedCountry.serbia]: {
    id: TrackedCountry.serbia,
    minYear: "2015",
    preliminaryDataSince: "2023",
    legislativeYears: [
      ["2017", "2018", "2019", "2020", "2021", "2022"],
      ["2023"],
      ["2024", "2025", "2026", "2027"],
    ],
    features: Features.Donors,
    minPublicDonationAmount: 400,
    currency: "RSD",
    source: {
      name: "CINS",
      url: "https://www.cins.rs/baze-podataka/stranacka-kasa-2024/pretrazi-bazu/",
    },
    code: "RS",
    wikiCountry: "en",
    markers: {
      label: "Parlamentarni izbori",
      dates: ["2016-04-24", "2020-06-01", "2022-04-03", "2023-12-17"],
    },
    states: [],
    receiverFilters: [
      "^Vuk Jeremić, grupa građana",
      "^Dragan Đilas, grupa građana \\(Beograd\\)",
    ],
  },
  [TrackedCountry.croatia]: {
    id: TrackedCountry.croatia,
    minYear: "2019",
    preliminaryDataSince: "2025",
    features: Features.Date | Features.Donors,
    minPublicDonationAmount: 1,
    currency: "EUR",
    source: {
      name: "Državno izborno povjerenstvo",
      url: "https://www.izbori.hr/site/nadzor-financiranja/redovito-financiranje/financijska-izvjesca-subjekata-nad-kojima-se-provodi-redoviti-nadzor-financiranja/1996",
    },
    legislativeYears: [
      ["2017", "2018", "2019", "2020"],
      ["2021", "2022", "2023", "2024"],
      ["2025", "2026", "2027", "2028"],
    ],
    code: "HR",
    wikiCountry: "en",
    markers: {
      label: "Parlamentarni izbori",
      dates: ["2016-09-11", "2020-07-05", "2024-04-17", "2028-04-30"],
    },
    states: [],
    knownPartyRequirements: {
      sum: 10_000,
      count: 100,
    },
  },
  [TrackedCountry.canada]: {
    id: TrackedCountry.canada,
    minYear: "2015",
    preliminaryDataSince: "2025",
    legislativeYears: [
      ["2016", "2017", "2018", "2019"],
      ["2020", "2021"],
      ["2022", "2023", "2024", "2025"],
      ["2026", "2027", "2028", "2029"],
    ],
    features: Features.Origin | Features.Date | Features.Donors,
    minPublicDonationAmount: 500,
    currency: "CAD",
    source: {
      name: "Elections Canada",
      url: "https://www.elections.ca/",
    },
    code: "CA",
    wikiCountry: "en",
    markers: {
      label: "Federal election",
      dates: [
        "2015-10-19",
        "2019-10-21",
        "2021-09-20",
        "2025-04-28",
        "2029-10-15",
      ],
    },
    states: [
      "ON",
      "QC",
      "NS",
      "NB",
      "MB",
      "BC",
      "PE",
      "SK",
      "AB",
      "NL",
      "NT",
      "YT",
      "NU",
    ],
    knownPartyRequirements: {
      sum: 10_000,
      count: 10,
    },
    projection: {
      phi1: 49,
      phi2: 77,
      phi0: 49,
      lambda0: -95,
    },
  },
  [TrackedCountry.georgia]: {
    id: TrackedCountry.georgia,
    minYear: "2011",
    preliminaryDataSince: "2026",
    features: Features.Date | Features.Donors | Features.DonorType,
    minPublicDonationAmount: 1,
    currency: "GEL",
    source: {
      name: "სახელმწიფო აუდიტის სამსახური",
      url: "https://sao.ge/",
    },
    legislativeYears: [
      ["2013", "2014", "2015", "2016"],
      ["2017", "2018", "2019", "2020"],
      ["2021", "2022", "2023", "2024"],
      ["2025", "2026", "2027", "2028"],
    ],
    code: "GE",
    wikiCountry: "en",
    markers: {
      label: "საპარლამენტო არჩევნები",
      dates: [
        "2012-10-01",
        "2016-10-08",
        "2020-10-31",
        "2024-10-26",
        "2028-10-28",
      ],
    },
    states: [],
    knownPartyRequirements: {
      sum: 50_000,
      count: 100,
    },
  },
  [TrackedCountry.norway]: {
    id: TrackedCountry.norway,
    minYear: "2014",
    preliminaryDataSince: "2024",
    features: Features.Donors,
    minPublicDonationAmount: 500,
    currency: "NOK",
    updateCadence: "annual",
    source: {
      name: "Partifinansiering.no",
      url: "https://www.partifinansiering.no/en/annual-donations/",
    },
    legislativeYears: [
      ["2014", "2015", "2016", "2017"],
      ["2018", "2019", "2020", "2021"],
      ["2022", "2023", "2024", "2025"],
      ["2026", "2027", "2028", "2029"],
    ],
    code: "NO",
    wikiCountry: "en",
    markers: {
      label: "Stortingsvalg",
      dates: ["2013-09-09", "2017-09-11", "2021-09-13", "2025-09-08"],
    },
    states: [],
  },
  [TrackedCountry.ukraine]: {
    id: TrackedCountry.ukraine,
    minYear: "2020",
    preliminaryDataSince: "2021",
    features: Features.Date | Features.Donors,
    minPublicDonationAmount: 10,
    currency: "UAH",
    source: {
      name: "Національне агентство з питань запобігання корупції",
      url: "https://politdata.nazk.gov.ua/",
    },
    legislativeYears: undefined,
    code: "UA",
    wikiCountry: "en",
    markers: {
      label: "Президентські вибори",
      dates: [],
    },
    states: [],
    knownPartyRequirements: {
      sum: 100_000,
      count: -1,
    },
  },
  [TrackedCountry.france]: {
    id: TrackedCountry.france,
    minYear: "2010",
    preliminaryDataSince: "2024",
    features: Features.None,
    minPublicDonationAmount: 7500,
    currency: "EUR",
    source: {
      name: "Commission Nationale des Comptes de Campagne et des Financements Politiques (CNCCFP)",
      url: "https://www.data.gouv.fr/datasets/comptes-des-partis-et-groupements-politiques",
    },
    legislativeYears: [
      ["2008", "2009", "2010", "2011", "2012"],
      ["2013", "2014", "2015", "2016", "2017"],
      ["2018", "2019", "2020", "2021", "2022"],
      ["2023", "2024", "2025", "2026", "2027"],
    ],
    code: "FR",
    wikiCountry: "en",
    markers: {
      label: "Élection présidentielle française",
      dates: [
        "2012-04-22", // 1st round 2012
        "2012-05-06", // 2nd round 2012
        "2017-04-23", // 1st round 2017
        "2017-05-07", // 2nd round 2017
        "2022-04-10", // 1st round 2022
        "2022-04-24", // 2nd round 2022
        // Set by the government on 2026-07-01. The decree that confirms them is due by 2027-02-07.
        "2027-04-18", // 1st round 2027
        "2027-05-02", // 2nd round 2027
      ],
    },
    knownPartyRequirements: {
      sum: 800_000,
      count: -1,
    },
    states: [],
  },
  [TrackedCountry.sweden]: {
    id: TrackedCountry.sweden,
    minYear: "2018",
    preliminaryDataSince: "2024",
    features: Features.None,
    minPublicDonationAmount: 1,
    currency: "SEK",
    source: {
      name: "Kammarkollegiet",
      url: "https://www.kammarkollegiet.se/vara-tjanster/insyn-i-partiers-finansiering/hitta-statistik-pa-redovisade-intakter/intaktsredovisningar-politiska-aktorer-2018-och-framat",
    },
    legislativeYears: [
      ["2019", "2020", "2021", "2022"],
      ["2023", "2024", "2025", "2026"],
    ],
    code: "SE",
    wikiCountry: "en",
    markers: {
      label: "Allmänna val",
      dates: ["2018-09-09", "2022-09-11", "2026-09-13"],
    },
    states: [],
  },
  [TrackedCountry.finland]: {
    id: TrackedCountry.finland,
    minYear: "2011",
    preliminaryDataSince: "2026",
    features:
      Features.Date |
      Features.Donors |
      Features.DonorType |
      Features.DonationType |
      Features.DonorRegistrationNumber,
    // The legal threshold is cumulative per donor and calendar year
    // (EUR 1,500, EUR 2,000 from July 2025), so one row can be a smaller instalment.
    minPublicDonationAmount: 1,
    currency: "EUR",
    source: {
      name: "Valtiontalouden tarkastusvirasto (VTV)",
      url: "https://www.vaalirahoitusvalvonta.fi/fi/index/puoluerahoitus/haetietoailmoituksista/tietoaineistot.html",
    },
    legislativeYears: [
      ["2011", "2012", "2013", "2014"],
      ["2015", "2016", "2017", "2018"],
      ["2019", "2020", "2021", "2022"],
      ["2023", "2024", "2025", "2026"],
    ],
    // The source lists every local association as its own recipient. Parties
    // without an entry in the loader stay out until they pass this sum.
    knownPartyRequirements: { count: -1, sum: 40_000 },
    code: "FI",
    wikiCountry: "en",
    markers: {
      label: "Eduskuntavaalit",
      dates: ["2011-04-17", "2015-04-19", "2019-04-14", "2023-04-02"],
    },
    states: [],
  },
  [TrackedCountry.southafrica]: {
    id: TrackedCountry.southafrica,
    minYear: "2021",
    preliminaryDataSince: "2025",
    features: Features.Date | Features.Donors | Features.DonationType,
    minPublicDonationAmount: 100_000,
    currency: "ZAR",
    legislativeYears: [
      ["2020", "2021", "2022", "2023", "2024"],
      ["2025", "2026", "2027", "2028", "2029"],
    ],
    code: "ZA",
    wikiCountry: "en",
    source: {
      name: "Electoral Commission of South Africa (IEC)",
      url: "https://results.elections.org.za/home/downloads/party-funding-reports",
    },
    markers: {
      label: "South African general election ",
      dates: ["2024-05-29", "2019-05-08"],
    },
    states: [],
  },
  [TrackedCountry.unitedstates]: {
    id: TrackedCountry.unitedstates,
    minYear: "2016",
    preliminaryDataSince: "2026",
    features:
      Features.Date | Features.Origin | Features.Donors | Features.DonorType,
    minPublicDonationAmount: 10_000,
    currency: "USD",
    legislativeYears: [
      ["2013", "2014", "2015", "2016"],
      ["2017", "2018", "2019", "2020"],
      ["2021", "2022", "2023", "2024"],
      ["2025", "2026", "2027", "2028"],
    ],
    code: "US",
    wikiCountry: "en",
    source: {
      name: "Federal Election Commission (FEC)",
      url: "https://www.fec.gov/",
    },
    markers: {
      label: "Presidential election",
      dates: ["2016-11-08", "2020-11-03", "2024-11-05", "2028-11-07"],
    },
    projection: {
      phi1: 30, // Southern standard parallel (cuts across Gulf coast / north of Hawaii)
      phi2: 60, // Northern standard parallel (cuts through southern Alaska)
      phi0: 45, // Latitude of origin (vertical center)
      lambda0: -120, // Central meridian (shifted west from -96 to balance Alaska & Hawaii)
    },
    // https://en.wikipedia.org/wiki/ISO_3166-2:US#Current_codes
    states: [
      // states
      "AL",
      "AK",
      "AZ",
      "AR",
      "CA",
      "CO",
      "CT",
      "DE",
      "FL",
      "GA",
      "HI",
      "ID",
      "IL",
      "IN",
      "IA",
      "KS",
      "KY",
      "LA",
      "ME",
      "MD",
      "MA",
      "MI",
      "MN",
      "MS",
      "MO",
      "MT",
      "NE",
      "NV",
      "NH",
      "NJ",
      "NM",
      "NY",
      "NC",
      "ND",
      "OH",
      "OK",
      "OR",
      "PA",
      "RI",
      "SC",
      "SD",
      "TN",
      "TX",
      "UT",
      "VT",
      "VA",
      "WA",
      "WV",
      "WI",
      "WY",
      // district
      "DC",
      // outlying area
      "AS",
      "GU",
      "MP",
      "PR",
      "UM",
      "VI",
    ],
  },
  [TrackedCountry.brazil]: {
    id: TrackedCountry.brazil,
    minYear: "2017",
    preliminaryDataSince: "2025",
    features: Features.Date | Features.Donors | Features.DonationType,
    minPublicDonationAmount: 5_000,
    currency: "BRL",
    updateCadence: "annual",
    source: {
      name: "Tribunal Superior Eleitoral (TSE)",
      url: "https://dadosabertos.tse.jus.br/",
    },
    legislativeYears: [
      ["2015", "2016", "2017", "2018"],
      ["2019", "2020", "2021", "2022"],
      ["2023", "2024", "2025", "2026"],
    ],
    code: "BR",
    wikiCountry: "en",
    markers: {
      label: "Eleições Gerais",
      dates: ["2018-10-07", "2022-10-02", "2026-10-04"],
    },
    states: [],
    donorFilters: [
      ".*\\bpartido\\b.*",
      ".*\\bdiret[oó]rio\\b.*",
      ".*comiss[aã]o provis[oó]ri[ao].*",
    ],
  },
  [TrackedCountry.italy]: {
    id: TrackedCountry.italy,
    minYear: "2021",
    preliminaryDataSince: "2026",
    legislativeYears: [
      ["2021", "2022"],
      ["2023", "2024", "2025", "2026"],
    ],
    features:
      Features.Date |
      Features.Donors |
      Features.DonorType |
      Features.DonationType,
    minPublicDonationAmount: 1,
    currency: "EUR",
    source: {
      name: "Camera dei deputati",
      url: "https://parlamento18.camera.it/199",
    },
    code: "IT",
    wikiCountry: "en",
    markers: {
      label: "Elezioni politiche",
      dates: ["2022-09-25"],
    },
    states: [],
    // parties less than 100k EUR are skipped
    knownPartyRequirements: {
      sum: 100_000,
      count: -1,
    },
  },
  [TrackedCountry.taiwan]: {
    id: TrackedCountry.taiwan,
    minYear: "2018",
    preliminaryDataSince: "2026",
    features:
      Features.Date |
      Features.Donors |
      Features.DonorType |
      Features.DonationType |
      Features.DonorRegistrationNumber,
    // Parties report every donation, also small ones.
    minPublicDonationAmount: 1,
    currency: "TWD",
    updateCadence: "annual",
    // About 60 parties file reports; the many micro-parties stay out until
    // they pass this sum.
    knownPartyRequirements: { count: -1, sum: 1_000_000 },
    source: {
      name: "監察院 (Control Yuan), 政治獻金公開查閱平臺",
      url: "https://ardata.cy.gov.tw/",
    },
    legislativeYears: [
      ["2016", "2017", "2018", "2019"],
      ["2020", "2021", "2022", "2023"],
      ["2024", "2025", "2026", "2027"],
    ],
    code: "TW",
    wikiCountry: "en",
    markers: {
      label: "立法委員選舉",
      dates: ["2020-01-11", "2024-01-13"],
    },
    states: [],
  },
  [TrackedCountry.lithuania]: {
    id: TrackedCountry.lithuania,
    minYear: "2008",
    preliminaryDataSince: "2026",
    features:
      Features.Date |
      Features.Donors |
      Features.DonorType |
      Features.DonationType |
      Features.DonorRegistrationNumber,
    minPublicDonationAmount: 1.0,
    currency: "EUR",
    updateCadence: "annual",
    source: {
      name: "Vyriausioji rinkimų komisija (VRK)",
      url: "https://www.vrk.lt/",
    },
    legislativeYears: [
      ["2008", "2009", "2010", "2011"],
      ["2012", "2013", "2014", "2015"],
      ["2016", "2017", "2018", "2019"],
      ["2020", "2021", "2022", "2023"],
      ["2024", "2025", "2026", "2027"],
    ],
    code: "LT",
    wikiCountry: "en",
    markers: {
      label: "Seimo rinkimai",
      dates: [
        "2008-10-12",
        "2012-10-14",
        "2016-10-09",
        "2020-10-11",
        "2024-10-13",
      ],
    },
    states: [],
  },
};

export const COUNTRY_CONFIG_BY_CODE = Object.fromEntries(
  Object.values(COUNTRY_CONFIG).map((config) => [config.code, config]),
) as Record<TrackedCountryCode, CountrySourceConfig>;
