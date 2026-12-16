import type {
  ExtractedDonationAddress,
  ReceiverId,
} from "@donationwatch/core/types/donation";

import { TrackedCountry } from "@donationwatch/core/types/country";
import {
  AddressField,
  DonationField,
  DonationType,
} from "@donationwatch/core/types/donation";
import { DonorType } from "@donationwatch/core/types/donor";
import { isNotNullandNotUndefined } from "@donationwatch/core/utils/array";
import { currentYear, fillYears } from "@donationwatch/core/utils/date";
import assert from "assert";
import fs from "fs/promises";
import path from "path";

import type { ExtractedYearData, PartyConfig } from "../data-loader";

import { parseLocaleAmount } from "../amount";
import { DataLoader } from "../data-loader";
import { isValidFinnishBusinessId } from "../registration-numbers";
import { donorMeta } from "./donor-meta";

// One CSV file per support year ("Ajantasaiset ilmoitukset tuesta").
const SOURCE_BASE_URL =
  "https://www.vaalirahoitusvalvonta.fi/fi/index/puoluerahoitus/haetietoailmoituksista/tietoaineistot";

// robots.txt of the source sets `Crawl-delay: 5`.
const CRAWL_DELAY_MS = 5000;

// The files have 17 `;`-separated columns and no quoting.
const COLUMN_COUNT = 17;

/**
 * The source lists every reporting organisation (party, district, local
 * association, youth or women's organisation, party foundation) as its own
 * recipient and does not name the party it belongs to. These patterns map the
 * organisation name to the party key in `parties`. The first match wins.
 *
 * Organisations whose name does not show the party (Tikkurila Säätiö,
 * Työväenlehdistön Kannatusyhdistys, the Työväenyhdistys associations,
 * Kansalliset Ylioppilaat, Tuhatkunta, the Kansallissäätiö foundations,
 * Svensk Ungdom, Svenska Seniorer) were checked against the party ID in the
 * URL of their official disclosure page.
 */
const partyPatterns: [party: string, pattern: RegExp][] = [
  ["SKP", /kommunisti|^skp\b/i],
  [
    "RKP",
    /svenska folkparti|ruotsalainen kansanpuolue|svensk ungdom|svenska kvinnoförbundet|svenska seniorer/i,
  ],
  ["KD", /kristillisdemokraat/i],
  [
    "SDP",
    /sosiaa?lidemokraat|socialdemokrat|sos\.?[ -]*dem|demarit|\bsdp\b|työväenyhdistys|työväenlehdistön|^tikkurila säätiö/i,
  ],
  ["KOK", /kokoomu|kansallissäätiö|kansalliset ylioppilaat|tuhatkunta/i],
  ["KESK", /keskusta|centerns distrikt/i],
  ["VIHR", /vihre/i],
  ["VAS", /vasemmisto/i],
  ["PS", /perussuomala/i],
  ["LIIK", /^liike nyt/i],
  ["TL", /^seitsemän tähden liike/i],
  ["KP", /^kansalaispuolue/i],
  // Sininen tulevaisuus took the name Korjausliike later.
  ["SIN", /^sininen tulevaisuus|^siniset|^korjausliike/i],
];

// "r.p." (rekisteröity puolue) marks the party itself, not a sub-organisation.
const isRegisteredParty = (organisation: string): boolean =>
  /\br\.?\s?p\.?$/i.test(organisation);

// Legal forms of associations and foundations, as written at the end of a name.
const LEGAL_FORM = String.raw`(?:ry|rf|rp|sr|r\.y\.?|r\.f\.?|r\.p\.?)`;

// The register appends the name in the other national language and cuts long
// names off with "...": "X ry, ruotsiksi Y", "X ry, Förbundet för ...".
const translatedNameTail = new RegExp(
  String.raw`(, ruotsiksi .*|(?<=\s${LEGAL_FORM}), .*\.\.\.)$`,
  "i",
);

const organisationName = (raw: string): string =>
  raw.replace(translatedNameTail, "").trim();

// Entities close to a party ("lähiyhteisö") in the list of reporters.
const affiliatedEntityPattern = /säätiö|stiftelse|fonden|kannatusyhdistys/i;

// "sr" (registered foundation) is in use since 2015; older rows omit it.
const stripFoundationSuffix = (raw: string): string =>
  organisationName(raw).replace(/\s+sr$/i, "");

