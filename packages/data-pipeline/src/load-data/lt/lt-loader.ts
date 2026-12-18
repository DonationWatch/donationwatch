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
import { donationYear } from "@donationwatch/core/utils/date";
import { parse } from "csv-parse/sync";
import fs from "fs/promises";
import path from "path";

import type { ExtractedYearData, PartyConfig } from "../data-loader";

import { parseLocaleAmount } from "../amount";
import { DataLoader } from "../data-loader";
import { donorMeta } from "./donor-meta";

/**
 * VRK (Vyriausioji rinkimų komisija) publishes the income and spending
 * ledgers of all political campaigns as the report "Politinės kampanijos
 * finansavimo apskaitos žiniaraščių duomenys" (rinkejopuslapis.lt, "Ataskaitų
 * formavimas"), exportable as CSV and filtered by document date.
 *
 * The portal sits behind an interactive Cloudflare challenge, so the export
 * can't be fetched automatically: download it in a browser with all filters
 * empty and save it as `.donations-cache/ziniarasciai.csv`. A file for one
 * calendar year (document date from 01-01 to 12-31), saved as
 * `.donations-cache/ziniarasciai-<year>.csv`, takes precedence for that year.
 */
export const LT_EXPORT_PAGE =
  "https://www.rinkejopuslapis.lt/ataskaitu-formavimas";

const Col = {
  campaign: "Politinė kampanija",
  participantType: "Dalyvio tipas",
  participantFirstName: "Dalyvio vardas",
  participantLastName: "Dalyvio pavardė/ pavadinimas",
  representedFirstName: "Atstovaujamojo politinės kampanijos dalyvio vardas",
  representedLastName:
    "Atstovaujamojo politinės kampanijos dalyvio pavardė / pavadinimas",
  participant: "Politinės kampanijos dalyvis",
  nominatedBy: "Iškėlusi organizacija/ asmuo",
  personKind: "Fizinis / Juridinis asmuo",
  flow: "Lėšų tipas",
  // in euros for all years: VRK converts pre-2015 litas amounts at the fixed
  // 3.4528 LTL/EUR, so e.g. €289.62 is a 1,000 LTL donation; don't convert again
  amount: "Pajamų / Išlaidų suma (eurais)",
  // a legal person's code in the Register of Legal Entities, "Neskelbiama"
  // (not published) for a natural person
  donorCode: "Aukotojo / Paslaugų teikėjo kodas",
  donorLastName: "Aukotojo / Paslaugų teikėjo pavadinimas/ pavardė",
  donorFirstName: "Aukotojo / Paslaugų teikėjo vardas",
  source: "Pajamų šaltinis / Išlaidų paskirtis",
  date: "Pajamų / Išlaidų dokumento data",
  form: "Lėšų forma",
} as const;

export type LtCsvRow = Record<(typeof Col)[keyof typeof Col], string>;

/**
 * Income source codes ("Pajamų šaltinis", e.g. "FAA - Fizinio asmens auka")
 * that are donations: by a natural (FAA) or legal (JAA) person. Not tracked:
 * small pooled donations (MA), rejected donations (NA), the party's own and
 * state budget money passed on to its campaign (PL, VBA) and a candidate's own
 * money (KL).
 */
const TRACKED_SOURCES = new Set(["FAA", "JAA"]);

/** Donation forms ("Lėšų forma"); money is the default. */
const DONATION_TYPES: Record<string, DonationType> = {
  "Piniginės lėšos": DonationType.Money,
  "Auka grynaisiais": DonationType.Money,
  "Nepiniginės lėšos": DonationType.PropertyOrService,
  "Savanoriški darbai": DonationType.PropertyOrService,
};

/**
 * Participant types ("Dalyvio tipas") that donations are attributed to a
 * party for: the party itself, its candidate list in municipal elections and
 * its candidates. Committees, referendum initiators and aspirants are not
 * tracked.
 */
const PARTY = "Politinė partija";
const CANDIDATE_LIST = "Kandidatų sąrašas";
const CANDIDATE = "Kandidatas";
const COMMITTEE = "Politinis komitetas";
const SELF_NOMINATED = "Išsikėlė pats/pati";

/**
 * Former names (and spelling variants) of a party, as VRK published them in
 * older campaigns, mapped to the party's current name. The published name is
 * kept as the original receiver.
 */