// Canonical donor names keyed by lowercased spelling/formatting variants.
const DONOR_ALIASES: Record<string, string> = {
  // Individuals (middle names, Last First swaps, typos, disclosure notes)
  "emma karoliina kari": "Emma Kari",
  "heikki juhani salmela": "Heikki Salmela",
  "heikkii salmela": "Heikki Salmela",
  "holopainen mari": "Mari Holopainen",
  "satu maijastiina hassi": "Satu Hassi",
  "paavo väyrynen (ks lisätietoja)": "Paavo Väyrynen",
  "topi oras kalevi tynkkynen": "Oras Tynkkynen",
  "oras topi kalevi tynkkynen": "Oras Tynkkynen",
  "heli maria järvinen": "Heli Järvinen",
  "olli-pekka juhani kallasvuo": "Olli-Pekka Kallasvuo",
  "aarnio-wihuri antti ilmari": "Antti Aarnio-Wihuri",
  "hanna riikka holopainen": "Hanna Holopainen",
  "jenni helinä pitko": "Jenni Pitko",
  "iiris elsa anneli suomela": "Iiris Suomela",
  "tom packalen": "Tom Packalén",
  "packalen tom": "Tom Packalén",
  "wahlroos björn": "Björn Wahlroos",
  "päivi maria räsänen": "Päivi Räsänen",
  "jyrki jouko kasvi": "Jyrki Kasvi",
  "georg johan ehrnrooth": "Georg Ehrnrooth",
  "georg johan casimir ehrnrooth": "Georg Ehrnrooth",
  "halla-aho jussi": "Jussi Halla-Aho",
  "jouko tapani jääskeläinen": "Jouko Jääskeläinen",
  "sari miriam essayah": "Sari Essayah",
  // Organisations (bilingual tails, legal-form or spacing variants)
  "svenska litteratursällskapet i finland rf":
    "Svenska litteratursällskapet i Finland",
  "svenska litteratursällskapet i finland r.f./svenska kulturfonden":
    "Svenska litteratursällskapet i Finland r.f./Svenska kulturfonden rf",
  "pohjolan voima oy": "Pohjolan Voima Oyj",
  "palvelualojen ammattiliitto pam ry, servicefacket pam rf":
    "Palvelualojen ammattiliitto PAM ry",
  "palvelualojen ammattiliitto pam ry": "Palvelualojen ammattiliitto PAM ry",
  "palvelualojen ammattiliitto pam": "Palvelualojen ammattiliitto PAM ry",
  "palvelualojen ammattiliitto pam ry/a": "Palvelualojen ammattiliitto PAM ry",
  "energiateollisuus ry, finsk energiindustri rf": "Energiateollisuus ry",
  "team-liitto":
    "TEAM Teollisuusalojen ammattiliitto ry, TEAM Industribranschernas fackförbund rf",
  "suomen elintarviketyöläisten liitto sel ry, finlands livsmedelsarbetareförbund flf rf":
    "Suomen Elintarviketyöläisten Liitto SEL ry",
  "tradeka-palvelut": "Tradeka-palvelut oy",
  "tradeka -yhtymä": "Osuuskunta Tradeka-yhtymä",
  "hok-elanto": "Helsingin Osuuskauppa Elanto",
};

// One spelling for the same organisation as reporter and as donor.
const organisationKey = (raw: string): string =>
  stripFoundationSuffix(raw).replace(/\s+/g, " ").toLowerCase();

type RawDonationRow = {
  reporter: string;
  reporterRegistrationNumber: string;
  month: string;
  year: string;
  donorOrganisation: string;
  donorRegistrationNumber: string;
  rawAmount: string;
  nonMonetary: string;
  firstNames: string;
  lastName: string;
};

const parseRow = (line: string): RawDonationRow => {
  const fields = line.split(";");
  // An unquoted ";" in the organisation donor name adds columns.
  const surplusColumns = Math.max(0, fields.length - COLUMN_COUNT);
  const donorOrganisation = fields
    .splice(6, surplusColumns + 1, "")
    .join(";")
    .trim();

  const [
    ,
    ,
    reporter = "",
    reporterRegistrationNumber = "",
    month = "",
    year = "",
    ,
    donorRegistrationNumber = "",
    rawAmount = "",
    nonMonetary = "",
    firstNames = "",
    lastName = "",
  ] = fields.map((field) => field.trim());

  return {
    reporter,
    reporterRegistrationNumber,
    month,
    year,
    donorOrganisation,
    donorRegistrationNumber,
    rawAmount,
    nonMonetary,
    firstNames,
    lastName,
  };
};

export type PartyOrganisationIndex = {
  readonly names: ReadonlySet<string>;
  readonly businessIds: ReadonlySet<string>;
};

const EMPTY_PARTY_ORGANISATIONS: PartyOrganisationIndex = {
  names: new Set(),
  businessIds: new Set(),
};