const PARTY_ALIASES: Record<string, string> = {
  "Lietuvos laisvės sąjunga (liberalai)": 'Partija "Laisvė ir teisingumas"',
  "Lietuvos socialdemokratų darbo partija": "Lietuvos regionų partija",
  "Lietuvos centro partija":
    "Tautos ir teisingumo sąjunga (centristai, tautininkai)",
  "Lietuvos lenkų rinkimų akcija":
    "Lietuvos lenkų rinkimų akcija-Krikščioniškų šeimų sąjunga",
  // a truncated name the party donates to its candidates under
  "Naujoji sąjunga (socialiberalų": "Naujoji sąjunga (socialliberalai)",
  "Politinė partija Rusų aljansas": "Politinė partija Rusų Aljansas",
  "SOCIALISTINIS LIAUDIES FRONTAS": "Socialistinis liaudies frontas",
};

/**
 * Other published names of a donor, mapped to the name its donations are
 * grouped under. Only for donors that are certainly the same: individuals
 * have no published code, so namesakes can't be told apart.
 */
const DONOR_ALIASES: Record<string, string> = {
  // VRK spells his first name "Viktoras" since 2019
  "Viktoras Uspaskich": "Viktor Uspaskich",
};

/** Codes are 9 digits; those issued before 2004 have 7. */
const COMPANY_CODE = /^\d{7,9}$/;

/** Compares names without case, spaces and punctuation. */
const nameKey = (name: string): string =>
  name.toLocaleLowerCase("lt").replace(/[^\p{L}\p{N}]/gu, "");

const cleanText = (text: string): string =>
  text
    // some 2008-2011 rows have escaped quotes: UAB &quot;SIKC&quot;
    .replace(/&quot;/g, '"')
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const titleCaseName = (name: string): string =>
  name
    .toLocaleLowerCase("lt")
    .replace(
      /(^|[\s\-–])(\p{L})/gu,
      (_, sep: string, letter: string) =>
        `${sep}${letter.toLocaleUpperCase("lt")}`,
    );

/**
 * The candidate a "Kandidatas" row is for. A party's own account can report
 * income for a candidate it represents: the candidate is then in the
 * represented participant's columns and the participant is the party.
 */
const candidateName = (row: LtCsvRow): string | undefined => {
  const [first, last] = cleanText(row[Col.representedFirstName])
    ? [row[Col.representedFirstName], row[Col.representedLastName]]
    : [row[Col.participantFirstName], row[Col.participantLastName]];
  if (!cleanText(first)) return undefined;
  return titleCaseName(cleanText(`${first} ${last}`));
};

export const parseLtCsv = (csv: string): LtCsvRow[] => {
  const rows = parse(csv, {
    bom: true,
    columns: true,
    skip_empty_lines: true,
  }) as Record<string, string>[];
  const headers = Object.keys(rows[0] ?? {});
  const missing = Object.values(Col).filter((c) => !headers.includes(c));
  if (rows.length && missing.length) {
    throw new Error(`LT CSV lacks columns: ${missing.join(" | ")}`);
  }
  return rows as LtCsvRow[];
};

export class LtLoader extends DataLoader {
  constructor() {
    super("LT", TrackedCountry.lithuania);
  }

  // keyed by the nominating organisation ("Iškėlusi organizacija") as in the CSV
  parties: Record<string, PartyConfig> = {
    "Lietuvos socialdemokratų partija": {
      name: "Lietuvos socialdemokratų partija",
      short: "LSDP",
      abbr: "LSDP",
      code: "LSDP",
      color: "#e10514",
      wiki: 425771,
    },
    "Tėvynės sąjunga - Lietuvos krikščionys demokratai": {
      name: "Tėvynės sąjunga – Lietuvos krikščionys demokratai",
      short: "TS-LKD",
      abbr: "TS-LKD",
      code: "TSLKD",
      color: "#3259a3",
      wiki: 782496,
    },
    "Liberalų sąjūdis": {
      name: "Liberalų sąjūdis",
      short: "Liberalų sąjūdis",
      abbr: "LS",
      code: "LS",
      color: "#FF8200",
      wiki: 19622297,
    },
    "Laisvės partija": {
      name: "Laisvės partija",
      short: "Laisvės partija",
      abbr: "LP",
      code: "LP",
      color: "#E852CC",
      wiki: 60924954,
    },
    'Demokratų sąjunga "Vardan Lietuvos"': {
      name: "Demokratų sąjunga „Vardan Lietuvos“",
      short: "Vardan Lietuvos",
      abbr: "DSVL",
      code: "DSVL",
      color: "#271cb2",
      wiki: 70139653,
    },
    'Politinė partija "Nemuno Aušra"': {
      name: "Politinė partija „Nemuno Aušra“",
      short: "Nemuno Aušra",
      abbr: "PPNA",
      code: "PPNA",
      color: "#e76526",
      wiki: 75998749,
    },
    "Lietuvos valstiečių ir žaliųjų sąjunga": {
      name: "Lietuvos valstiečių ir žaliųjų sąjunga",
      short: "LVŽS",
      abbr: "LVŽS",
      code: "LVZS",
      color: "#009846",
      wiki: 788889,
    },
    "Lietuvos krikščioniškosios demokratijos partija": {
      name: "Lietuvos krikščioniškosios demokratijos partija",
      short: "LKDP",
      abbr: "LKDP",
      code: "LKDP",
      color: "#595959",
      wiki: 76764155,
    },
    "Lietuvos regionų partija": {
      name: "Lietuvos regionų partija",
      short: "Regionų partija",
      abbr: "LRP",
      code: "LRP",
      color: "#F2B705",
      wiki: 56965757,
    },
    "Darbo partija": {
      name: "Darbo partija",
      short: "Darbo partija",
      abbr: "DP",
      code: "DP",
      color: "#1D578C",
      wiki: 783242,
    },
    "Nacionalinis susivienijimas": {
      name: "Nacionalinis susivienijimas",
      short: "Nacionalinis susivienijimas",
      abbr: "NS",
      code: "NS",
      color: "#b91f25",
      wiki: 65966819,
    },
    "Tautos ir teisingumo sąjunga (centristai, tautininkai)": {
      name: "Tautos ir teisingumo sąjunga (centristai, tautininkai)",
      short: "Tautos ir teisingumo sąjunga",
      abbr: "TTS",
      code: "TTS",
      color: "#feca02",
      wiki: 24018234,
    },
    'Partija "Laisvė ir teisingumas"': {
      name: "Partija „Laisvė ir teisingumas“",
      short: "Laisvė ir teisingumas",
      abbr: "LIT",
      code: "LIT",
      color: "#fbba00",
      wiki: 45543597,
    },
    "Lietuvos žaliųjų partija": {
      name: "Lietuvos žaliųjų partija",
      short: "Žaliųjų partija",
      abbr: "LŽP",
      code: "LZP",
      color: "#00B283",
      wiki: 45447251,
    },
    "Lietuvos liaudies partija": {
      name: "Lietuvos liaudies partija",
      short: "Liaudies partija",
      abbr: "LLP",
      code: "LLP",
      color: "#ecac1e",
      wiki: 35797235,
    },
    "Žemaičių partija": {
      name: "Žemaičių partija",
      short: "Žemaičių partija",
      abbr: "ŽP",
      code: "ZP",
      color: "#fb312d",
      wiki: 25089899,
    },
    "Krikščionių sąjunga": {
      name: "Krikščionių sąjunga",
      short: "Krikščionių sąjunga",
      abbr: "KS",
      code: "KS",
      color: "#ffe001",
      wiki: 63070043,
    },
    'Politinė partija "Lietuvos sąrašas"': {
      name: "Politinė partija „Lietuvos sąrašas“",
      short: "Lietuvos sąrašas",
      abbr: "LS-S",
      code: "LSAR",
      color: "#800305",
      wiki: 52410227,
    },
    "Lietuvos lenkų rinkimų akcija-Krikščioniškų šeimų sąjunga": {
      name: "Lietuvos lenkų rinkimų akcija – Krikščioniškų šeimų sąjunga",
      short: "LLRA-KŠS",
      abbr: "LLRA-KŠS",
      code: "LLRAKSS",
      color: "#781323",
      wiki: 1906015,
    },
    "Liberalų ir centro sąjunga": {
      name: "Liberalų ir centro sąjunga",
      short: "LiCS",
      abbr: "LiCS",
      code: "LICS",
      color: "#facb40",
      wiki: 787947,
    },
    "Naujoji sąjunga (socialliberalai)": {
      name: "Naujoji sąjunga (socialliberalai)",
      short: "Naujoji sąjunga",
      abbr: "NS-SL",
      code: "NSSL",
      color: "#fed61f",
      wiki: 425789,
    },
    "Partija Tvarka ir teisingumas": {
      name: "Partija „Tvarka ir teisingumas“",
      short: "Tvarka ir teisingumas",
      abbr: "TT",
      code: "TT",
      color: "#ffec00",
      wiki: 794352,
    },
    "Krikščionių partija": {
      name: "Krikščionių partija",
      short: "Krikščionių partija",
      abbr: "KP",
      code: "KP",
      color: "#6da22d",
      wiki: 31120432,
    },
    "Tautos vienybės sąjunga": {
      name: "Tautos vienybės sąjunga",
      short: "Tautos vienybės sąjunga",
      abbr: "TVS",
      code: "TVS",
      color: "#04355e",
    },
    '"Drąsos kelias" politinė partija': {
      name: "„Drąsos kelias“ politinė partija",
      short: "Drąsos kelias",
      abbr: "DK",
      code: "DK",
      color: "#6a004a",
      wiki: 37327030,
    },
    "Leiboristų partija": {
      name: "Leiboristų partija",
      short: "Leiboristų partija",
      abbr: "LeibP",
      code: "LEIBP",
      color: "#e4003b",
    },
    'Politinė partija "Sąjunga Taip"': {
      name: "Politinė partija „Sąjunga TAIP“",
      short: "Sąjunga TAIP",
      abbr: "TAIP",
      code: "TAIP",
      color: "#06aeed",
    },
    "Tautos prisikėlimo partija": {
      name: "Tautos prisikėlimo partija",
      short: "Tautos prisikėlimo partija",
      abbr: "TPP",
      code: "TPP",
      color: "#EE6F00",
      wiki: 19800518,
    },
    '"FRONTO" PARTIJA': {
      name: "„Fronto“ partija",
      short: "Fronto partija",
      abbr: "FRONTAS",
      code: "FRONTAS",
      color: "#da4d46",
      wiki: 23247053,
    },
    "Lietuvos socialdemokratų sąjunga": {
      name: "Lietuvos socialdemokratų sąjunga",
      short: "Socialdemokratų sąjunga",
      abbr: "LSDS",
      code: "LSDS",
      color: "#901d78",
    },
    "Partija LIETUVA - VISŲ": {
      name: "Partija „Lietuva – visų“",
      short: "Lietuva – visų",
      abbr: "LV",
      code: "LV",
      color: "#FDB913",
    },
    'Partija "Jaunoji Lietuva"': {
      name: "Partija „Jaunoji Lietuva“",
      short: "Jaunoji Lietuva",
      abbr: "JL",
      code: "JL",
      color: "#b02f2b",
      wiki: 35797496,
    },
    "KARTŲ SOLIDARUMO SĄJUNGA - SANTALKA LIETUVAI": {
      name: "Kartų solidarumo sąjunga – Santalka Lietuvai",
      short: "Kartų solidarumo sąjunga",
      abbr: "KSS",
      code: "KSS",
      color: "#750a11",
    },
    "Lietuvos rusų sąjunga": {
      name: "Lietuvos rusų sąjunga",
      short: "Lietuvos rusų sąjunga",
      abbr: "LRS",
      code: "LRS",
      color: "#ff9b2b",
      wiki: 20272528,
    },
    "Respublikonų partija": {
      name: "Respublikonų partija",
      short: "Respublikonų partija",
      abbr: "RP",
      code: "RP",
      color: "#a93226",
    },
    "Politinė partija Rusų Aljansas": {
      name: "Politinė partija „Rusų aljansas“",
      short: "Rusų aljansas",
      abbr: "RA",
      code: "RA",
      color: "#000000",
      wiki: 76350695,
    },
    "Tautinė partija LIETUVOS KELIAS": {
      name: "Tautinė partija „Lietuvos kelias“",
      short: "Lietuvos kelias",
      abbr: "LK",
      code: "LK",
      color: "#800000",
    },
    "Tautininkų sąjunga": {
      name: "Tautininkų sąjunga",
      short: "Tautininkų sąjunga",
      abbr: "TS",
      code: "TAUTS",
      color: "#d2971e",
    },
    'Centro partija "Gerovės Lietuva"': {
      name: "Centro partija „Gerovės Lietuva“",
      short: "Gerovės Lietuva",
      abbr: "GL",
      code: "GL",
      color: "#f8c315",
    },
    "Emigrantų partija": {
      name: "Emigrantų partija",
      short: "Emigrantų partija",
      abbr: "EP",
      code: "EMP",
      color: "#5c6bc0",
    },
    'Politinė partija "Profesinių sąjungų centras"': {
      name: "Politinė partija „Profesinių sąjungų centras“",
      short: "Profesinių sąjungų centras",
      abbr: "PSC",
      code: "PSC",
      color: "#224b33",
    },
    "Kovotojų už Lietuvą sąjunga": {
      name: "Kovotojų už Lietuvą sąjunga",
      short: "Kovotojų už Lietuvą sąjunga",
      abbr: "KLS",
      code: "KLS",
      color: "#72263a",
    },
    'Lietuvos liaudies sąjunga "Už teisingą Lietuvą"': {
      name: "Lietuvos liaudies sąjunga „Už teisingą Lietuvą“",
      short: "Už teisingą Lietuvą",
      abbr: "LLS-UTL",
      code: "LLSUTL",
      color: "#8d8741",
    },
    'Politinė partija "Lietuvos žaliųjų sąjūdis"': {
      name: "Politinė partija „Lietuvos žaliųjų sąjūdis“",
      short: "Žaliųjų sąjūdis",
      abbr: "LŽS",
      code: "LZS",
      color: "#92c73e",
    },
    "Lietuvos žmonių partija": {
      name: "Lietuvos žmonių partija",
      short: "Lietuvos žmonių partija",
      abbr: "LŽmP",
      code: "LZMP",
      color: "#006650",
    },
    "Lietuvos pensininkų partija": {
      name: "Lietuvos pensininkų partija",
      short: "Pensininkų partija",
      abbr: "LPP",
      code: "LPENP",
      color: "#a43f57",
    },
    "Lietuvių tautininkų ir respublikonų sąjunga": {
      name: "Lietuvių tautininkų ir respublikonų sąjunga",
      short: "Tautininkų ir respublikonų sąjunga",
      abbr: "LTRS",
      code: "LTRS",
      color: "#183e78",
      wiki: 10158066,
    },
    "Socialistinis liaudies frontas": {
      name: "Socialistinis liaudies frontas",
      short: "Socialistinis liaudies frontas",
      abbr: "SLF",
      code: "SLF",
      color: "#db2016",
      wiki: 28564583,
    },
  };