const companyPattern =
  /(^|\s)(oy|oyj|ab|abp|ky|tmi)(\s|$)|yhtiö|osuuskunta|osuuskauppa/i;
const nonProfitPattern = new RegExp(
  String.raw`\s${LEGAL_FORM}$|säätiö|stiftelse|yhdistys|förening|liitto|förbund|rahasto|fonden`,
  "i",
);

// Parliament, parliamentary groups, the EU, the Nordic Council and cities.
const publicBodyPattern =
  /^suomen eduskunta$|eduskuntaryhmä|ed\.ryhmä|^euroopan unionin|^parlament europeen$|^nordisk rad|kaupunki$/i;

const organisationDonorType = (name: string): DonorType => {
  if (publicBodyPattern.test(name)) return DonorType.PublicFund;
  if (companyPattern.test(name)) return DonorType.Company;
  if (nonProfitPattern.test(name)) return DonorType.NonProfitLegalEntity;
  return DonorType.Other;
};

// "50000", "3683,33" and "1 000 000,00" all occur.
const parseAmount = (raw: string): number =>
  /^[\d\s]+(,\d+)?$/.test(raw.trim())
    ? parseLocaleAmount(raw, { decimal: "," })
    : NaN;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class FiLoader extends DataLoader {
  constructor() {
    super("FI", TrackedCountry.finland);
  }

  // Wiki ids are en.wikipedia.org page ids.
  parties: Record<string, PartyConfig> = {
    KOK: {
      name: "Kansallinen Kokoomus",
      short: "Kokoomus",
      abbr: "KOK",
      code: "KOK",
      color: "#003859",
      wiki: 224532,
    },
    SDP: {
      name: "Suomen Sosialidemokraattinen Puolue",
      short: "SDP",
      abbr: "SDP",
      code: "SDP",
      color: "#f54b4b",
      wiki: 33622731,
    },
    KESK: {
      name: "Suomen Keskusta",
      short: "Keskusta",
      abbr: "KESK",
      code: "KESK",
      color: "#0d3a20",
      wiki: 241868,
    },
    VIHR: {
      name: "Vihreä liitto",
      short: "Vihreät",
      abbr: "VIHR",
      code: "VIHR",
      color: "#006845",
      wiki: 173310,
    },
    VAS: {
      name: "Vasemmistoliitto",
      short: "Vasemmistoliitto",
      abbr: "VAS",
      code: "VAS",
      color: "#F00A64",
      wiki: 224534,
    },
    PS: {
      name: "Perussuomalaiset",
      short: "Perussuomalaiset",
      abbr: "PS",
      code: "PS",
      color: "#ffd500",
      wiki: 255252,
    },
    RKP: {
      name: "Suomen ruotsalainen kansanpuolue",
      short: "RKP",
      abbr: "RKP",
      code: "RKP",
      color: "#007ac9",
      wiki: 219789,
    },
    KD: {
      name: "Suomen Kristillisdemokraatit",
      short: "Kristillisdemokraatit",
      abbr: "KD",
      code: "KD",
      color: "#2b67c9",
      wiki: 224539,
    },
    SKP: {
      name: "Suomen Kommunistinen Puolue",
      short: "SKP",
      abbr: "SKP",
      code: "SKP",
      color: "#d81717",
      wiki: 1958275,
    },
    LIIK: {
      name: "Liike Nyt",
      short: "Liike Nyt",
      abbr: "LIIK",
      code: "LIIK",
      color: "#b3125d",
      wiki: 57793877,
    },
    TL: {
      name: "Seitsemän tähden liike",
      short: "Tähtiliike",
      abbr: "TL",
      code: "TL",
      color: "#99d11e",
      wiki: 59100478,
    },
    KP: {
      name: "Kansalaispuolue",
      short: "Kansalaispuolue",
      abbr: "KP",
      code: "KP",
      color: "#2354a8",
      wiki: 52745930,
    },
    SIN: {
      name: "Sininen tulevaisuus",
      short: "Siniset",
      abbr: "SIN",
      code: "SIN",
      color: "#00037E",
      wiki: 54492783,
    },
  };

  donorMeta = donorMeta;

  cacheFile(year: string) {
    return path.join(this.cacheDir, `donations-${year}.csv`);
  }

  async loadYearDataToCache(year: string): Promise<void> {
    const url = `${SOURCE_BASE_URL}/${year}_ajantasaiset_ilmoitukset.csv`;
    this.log("Fetching", url);

    const res = await fetch(url);
    assert(res.ok, `Fetching ${url} failed with status ${res.status}`);
    await fs.writeFile(this.cacheFile(year), await res.text(), {
      encoding: "utf8",
    });

    await sleep(CRAWL_DELAY_MS);
  }

  protected override normalizeDonor(
    donor: string,
    address: ExtractedDonationAddress,
  ): string {
    const normalized = super.normalizeDonor(
      stripFoundationSuffix(donor),
      address,
    );
    return DONOR_ALIASES[normalized.toLowerCase()] ?? normalized;
  }

  /** Maps a reporting organisation to the key of its party in `parties`. */
  public override normalizeReceiver(receiver: string): string {
    const organisation = super.normalizeReceiver(receiver);
    return (
      partyPatterns.find(([, pattern]) => pattern.test(organisation))?.[0] ??
      organisation
    );
  }

  /**
   * Names and business IDs of the parties and party associations that report
   * to the register in the given rows. Entities close to a party (foundations,
   * funds, support associations) are left out: the official statistics of the
   * register count their support to the party.
   */
  public static collectPartyOrganisations(
    lines: string[],
  ): PartyOrganisationIndex {
    const names = new Set<string>();
    const businessIds = new Set<string>();
    for (const line of lines) {
      const { reporter, reporterRegistrationNumber } = parseRow(line);
      if (!reporter || affiliatedEntityPattern.test(reporter)) continue;
      names.add(organisationKey(reporter));
      if (isValidFinnishBusinessId(reporterRegistrationNumber)) {
        businessIds.add(reporterRegistrationNumber);
      }
    }
    return { names, businessIds };
  }

  private partyOrganisationIndex: Promise<PartyOrganisationIndex> | undefined;

  private async readYearLines(year: string): Promise<string[]> {
    return (await this.cachedYearData(year)).split("\n").slice(1);
  }

  // A transfer can come from an organisation that reports in another year.
  private async partyOrganisationsOfAllYears(): Promise<PartyOrganisationIndex> {
    const lines: string[] = [];
    for (const year of fillYears(this.minimumProcessedYear, currentYear())) {
      lines.push(...(await this.readYearLines(year)));
    }
    return FiLoader.collectPartyOrganisations(lines);
  }

  /**
   * @param partyOrganisations result of `collectPartyOrganisations`. A row with
   * a donor in this index is a transfer between a party and its associations.
   * The register does not ask for such rows and removes them from its
   * statistics.
   */
  public transformRawDonation(
    line: string,
    idx: number,
    partyOrganisations: PartyOrganisationIndex = EMPTY_PARTY_ORGANISATIONS,
  ): ExtractedYearData | undefined {
    const {
      reporter,
      month,
      year,
      donorOrganisation,
      donorRegistrationNumber,
      rawAmount,
      nonMonetary,
      firstNames,
      lastName,
    } = parseRow(line);

    if (
      donorOrganisation &&
      (partyOrganisations.names.has(organisationKey(donorOrganisation)) ||
        partyOrganisations.businessIds.has(donorRegistrationNumber))
    ) {
      return;
    }

    const amount = parseAmount(rawAmount);
    if (!(amount > 0)) {
      this.warn(`Skipping row ${idx} of ${year}: amount "${rawAmount}"`);
      return;
    }

    const donorType = donorOrganisation
      ? organisationDonorType(organisationName(donorOrganisation))
      : DonorType.Individual;

    return {
      idx: `r${idx}`,
      [DonationField.Amount]: amount,
      [DonationField.DonorName]:
        donorOrganisation || `${firstNames} ${lastName}`.trim(),
      // The source publishes the month of the support, not the day.
      [DonationField.Date]: this.normalizeIsoDate(`${year}-${month}-01`),
      [DonationField.Address]: { [AddressField.Country]: "FI" },
      [DonationField.Receiver]: reporter as ReceiverId,
      [DonationField.DonorType]: donorType,
      [DonationField.DonationType]:
        donorType === DonorType.PublicFund
          ? DonationType.PublicFunds
          : nonMonetary === "X"
            ? DonationType.PropertyOrService
            : DonationType.Money,
      ...(isRegisteredParty(reporter)
        ? {}
        : { [DonationField.OriginalReceiver]: reporter }),
      ...(donorOrganisation && isValidFinnishBusinessId(donorRegistrationNumber)
        ? { [DonationField.DonorRegistrationNumber]: donorRegistrationNumber }
        : {}),
    };
  }

  async extractYearData(year: string): Promise<ExtractedYearData[]> {
    this.partyOrganisationIndex ??= this.partyOrganisationsOfAllYears();
    const partyOrganisations = await this.partyOrganisationIndex;

    return (await this.readYearLines(year))
      .map((line, idx) =>
        line.trim()
          ? this.transformRawDonation(line, idx, partyOrganisations)
          : undefined,
      )
      .filter(isNotNullandNotUndefined);
  }
}