  donorMeta = donorMeta;

  /** Party by the key of its name, former names included. */
  private partiesByKey = new Map<string, string>(
    [
      ...Object.keys(this.parties).map((party) => [party, party]),
      ...Object.entries(PARTY_ALIASES),
    ].map(([name, party]) => [nameKey(name), party]),
  );

  /** The latest published name of each legal person, by its code. */
  private latestNameByCode = new Map<string, { name: string; date: string }>();
  private codeByName = new Map<string, string>();

  /**
   * Groups a legal person's donations under its latest published name: a
   * company keeps its code when it is renamed or changes its legal form.
   */
  protected override normalizeDonor(
    donor: string,
    address: ExtractedDonationAddress,
  ): string {
    const normalized = super.normalizeDonor(donor, address);
    const code = this.codeByName.get(normalized);
    return (
      DONOR_ALIASES[normalized] ??
      (code && this.latestNameByCode.get(code)?.name) ??
      normalized
    );
  }

  cacheFile(year: string) {
    return path.join(this.cacheDir, `ziniarasciai-${year}.csv`);
  }

  /** The export without a date filter, used for years without their own file. */
  get allYearsFile() {
    return path.join(this.cacheDir, "ziniarasciai.csv");
  }

  private allYearsDonations?: Promise<Map<string, ExtractedYearData[]>>;

  private async exists(file: string): Promise<boolean> {
    try {
      await fs.access(file);
      return true;
    } catch {
      return false;
    }
  }

  async loadYearDataToCache(year: string): Promise<void> {
    if (
      (await this.exists(this.cacheFile(year))) ||
      (await this.exists(this.allYearsFile))
    ) {
      return;
    }
    this.warn(
      `No VRK export for ${year}: download "Politinės kampanijos finansavimo`,
      `apskaitos žiniaraščių duomenys" as CSV from ${LT_EXPORT_PAGE}`,
      `to ${this.allYearsFile} (or one year to ${this.cacheFile(year)})`,
    );
  }

  /**
   * @param committees names of the export's political committees: local
   *   committees nominate candidates under names like "Biržų atgimimas"
   */
  public transformRow(
    row: LtCsvRow,
    idx: string,
    committees: ReadonlySet<string> = new Set(),
  ): ExtractedYearData | undefined {
    if (row[Col.flow] !== "Pajamos") return;
    const sourceCode = row[Col.source].split(" - ")[0].trim();
    if (!TRACKED_SOURCES.has(sourceCode)) return;

    const participantType = row[Col.participantType];
    let receiver = cleanText(row[Col.nominatedBy]);
    if (participantType === PARTY || participantType === CANDIDATE_LIST) {
      // a few parties lack the nominating organisation: they are their own
      receiver ||=
        cleanText(row[Col.participantLastName]) ||
        cleanText(row[Col.participant]).replace(/\s*\([A-Z]+\)$/, "");
    } else if (participantType === CANDIDATE) {
      if (
        !receiver ||
        receiver === SELF_NOMINATED ||
        committees.has(receiver) ||
        /komitet/i.test(receiver)
      ) {
        return;
      }
    } else {
      return;
    }

    // the candidate, or the party's former name
    const alias = PARTY_ALIASES[receiver];
    const originalReceiver =
      participantType === CANDIDATE
        ? candidateName(row)
        : alias &&
            alias.toLocaleLowerCase("lt") !== receiver.toLocaleLowerCase("lt")
          ? receiver
          : undefined;

    const isPerson = row[Col.personKind] === "Fizinis asmuo";
    const donor = isPerson
      ? titleCaseName(
          cleanText(`${row[Col.donorFirstName]} ${row[Col.donorLastName]}`),
        )
      : cleanText(row[Col.donorLastName]);
    const party = alias ?? receiver;
    // a party passes its own money on to its candidates and lists as a
    // legal person's donation: not a donation, like its PL and VBA rows
    if (!isPerson && this.partiesByKey.get(nameKey(donor)) === party) return;

    const code = cleanText(row[Col.donorCode]);
    const registrationNumber =
      !isPerson && COMPANY_CODE.test(code) ? code : undefined;
    if (registrationNumber) {
      const normalizedDonor = super.normalizeDonor(donor, {
        [AddressField.Country]: "LT",
      });
      const latest = this.latestNameByCode.get(registrationNumber);
      if (!latest || row[Col.date] >= latest.date) {
        this.latestNameByCode.set(registrationNumber, {
          name: normalizedDonor,
          date: row[Col.date],
        });
      }
      this.codeByName.set(normalizedDonor, registrationNumber);
    }
    const donationType = DONATION_TYPES[row[Col.form]];
    if (donationType === undefined) {
      throw new Error(`Unknown LT donation form "${row[Col.form]}"`);
    }

    return {
      idx,
      [DonationField.Amount]: parseLocaleAmount(row[Col.amount], {
        decimal: ",",
      }),
      [DonationField.DonorName]: donor,
      [DonationField.DonorType]: isPerson
        ? DonorType.Individual
        : DonorType.Other,
      [DonationField.Date]: row[Col.date],
      [DonationField.Address]: { [AddressField.Country]: "LT" },
      [DonationField.Receiver]: party as ReceiverId,
      ...(registrationNumber
        ? { [DonationField.DonorRegistrationNumber]: registrationNumber }
        : undefined),
      ...(donationType === DonationType.Money
        ? undefined
        : { [DonationField.DonationType]: donationType }),
      ...(originalReceiver
        ? { [DonationField.OriginalReceiver]: originalReceiver }
        : undefined),
    };
  }

  /** Transforms the export's rows dated in `year`, or all rows without one. */
  public transformCsv(csv: string, year?: string): ExtractedYearData[] {
    const rows = parseLtCsv(csv);
    const committees = new Set(
      rows
        .filter((row) => row[Col.participantType] === COMMITTEE)
        .flatMap((row) => [
          cleanText(row[Col.nominatedBy]),
          cleanText(row[Col.participantLastName]),
        ])
        .filter(Boolean),
    );
    return rows.flatMap((row, i) =>
      // per-year exports are filtered by document date, but keep stray rows out
      !year || row[Col.date].startsWith(year)
        ? (this.transformRow(row, `r${i + 1}`, committees) ?? [])
        : [],
    );
  }

  async extractYearData(year: string): Promise<ExtractedYearData[]> {
    if (await this.exists(this.cacheFile(year))) {
      return this.transformCsv(await this.cachedYearData(year), year);
    }
    if (!(await this.exists(this.allYearsFile))) return [];

    // parse the large all-years export once for every year
    this.allYearsDonations ??= fs
      .readFile(this.allYearsFile, "utf8")
      .then((csv) => {
        const byYear = new Map<string, ExtractedYearData[]>();
        for (const donation of this.transformCsv(csv)) {
          const year = donationYear(donation);
          const list = byYear.get(year) ?? [];
          list.push(donation);
          byYear.set(year, list);
        }
        return byYear;
      });
    return (await this.allYearsDonations).get(year) ?? [];
  }
}
