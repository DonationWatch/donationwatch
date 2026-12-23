import type {
  DonationAddress,
  ExtractedDonationAddress,
  ReceiverId,
} from "@donationwatch/core/types/donation";

import { TrackedCountry } from "@donationwatch/core/types/country";
import {
  AddressField,
  DonationField,
} from "@donationwatch/core/types/donation";
import { DonorType } from "@donationwatch/core/types/donor";
import {
  AttributionRole,
  PolicyInterestTag,
} from "@donationwatch/core/types/interests";
import { parseDmyDate } from "@donationwatch/core/utils/date";
import { parse } from "csv-parse";
import fs from "fs";
import fsPromises from "fs/promises";
import path from "path";
import unzipper from "unzipper";

import type { ExtractedYearData, PartyConfig } from "../data-loader";
import type { DonorReturn } from "./donor-returns";

import { DataLoader } from "../data-loader";
import { containsWords, Deferred, RANDOM_COLOR_MARKER } from "../util";
import { AUSTRALIAN_DONOR_INTERESTS_BY_NAME } from "./donor-interests";
import { donorMeta } from "./donor-meta";
import { createReturnIdLookup, fetchDonorReturns } from "./donor-returns";

const isShortMatch = (short: string, string: string) => {
  string = string.toUpperCase();
  return (
    string === short ||
    string.startsWith(`${short}-`) ||
    string.startsWith(`${short}/`) ||
    string.startsWith(`${short} -`) ||
    string.startsWith(`${short} `) ||
    string.endsWith(` ${short}`) ||
    string.endsWith(`-${short}`) ||
    // ends with ${FOO}-BAR
    string.endsWith(`(${short}-`, string.length - 4) ||
    string.endsWith(`(${short} `, string.length - 4) ||
    string.endsWith(`(${short} - `, string.length - 4) ||
    string.endsWith(`${short}-`, string.length - 3) ||
    string.endsWith(`${short} - `, string.length - 3) ||
    string.endsWith(`${short}-`, string.length - 2)
  );
};

const companyDonors = new Set<string>([
  "PricewaterhouseCoopers",
  "Ernst & Young",
  "KPMG Australia",
  "Manildra Group",
  "Deloitte Touche Tohmatsu",
  "Holding Redlich",
  "Commonwealth Bank of Australia",
  "MSD",
  "Randazzo C & G Development",
  "Origin Energy",
  "TG Public Affairs",
]);

const nonCompanyInterestNamePattern =
  /\b(association|council|society|institute|foundation|trust|fund|federation|chamber|alliance|coalition|network|clubs?|union)\b/i;

const individualInterestDonors = new Set(["Sarina Russo", "Malcolm Turnbull"]);

export const classifyDonorType = (donor: string): DonorType | undefined => {
  const interestAttributions = AUSTRALIAN_DONOR_INTERESTS_BY_NAME[donor];

  if (
    interestAttributions?.some(
      (attr) =>
        attr.tag === PolicyInterestTag.TradeUnions &&
        attr.role === AttributionRole.core,
    )
  ) {
    return DonorType.TradeUnion;
  }

  if (
    companyDonors.has(donor) ||
    // Classify companies based on Australian corporate naming patterns
    /\bpty\b/i.test(donor) ||
    /\bltd\.?$/i.test(donor) ||
    /\bcorporation\b/i.test(donor) ||
    /\bcorp\.?\b/i.test(donor)
  ) {
    return DonorType.Company;
  }

  // Classify remaining commercial-sector donors from donor-interests as companies,
  // excluding individuals ("Surname, First" or known people) and non-company entities.
  if (
    !donor.includes(",") &&
    !individualInterestDonors.has(donor) &&
    interestAttributions?.some(
      (attr) =>
        attr.tag !== PolicyInterestTag.TradeUnions &&
        attr.tag !== PolicyInterestTag.IdeologicalIssueAdvocacy,
    ) &&
    !nonCompanyInterestNamePattern.test(donor)
  ) {
    return DonorType.Company;
  }

  // Classify trade unions - exact matches from donor-meta
  if (
    [
      "Shop, Distributive and Allied Employees' Association (SDA)",
      "Australian Services Union (ASU)",
      "Health Services Union (HSU)",
      "Transport Workers' Union of Australia (TWU)",
      "Construction, Forestry, Maritime, Mining & Energy Union (CFMEU)",
      "Australian Education Union (AEU)",
      "Australian Workers Union (AWU)",
      "Electrical Trades Union of Australia (ETU)",
      "Communications, Electrical and Plumbing Union (CEPU)",
      "Australian Manufacturing Workers Union (AMWU)",
      "Community and Public Sector Union (CPSU)",
      "United Workers Union (UWU)",
      "National Tertiary Education Union (NTEU)",
      "Independent Education Union of Australia (IEU)",
      "Australasian Meat Industry Employees Union (AMIEU)",
      "National Union of Workers (NUW)",
      "Maritime Union of Australia (MUA)",
      "Australian Nursing and Midwifery Federation (ANMF)",
      "Australian Rail Tram and Bus Industry Union (RTBU)",
      "Finance Sector Union (FSU)",
      "Communication Workers Union of Australia (CEPU)",
      "Public Service Association (PSA)",
      "United Firefighters Union of Australia (UFUA)",
      "Mining and Energy Union (MEU)",
      "Queensland Council of Unions (QCU)",
      "Health and Community Services Union (HSU)",
      "Fire Brigade Employees Union (FBEU)",
    ].includes(donor)
  ) {
    return DonorType.TradeUnion;
  }

  return undefined;
};

export class AuLoader extends DataLoader {
  private loadedOnce = false;
  private extractedOnce = false;

  constructor() {
    super("AU", TrackedCountry.australia);
  }

  parties: Record<string, PartyConfig> = {
    "Country Liberal Party": {
      color: "#dd5e23",
      name: "Country Liberal Party of the Northern Territory",
      short: "Country Liberal Party",
      abbr: "CLP",
      code: "CLP",
      wiki: 6468,
    },
    "Australian Labor Party": {
      code: "ALP",
      name: "Australian Labor Party",
      short: "Labor",
      abbr: "ALP",
      color: "#e43942",
      wiki: 1495,
    },
    "Liberal Party of Australia": {
      name: "Liberal Party of Australia",
      code: "LIB",
      short: "Liberal",
      abbr: "LP",
      color: "#00529b",
      wiki: 18453,
    },
    "Australian Citizens Party": {
      name: "Australian Citizens Party",
      code: "ACP",
      short: "Australian Citizens Party",
      abbr: "ACP",
      color: "#003367",
      wiki: 911127,
    },
    "National Party of Australia": {
      name: "National Party of Australia",
      code: "NPA",
      short: "Nationals",
      abbr: "NPA",
      color: "#00704a",
      wiki: 21927,
    },
    "Australian Greens": {
      name: "Australian Greens",
      code: "AG",
      short: "the Greens",
      abbr: "GRN",
      color: "#008943",
      wiki: 171629,
    },
    "Christian Democratic Party": {
      name: "Christian Democratic Party",
      code: "CDP",
      short: "Christian Democratic Party",
      abbr: "CDP",
      color: "#16163f",
      wiki: 961695,
    },
    "Australian Democrats": {
      name: "Australian Democrats",
      code: "AD",
      short: "Democrats",
      abbr: "AD",
      color: "#28a895",
    },
    "Pauline Hanson's One Nation": {
      wiki: 83013,
      name: "Pauline Hanson's One Nation",
      code: "PHON",
      short: "One Nation",
      abbr: "PHON",
      color: "#d5540c",
    },
    "Australia First Party": {
      name: "Australia First Party",
      code: "AFP",
      short: "Australia First",
      abbr: "AFP",
      color: "#333333",
      wiki: 674128,
    },
    "Liberal National Party": {
      name: "Liberal National Party",
      code: "LNP",
      short: "Liberal National Party",
      abbr: "LNP",
      color: "#005db8",
      wiki: 2529569,
    },
    "Katter's Australian Party": {
      name: "Katter's Australian Party",
      code: "KAP",
      short: "Katter's Australian Party",
      abbr: "KAP",
      color: "#CB242A",
      wiki: 31981469,
    },
    "Animal Justice Party": {
      name: "Animal Justice Party",
      code: "AJP",
      short: "Animal Justice Party",
      abbr: "AJP",
      color: "#8e252c",
      wiki: 34735854,
    },
    "The Great Australian Party": {
      name: "The Great Australian Party",
      code: "GAP",
      short: "The Great Australian Party",
      abbr: "GAP",
      color: "#dd3333",
      wiki: 60461258,
    },
    "Liberal Democratic Party": {
      name: "Libertarian Party",
      code: "LP",
      short: "Libertarian Party",
      abbr: "LP",
      color: "#60183C",
      wiki: 3486209,
    },
    "Australian Christians": {
      name: "Australian Christians",
      code: "ACH",
      short: "Australian Christians",
      abbr: "ACH",
      color: "#f3cc13",
      wiki: 36233542,
    },
    "United Australia Party": {
      name: "United Australia Party",
      code: "UAP",
      short: "United Australia Party",
      abbr: "UAP",
      color: "#ffed00",
      wiki: 39248493,
    },
    "Sustainable Australia Party": {
      name: "Sustainable Australia Party",
      code: "SAP",
      short: "Sustainable Australia Party",
      abbr: "SAP",
      color: "#00205b",
      wiki: 29779487,
    },
    "WESTERN AUSTRALIA PARTY": {
      name: "WESTERN AUSTRALIA PARTY",
      code: "WAP",
      short: "WESTERN AUSTRALIA PARTY",
      abbr: "WAP",
      color: "#f2b63d",
      wiki: 53172518,
    },
    "Shooters, Fishers and Farmers Party": {
      name: "Shooters, Fishers and Farmers Party",
      code: "SFF",
      short: "Shooters, Fishers and Farmers Party",
      abbr: "SFF",
      color: "#007cc4",
      wiki: 1406815,
    },
    "Centre Alliance": {
      name: "Centre Alliance",
      code: "CA",
      short: "Centre Alliance",
      abbr: "CA",
      color: "#FE6707",
      wiki: 46327582,
    },
    "Independents CAN": {
      name: "Independents CAN",
      code: "ICAN",
      short: "Independents CAN",
      color: "#075266",
      wiki: 60490012,
    },
    "Reason Australia": {
      name: "Reason Australia",
      code: "RA",
      short: "Reason",
      color: "#41c2c2",
      wiki: 20270224,
    },
    "Legalise Cannabis Australia": {
      name: "Legalise Cannabis Australia",
      code: "LCA",
      short: "Legalise Cannabis Australia",
      color: "#034d40",
      wiki: 2428565,
    },
    "Australian Values Party": {
      name: "Australian Values Party",
      code: "AVP",
      short: "Australian Values Party",
      color: "#81896a",
      wiki: 70013971,
    },
    "Victorian Socialists": {
      name: "Victorian Socialists",
      code: "VS",
      short: "Victorian Socialists",
      color: "#27272a",
      wiki: 56494371,
    },
    "Drew Pavlou Democratic Alliance": {
      name: "Drew Pavlou Democratic Alliance",
      code: "DPDA",
      short: "Drew Pavlou Democratic Alliance",
      abbr: "DPDA",
      color: "#4abfac",
      wiki: 64012935,
    },
    "Australian Christian Lobby": {
      name: "Australian Christian Lobby",
      code: "ACL",
      short: "Australian Christian Lobby",
      color: "#154b68",
      wiki: 6128306,
    },
    "Australian Federation Party": {
      name: "Australian Federation Party",
      code: "FP",
      short: "Australian Federation Party",
      color: "#e3a02d",
      wiki: 63271602,
    },
    "Family First Party": {
      name: "Family First Party",
      code: "FFP",
      short: "Family First",
      color: "#C04C36",
      wiki: 957588,
    },
    "Australian Fishing and Lifestyle Party": {
      name: "Australian Fishing and Lifestyle Party",
      code: "AFLP",
      short: "AFLP",
      color: "#7fcaea",
      wiki: 23796845,
    },
    "Australian Liberty Alliance": {
      name: "Australian Liberty Alliance",
      code: "ALA",
      short: "Australian Liberty Alliance",
      color: "#10137e",
      wiki: 47413617,
    },
    "Rise Up Australia Party": {
      name: "Rise Up Australia Party",
      code: "RUAP",
      short: "Rise Up Australia Party",
      abbr: "RUAP",
      color: "#151b7d",
      wiki: 38496307,
    },
    Flux: {
      name: "Flux",
      code: "FLUX",
      short: "Flux",
      color: "#E3580D",
      wiki: 49994000,
    },
    "Socialist Alliance": {
      name: "Socialist Alliance",
      code: "SA",
      short: "Socialist Alliance",
      color: "#e21921",
      wiki: 404732,
    },
    "Australian Conservatives": {
      name: "Australian Conservatives",
      code: "AC",
      short: "Conservatives",
      color: "#1f5c8f",
      wiki: 53111569,
    },
    "Republican Party of Australia": {
      name: "Republican Party of Australia",
      code: "RPA",
      short: "Republican Party of Australia",
      color: "#e8af00",
      wiki: 16186755,
    },
    "Australian Affordable Housing Party": {
      name: "Australian Affordable Housing Party",
      code: "AAHP",
      short: "Affordable Housing Party",
      color: "#662084",
      wiki: 55282626,
    },
    "Australian Equality Party (Marriage)": {
      name: "Australian Equality Party (Marriage)",
      code: "AEP",
      short: "Equality Party",
      color: "#9e22fe",
      wiki: 45337316,
    },
    "Australian Sex Party": {
      name: "Australian Sex Party",
      short: "Sex Party",
      abbr: "ASP",
      code: "ASP",
      color: "#c70013",
      wiki: 56482886,
    },
    "Derryn Hinch's Justice Party": {
      name: "Derryn Hinch's Justice Party",
      short: "Justice Party",
      abbr: "DHJP",
      code: "DHJP",
      color: "#002f5d",
      wiki: 50210245,
    },
    "Palmer United Party": {
      name: "Palmer United Party",
      short: "Palmer United Party",
      abbr: "PUP",
      code: "PUP",
      color: "#ffed01",
    },
    "Country Alliance": {
      name: "Country Alliance",
      short: "Country Alliance",
      code: "COUNTRYALLIANCE",
      color: "#feed01",
    },
    GetUp: {
      name: "GetUp!",
      short: "GetUp!",
      abbr: "GetUp!",
      code: "GETUP",
      wiki: 2394919,
      color: "#ff671f",
    },
    "Advance Australia": {
      name: "Advance Australia",
      short: "Advance Australia",
      abbr: "Advance",
      code: "ADVANCE",
      color: "#0F2A55",
      wiki: 60657673,
    },
    "Climate 200": {
      name: "Climate 200",
      short: "Climate 200",
      code: "CLIMATE200",
      color: "#6ac2c4",
      wiki: 69003137,
    },
    "Zali Steggall": {
      name: "Zali Steggall",
      short: "Zali Steggall",
      code: "WI",
      color: "#01b4cd",
      wiki: 3342463,
    },
    "Jacqui Lambie Network": {
      name: "Jacqui Lambie Network",
      short: "Jacqui Lambie Network",
      code: "JLN",
      color: "#ffdd00",
      wiki: 48186877,
    },
    "Nick Xenophon Team": {
      name: "Nick Xenophon Team",
      short: "Nick Xenophon Team",
      code: "NXT",
      color: "#e24d25",
    },
    "David Pocock": {
      name: "David Pocock",
      short: "David Pocock",
      code: "POCOCK",
      color: "#111330",
      wiki: 16302378,
    },
    "It's Not A Race Limited": {
      name: "It's Not A Race",
      short: "It's Not A Race",
      code: "INAR",
      color: "#051bd8",
    },
    "Trumpet of Patriots": {
      name: "Trumpet of Patriots",
      short: "Trumpet of Patriots",
      code: "TOP",
      wiki: 63271602,
      color: "#ffed11",
    },
    "Australia's Voice": {
      name: "Australia's Voice",
      short: "Australia's Voice",
      code: "AV",
      wiki: 78079916,
      color: "#a60946",
    },
    "Australians for Prosperity": {
      color: "#294A3D",
      code: "A4P",
      name: "Australians for Prosperity",
      short: "Australians for Prosperity",
    },
    ACTU: {
      name: "Australian Council of Trade Unions",
      short: "ACTU",
      abbr: "ACTU",
      code: "ACTU",
      color: "#003b74",
      wiki: 351224,
    },
    "HOTHOUSEMAG PTY LTD": {
      name: "Hothousemag",
      short: "Hothousemag",
      code: "HOTHOUSE",
      color: "#fdb722",
    },
    "JOBS FOR MINING COMMUNITIES PTY LTD": {
      name: "Jobs for Mining Communities",
      short: "Jobs for Mining Communities",
      code: "JFMC",
      color: "#0f134a",
    },
    "ENERGY FOR AUSTRALIANS INCORPORATED": {
      name: "Energy for Australians",
      short: "Energy for Australians",
      code: "EFA",
      color: "#1d5949",
    },
    "Allegra Spender": {
      name: "Allegra Spender",
      short: "Allegra Spender",
      code: "SPENDER",
      color: "#25C8CF",
      wiki: 69317156,
    },
    CFMEU: {
      name: "Construction, Forestry and Maritime Employees Union",
      short: "CFMEU",
      abbr: "CFMEU",
      code: "CFMEU",
      color: "#000000",
      wiki: 2116960,
    },
    ACCI: {
      name: "Australian Chamber of Commerce and Industry",
      short: "ACCI",
      abbr: "ACCI",
      code: "ACCI",
      color: "#012169",
      wiki: 3229426,
    },
    "Clean Energy Council": {
      name: "Clean Energy Council",
      short: "Clean Energy Council",
      abbr: "CEC",
      code: "CEC",
      color: "#f47b20",
      wiki: 82497857,
    },
    "Monique Ryan": {
      name: "Monique Ryan",
      short: "Monique Ryan",
      code: "RYAN",
      color: "#00b4ce",
      wiki: 69855447,
    },
    "Regional Voices Fund Pty Ltd": {
      name: "Regional Voices Fund",
      short: "Regional Voices Fund",
      code: "RVF",
      color: "#ff7c33",
    },
    "Francine For Fairfax": {
      name: "Francine for Fairfax",
      short: "Francine for Fairfax",
      code: "FFF",
      color: "#00b5bc",
    },
    "Zoe Daniel": {
      name: "Zoe Daniel",
      short: "Zoe Daniel",
      code: "DANIEL",
      color: "#FFFFAA",
      wiki: 69460012,
    },
    "Glenn Lazarus Team": {
      name: "Glenn Lazarus Team",
      short: "Glenn Lazarus Team",
      abbr: "GLT",
      code: "GLT",
      color: "#f7a700",
      wiki: 1876887,
    },
    "The Local Party of Australia": {
      name: "The Local Party of Australia",
      short: "Local Party",
      code: "LPA",
      color: "#f76288",
      wiki: 74154855,
    },
    "NSW Nurses & Midwives Association": {
      name: "NSW Nurses & Midwives Association",
      short: "NSWNMA",
      abbr: "NSWNMA",
      code: "NSWNMA",
      color: "#0457aa",
      wiki: 5672187,
    },
    "Kylea Tink": {
      name: "Kylea Tink",
      short: "Kylea Tink",
      code: "TINK",
      color: "#102c51",
      wiki: 70084166,
    },
    "Kim for Canberra": {
      name: "Kim for Canberra",
      short: "Kim for Canberra",
      code: "KIM",
      color: "#77277c",
      wiki: 58102837,
    },
    "Sophie Scamps": {
      name: "Sophie Scamps",
      short: "Sophie Scamps",
      code: "SCAMPS",
      color: "#4CA1D1",
      wiki: 70031519,
    },
    "Peter Dutton": {
      name: "Peter Dutton",
      short: "Peter Dutton",
      code: "DUTTON",
      color: "#003873",
      wiki: 559737,
    },
    "ANIMALS AUSTRALIA": {
      name: "Animals Australia",
      short: "Animals Australia",
      code: "AA",
      color: "#e9610c",
      wiki: 37606330,
    },
    "Australian Recreational Fishers Party": {
      name: "Australian Recreational Fishers Party",
      short: "Recreational Fishers",
      abbr: "ARFP",
      code: "ARFP",
      color: "#1f92c9",
      wiki: 50701644,
    },
    "Kate Chaney": {
      name: "Kate Chaney",
      short: "Kate Chaney",
      code: "CHANEY",
      color: "#16a1b7",
      wiki: 70834884,
    },
    "Australian Youth Climate Coalition": {
      name: "Australian Youth Climate Coalition",
      short: "AYCC",
      abbr: "AYCC",
      code: "AYCC",
      color: "#1B75BC",
      wiki: 24167906,
    },
    "Angus Taylor": {
      name: "Angus Taylor",
      short: "Angus Taylor",
      code: "TAYLOR",
      color: "#1373eb",
      wiki: 40520884,
    },
    "Zoe McKenzie": {
      name: "Zoe McKenzie",
      short: "Zoe McKenzie",
      code: "MCKENZIE",
      color: "#00569f",
      wiki: 70850314,
    },
    "Rex Patrick Team": {
      name: "Rex Patrick Team",
      short: "Rex Patrick Team",
      abbr: "RPT",
      code: "RPT",
      color: "#16b7cd",
      wiki: 55689697,
    },
    "Andrew Wilkie": {
      name: "Andrew Wilkie",
      short: "Andrew Wilkie",
      code: "WILKIE",
      color: RANDOM_COLOR_MARKER,
      wiki: 697484,
    },
    "Helen Haines": {
      name: "Helen Haines",
      short: "Helen Haines",
      code: "HAINES",
      color: RANDOM_COLOR_MARKER,
      wiki: 60823557,
    },
    "Dan Tehan": {
      name: "Dan Tehan",
      short: "Dan Tehan",
      code: "TEHAN",
      color: RANDOM_COLOR_MARKER,
      wiki: 28478004,
    },
    "Andrew Hastie": {
      name: "Andrew Hastie",
      short: "Andrew Hastie",
      code: "HASTIE",
      color: RANDOM_COLOR_MARKER,
      wiki: 47872251,
    },
    "David Coleman": {
      name: "David Coleman",
      short: "David Coleman",
      code: "COLEMAN",
      color: RANDOM_COLOR_MARKER,
      wiki: 40470199,
    },
    "Dean Smith": {
      name: "Dean Smith",
      short: "Dean Smith",
      code: "SMITH",
      color: RANDOM_COLOR_MARKER,
      wiki: 35693221,
    },
    "Tony Pasin": {
      name: "Tony Pasin",
      short: "Tony Pasin",
      code: "PASIN",
      color: RANDOM_COLOR_MARKER,
      wiki: 40685710,
    },
    "Jerome Laxale": {
      name: "Jerome Laxale",
      short: "Jerome Laxale",
      code: "LAXALE",
      color: "#df3440",
      wiki: 70677286,
    },
    "Jane Hume": {
      name: "Jane Hume",
      short: "Jane Hume",
      code: "HUME",
      color: RANDOM_COLOR_MARKER,
      wiki: 51241207,
    },
    "Farming Families and Communities WA Ltd": {
      name: "Farming Families and Communities WA",
      short: "Farming Families and Communities WA",
      code: "FFCWA",
      color: RANDOM_COLOR_MARKER,
    },
    "Cherish Life Queensland Inc": {
      name: "Cherish Life Queensland",
      short: "Cherish Life Queensland",
      code: "CHERISHLIFE",
      color: "#93459A",
      wiki: 3383122,
    },
    "Voices of Fisher": {
      name: "Voices of Fisher",
      short: "Voices of Fisher",
      code: "VOF",
      color: "#218a9e",
    },
    "KP Independents Limited": {
      name: "KP Independents",
      short: "KP Independents",
      code: "KPI",
      color: "#e51e26",
    },
    "Peninsular Independent Ltd": {
      name: "Peninsular Independent",
      short: "Peninsular Independent",
      code: "PENINSULAR",
      color: "#06868f",
    },
    NEN: {
      name: "NEN",
      short: "NEN",
      code: "NEN",
      color: RANDOM_COLOR_MARKER,
    },
  };

  donorMeta = donorMeta;

  cacheFile() {
    return path.join(this.cacheDir, `AllAnnualData.zip`);
  }

  private donorReturnsCacheFile() {
    return path.join(this.cacheDir, "donor-returns.json");
  }

  /** The cached donor returns, or none when they were never downloaded. */
  protected async cachedDonorReturns(): Promise<DonorReturn[]> {
    try {
      return JSON.parse(
        await fsPromises.readFile(this.donorReturnsCacheFile(), "utf8"),
      ) as DonorReturn[];
    } catch (error) {
      this.error("No cached donor returns, donations get no return id", error);
      return [];
    }
  }

  protected override normalizeReceiver(receiver: string): string {
    receiver = receiver.trim();

    const lowerReceiver = receiver.toLowerCase();

    // thre letter ones
    if (isShortMatch("NAT", receiver)) {
      return "National Party of Australia";
    }
    if (
      isShortMatch("APL", receiver) ||
      isShortMatch("ALP", receiver) ||
      isShortMatch("LAB", receiver)
    ) {
      return "Australian Labor Party";
    }
    if (isShortMatch("LIB", receiver) || receiver === "NSW LIBERAL PARTY") {
      return "Liberal Party of Australia";
    }
    if (isShortMatch("LNP", receiver)) {
      return "Liberal National Party";
    }
    if (isShortMatch("CLP", receiver) || receiver === "CLPNT") {
      return "Country Liberal Party";
    }
    if (
      isShortMatch("ACP", receiver) ||
      isShortMatch("CEC", receiver) ||
      isShortMatch("CED", receiver)
    ) {
      return "Australian Citizens Party";
    }
    if (isShortMatch("GRN", receiver)) {
      return "Australian Greens";
    }
    if (isShortMatch("NATS-FED", receiver)) {
      return "National Party of Australia";
    }

    // others
    if (
      receiver.startsWith("Australian Christian Lobby") ||
      receiver.startsWith("The Australian Christian Lobby")
    ) {
      return "Australian Christian Lobby";
    }
    if (
      // https://en.wikipedia.org/wiki/Australian_Labor_Party#Country_Labor
      receiver.startsWith("Country Labor") ||
      receiver === "CLR-NSW" ||
      receiver.startsWith("Camden State Campaign Labor NSW") ||
      receiver.startsWith("ALP National (ALP-FED)") ||
      lowerReceiver.startsWith("progressive business") ||
      receiver.startsWith("Tasmanian Labor") ||
      /.*Labour Party.*/i.test(receiver) ||
      /.*Labor Party.*/i.test(receiver) ||
      receiver.startsWith("SA Progressive Business (ALP-SA)") ||
      receiver.startsWith("Emily's List SA (ALP-FED)") ||
      receiver.startsWith("WA Labor") ||
      receiver.startsWith("Mark Dreyfus QC MP ALP-ISAACS") ||
      /.* ALP .*/.test(receiver)
    ) {
      return "Australian Labor Party";
    }
    if (receiver.startsWith("Independents For Climate Action Now")) {
      return "Independents CAN";
    }
    if (
      lowerReceiver.startsWith("getup") ||
      lowerReceiver.startsWith("get up")
    ) {
      return "GetUp";
    }
    if (lowerReceiver.match(/^advanced? aus/) || lowerReceiver === "advance") {
      return "Advance Australia";
    }
    if (lowerReceiver.match(/^climate ?200/)) {
      return "Climate 200";
    }
    if (
      lowerReceiver.startsWith("warringah independ") ||
      lowerReceiver.includes("zali steggall")
    ) {
      return "Zali Steggall";
    }
    if (
      receiver === "ACTU" ||
      receiver.startsWith("Australian Council of Trade Unions")
    ) {
      return "ACTU";
    }
    if (
      receiver === "ACCI" ||
      receiver.includes("Chamber of Commerce and Industry")
    ) {
      return "ACCI";
    }
    // The HEMP Party renamed itself to Legalise Cannabis Australia in 2021
    if (
      receiver === "Legalise Cannabis Party" ||
      lowerReceiver.startsWith("help end marijuana prohibition")
    ) {
      return "Legalise Cannabis Australia";
    }

    if (
      receiver.startsWith("National (NSW)") ||
      receiver.toUpperCase().startsWith("NATIONAL PARTY OF AUSTRALIA") ||
      receiver.startsWith("NATS") ||
      receiver.startsWith("Nationals Party") ||
      receiver.startsWith("Nationals") ||
      receiver.startsWith("Nationls (NSW)") ||
      receiver.startsWith("NSW Nationals") ||
      receiver.startsWith("The Nationals") ||
      receiver.startsWith("National Party") ||
      receiver.startsWith("The National Party") ||
      receiver.startsWith("NP-") ||
      receiver === "South Australian National Party"
    ) {
      return "National Party of Australia";
    }
    if (receiver.startsWith("Citizens Electoral Council of Australia")) {
      return "Australian Citizens Party";
    }
    if (receiver.startsWith("Australian Conservatives")) {
      return "Australian Conservatives";
    }

    if (receiver.startsWith("VOTEFLUX.ORG")) {
      return "Flux";
    }
    if (receiver.startsWith("Rise Up Australia Party")) {
      return "Rise Up Australia Party";
    }

    if (receiver.startsWith("Australian Federation Party")) {
      return "Australian Federation Party";
    }
    if (
      receiver.startsWith("Pauline Hanson") ||
      receiver.startsWith("ON-") ||
      receiver === "ONA" ||
      receiver === "ONA - FED"
    ) {
      return "Pauline Hanson's One Nation";
    }
    if (receiver.startsWith("Shooters and Fishers Party")) {
      return "Shooters, Fishers and Farmers Party";
    }
    if (receiver.startsWith("Family First Party")) {
      return "Family First Party";
    }
    if (
      /Liberal Party.*/.test(receiver) ||
      receiver.startsWith("LIBERAL NEW SOUTH WALES") ||
      lowerReceiver.startsWith("liberal party") ||
      receiver.startsWith("LPA ") ||
      receiver.startsWith("Liberal Part of Australia") ||
      receiver.startsWith("Epping SEC Liberal NSW") ||
      receiver.startsWith("CJPW (LIB-FED)") ||
      receiver.startsWith("NSW Liberal Party (NSW Division)") ||
      receiver.startsWith("NSW Liberal Forum") ||
      receiver.startsWith("Bradfield Forum (Liberal Party of Australia)") ||
      receiver.startsWith("2010 Business Forum - Liberal Party of NSW") ||
      receiver.startsWith("Liberal Forum NSW") ||
      receiver.startsWith("Libs-NSW") ||
      receiver.startsWith("Higgins 200 Club") ||
      receiver.startsWith("Federal Liberal Party") ||
      receiver === "Willoughby Sec - Liberal Party" ||
      lowerReceiver.includes("liberal party of australia") ||
      receiver.startsWith("Liberal - NSW") ||
      receiver.startsWith("Millenium Forum - Liberal Party of NSW") ||
      receiver.startsWith("Canning Liberal Campaign") ||
      receiver.startsWith("Liberal Pary of Australia") ||
      receiver.startsWith("LP-") ||
      receiver === "STURT FEC" ||
      receiver === "Liberal Vic, Kooyong Electorate Conference" ||
      receiver === "Enterprise 500"
    ) {
      return "Liberal Party of Australia";
    }
    if (receiver.startsWith("JLN-")) {
      return "Jacqui Lambie Network";
    }
    if (
      receiver.startsWith("#Sustainable Population Party") ||
      receiver.startsWith("#Sustainable Australia") ||
      lowerReceiver.startsWith("sustainable australia") ||
      receiver === "SPP"
    ) {
      return "Sustainable Australia Party";
    }
    if (lowerReceiver.includes("greens")) {
      return "Australian Greens";
    }
    if (
      receiver.startsWith("Christian Democratic Party") ||
      receiver === "CDP"
    ) {
      return "Christian Democratic Party";
    }
    if (
      lowerReceiver.startsWith("liberal national party") ||
      receiver.startsWith("Liberal-National Party")
    ) {
      return "Liberal National Party";
    }
    if (lowerReceiver.startsWith("katter's") || receiver.startsWith("KAP")) {
      return "Katter's Australian Party";
    }
    if (
      receiver.startsWith("Palmer United Party") ||
      receiver.startsWith("PUP - Palmer United Party")
    ) {
      return "Palmer United Party";
    }

    if (lowerReceiver.includes("united australia party")) {
      return "United Australia Party";
    }
    if (lowerReceiver.includes("country liberal")) {
      return "Country Liberal Party";
    }
    if (
      lowerReceiver.startsWith("liberal democratic party") ||
      receiver === "Libertarian Party"
    ) {
      return "Liberal Democratic Party";
    }

    if (
      receiver === "Nick Xenophon Team" ||
      lowerReceiver.startsWith("xen") ||
      receiver.includes("NXT")
    ) {
      return "Nick Xenophon Team";
    }

    if (receiver.startsWith("David Pocock")) {
      return "David Pocock";
    }

    if (
      lowerReceiver.includes("not a race") ||
      lowerReceiver.includes("note a race")
    ) {
      return "It's Not A Race Limited";
    }

    if (
      lowerReceiver.includes("allegra spender") ||
      lowerReceiver.startsWith("allegra for wentworth")
    ) {
      return "Allegra Spender";
    }

    if (
      lowerReceiver.includes("monique ryan") ||
      lowerReceiver === "ryan, monique marie"
    ) {
      return "Monique Ryan";
    }

    if (lowerReceiver.includes("zoe daniel")) {
      return "Zoe Daniel";
    }

    if (lowerReceiver.startsWith("kylea tink")) {
      return "Kylea Tink";
    }

    if (lowerReceiver.includes("sophie scamps")) {
      return "Sophie Scamps";
    }

    if (lowerReceiver.includes("kate chaney")) {
      return "Kate Chaney";
    }

    if (lowerReceiver.includes("peter dutton")) {
      return "Peter Dutton";
    }

    if (lowerReceiver.includes("angus taylor")) {
      return "Angus Taylor";
    }

    if (lowerReceiver.includes("zoe mckenzie")) {
      return "Zoe McKenzie";
    }

    if (lowerReceiver.includes("andrew wilkie")) {
      return "Andrew Wilkie";
    }

    if (lowerReceiver.includes("helen haines")) {
      return "Helen Haines";
    }

    if (
      lowerReceiver.includes("daniel tehan") ||
      lowerReceiver.includes("dan tehan")
    ) {
      return "Dan Tehan";
    }

    if (lowerReceiver.includes("andrew hastie")) {
      return "Andrew Hastie";
    }

    if (lowerReceiver.includes("david coleman")) {
      return "David Coleman";
    }

    if (lowerReceiver.includes("senator dean smith")) {
      return "Dean Smith";
    }

    if (lowerReceiver.includes("antony pasin")) {
      return "Tony Pasin";
    }

    if (lowerReceiver.includes("jerome laxale")) {
      return "Jerome Laxale";
    }

    if (lowerReceiver.includes("jane hume")) {
      return "Jane Hume";
    }

    if (
      receiver === "GLT" ||
      lowerReceiver.startsWith("glenn lazarus team") ||
      lowerReceiver.startsWith("glen lazarus team")
    ) {
      return "Glenn Lazarus Team";
    }

    if (lowerReceiver.startsWith("clean energy council")) {
      return "Clean Energy Council";
    }

    if (receiver.startsWith("CFMEU") || receiver.startsWith("CFMMEU")) {
      return "CFMEU";
    }

    return receiver;
  }

  async loadYearDataToCache(): Promise<void> {
    if (this.loadedOnce) {
      this.log(
        "Skipping year data load, already ran and loaded everything at once",
      );
      return;
    }

    this.loadedOnce = true;

    const url = "https://transparency.aec.gov.au/Download/AllAnnualData";

    this.log(`Downloading all year data from ${url}...`);
    const res = await fetch(url);

    if (!res.ok) {
      throw `Unable to load ${url}: ${res.status}`;
    }

    const resBuf = await res.arrayBuffer();

    await fsPromises.writeFile(this.cacheFile(), Buffer.from(resBuf));

    // Only the links to the returns need this list, so a failure keeps the
    // previous list and does not stop the donations from loading.
    try {
      await fsPromises.writeFile(
        this.donorReturnsCacheFile(),
        JSON.stringify(await fetchDonorReturns()),
      );
    } catch (error) {
      this.error("Unable to update the donor returns", error);
    }
  }

  protected override normalizeDonor(
    donor: string,
    address: ExtractedDonationAddress,
  ): string {
    donor = super
      .normalizeDonor(donor, address)
      // replace trailing " Limited" with " Ltd"
      .replace(/ Limited$/i, " Ltd")
      .replace(/associatiion\b/i, "Association")
      .replace(/assocation\b/i, "Association")
      .replace(/associatio\b/i, "Association")
      .replace(/associoation\b/i, "Association")
      .replace(/associaton\b/i, "Association")
      .replace(/assocn\b/i, "Association")
      .replace(/assoc\b/i, "Association")
      .replace(/associaiton\b/i, "Association");

    const lowerDonor = donor.toLowerCase();

    if (donor === "Wall, Pamela") {
      return "Wall OAM, Pamela";
    }

    if (
      lowerDonor.includes("australian") &&
      /hotels?/.test(lowerDonor) &&
      /associai?ti?on/.test(lowerDonor)
    ) {
      return "Australian Hotels Association";
    }

    if (lowerDonor === "mineralogy pty ltd") {
      return "Mineralogy Pty Ltd";
    }

    if (donor.includes("Sarina Russo") && donor.includes("Job Access")) {
      return "Sarina Russo Job Access (Australia) Pty. Ltd.";
    }

    if (lowerDonor.includes("clubsnsw")) {
      return "ClubsNSW";
    }

    if (lowerDonor.includes("tabcorp")) {
      return "TABCORP HOLDINGS Ltd";
    }

    if (
      lowerDonor.includes("endeavour group") ||
      lowerDonor.includes("endeavour operating")
    ) {
      return "Endeavour Group";
    }

    if (lowerDonor.includes("500 club")) {
      return "The 500 Club";
    }

    if (
      lowerDonor.startsWith("cartwright investment corp") &&
      lowerDonor.includes("burleigh")
    ) {
      return "Cartwright Investment Corp Pty Ltd ATF Burleigh Trust";
    }

    if (
      lowerDonor.startsWith("silver river investment holdings") &&
      lowerDonor.includes("fenwick")
    ) {
      return "Silver River Investment Holdings Pty Ltd ATF Fenwick Family Trust";
    }

    if (
      lowerDonor.startsWith("altum pty") &&
      lowerDonor.includes("altum property")
    ) {
      return "Altum Pty Ltd ATF The Altum Property Unit Trust";
    }

    if (lowerDonor.startsWith("sentinel property group")) {
      return "Sentinel Property Group";
    }

    if (lowerDonor.startsWith("pratt holdings")) {
      return "Pratt Holdings Pty Ltd";
    }

    if (lowerDonor.startsWith("pfizer")) {
      return "Pfizer Australia Pty Ltd";
    }

    if (containsWords(lowerDonor, "palmer leisure")) {
      return "Palmer Leisure Australia Pty Ltd";
    }

    if (containsWords(lowerDonor, "palmer clive")) {
      return "Palmer, Clive Frederick";
    }

    if (containsWords(lowerDonor, "palmer anna")) {
      return "Palmer, Anna";
    }

    if (containsWords(lowerDonor, "hughes clive")) {
      return "Hughes, Clive";
    }

    if (lowerDonor === "westpac" || lowerDonor.startsWith("westpac ba")) {
      return "Westpac Banking Corporation";
    }

    // :harold:
    if (lowerDonor.startsWith("bus ass")) {
      return "Bus Association Victoria";
    }

    if (
      (lowerDonor.includes("shop") &&
        lowerDonor.includes("distributive") &&
        (lowerDonor.includes("allied employees") ||
          /associ?ation/.test(lowerDonor))) ||
      /^sda ?/.test(lowerDonor)
    ) {
      return "Shop, Distributive and Allied Employees' Association (SDA)";
    }

    if (
      lowerDonor === "village roadshow" ||
      /village roadshow.*ltd/.test(lowerDonor)
    ) {
      return "Village Roadshow Pty Ltd";
    }

    if (
      lowerDonor.includes("australian services union") ||
      lowerDonor.includes("australian service union") ||
      lowerDonor.startsWith("asu ") ||
      (lowerDonor.includes("australian") &&
        lowerDonor.includes("municipal") &&
        lowerDonor.includes("administrative") &&
        lowerDonor.includes("clerical"))
    ) {
      return "Australian Services Union (ASU)";
    }

    if (lowerDonor.includes("health services union")) {
      return "Health Services Union (HSU)";
    }

    if (
      /australian workers?.? union/.test(lowerDonor) ||
      lowerDonor.startsWith("austn workers union") ||
      lowerDonor.startsWith("awu ")
    ) {
      return "Australian Workers Union (AWU)";
    }

    if (lowerDonor.includes("health workers union")) {
      return "Health Workers Union (HWU)";
    }

    if (lowerDonor.includes("australian education union")) {
      return "Australian Education Union (AEU)";
    }

    if (donor === "Fire Brigade Employees' Union") {
      return "Fire Brigade Employees Union (FBEU)";
    }

    if (donor === "Queensland Hotels Association, Union of Employers") {
      return "Queensland Hotels Association, Union of Employers (QHA)";
    }

    if (
      (lowerDonor.includes("rail") &&
        lowerDonor.includes("tram") &&
        lowerDonor.includes("bus")) ||
      lowerDonor.startsWith("rtbu ")
    ) {
      return "Australian Rail Tram and Bus Industry Union (RTBU)";
    }

    if (
      lowerDonor.includes("communication") &&
      lowerDonor.includes("worker") &&
      lowerDonor.includes("union")
    ) {
      return "Communication Workers Union of Australia (CEPU)";
    }

    if (lowerDonor.includes("pharmacy guild")) {
      return "The Pharmacy Guild of Australia";
    }

    if (lowerDonor.startsWith("national tertiary education")) {
      return "National Tertiary Education Union (NTEU)";
    }
    if (
      lowerDonor.startsWith("australiasian meat industry") ||
      lowerDonor.startsWith("australasian meat industry") ||
      /^a ?m ?i ?e ?u/.test(lowerDonor) ||
      lowerDonor.endsWith(" amieu")
    ) {
      return "Australasian Meat Industry Employees Union (AMIEU)";
    }

    if (lowerDonor.startsWith("independent education union")) {
      return "Independent Education Union of Australia (IEU)";
    }
    if (
      lowerDonor.startsWith("finance sector union") ||
      lowerDonor.startsWith("fsu ")
    ) {
      return "Finance Sector Union (FSU)";
    }
    if (lowerDonor.startsWith("public service association")) {
      return "Public Service Association (PSA)";
    }
    if (
      "mining energy union"
        .split(" ")
        .every((word) => lowerDonor.includes(word))
    ) {
      return "Mining and Energy Union (MEU)";
    }

    if (lowerDonor.includes("united workers union")) {
      return "United Workers Union (UWU)";
    }
    if (lowerDonor.startsWith("association of mining and exploration")) {
      return "Association of Mining and Exploration Companies";
    }

    if (lowerDonor.startsWith("united firefighters union")) {
      return "United Firefighters Union of Australia (UFUA)";
    }
    if (lowerDonor.includes("union education foundation")) {
      return "The Union Education Foundation Ltd";
    }
    if (lowerDonor.startsWith("united voice")) {
      return "United Voice";
    }
    if (lowerDonor.startsWith("australian nursing and midwifery")) {
      return "Australian Nursing and Midwifery Federation (ANMF)";
    }
    if (
      lowerDonor.startsWith("qcu") ||
      lowerDonor.startsWith("queensland council of unions")
    ) {
      return "Queensland Council of Unions (QCU)";
    }
    if (
      lowerDonor.startsWith("maritime union") ||
      lowerDonor.startsWith("mua ")
    ) {
      return "Maritime Union of Australia (MUA)";
    }
    if (
      lowerDonor.startsWith("national union of workers") ||
      lowerDonor.startsWith("nuw ")
    ) {
      return "National Union of Workers (NUW)";
    }
    if (/\bhacsu\b|health (and|&) community services union/.test(lowerDonor)) {
      return "Health and Community Services Union (HSU)";
    }

    if (
      (lowerDonor.includes("community") &&
        lowerDonor.includes("public sector")) ||
      /^CPSU ?/i.test(lowerDonor)
    ) {
      return "Community and Public Sector Union (CPSU)";
    }
    if (
      lowerDonor.includes("australian manufacturing worker") ||
      "automotive food metals engineering printing"
        .split(" ")
        .every((word) => lowerDonor.includes(word)) ||
      /^a ?m ?w ?u ?/.test(lowerDonor)
    ) {
      return "Australian Manufacturing Workers Union (AMWU)";
    }

    if (
      (lowerDonor.includes("communications") &&
        lowerDonor.includes("electrical") &&
        lowerDonor.includes("plumbing") &&
        lowerDonor.includes("union")) ||
      lowerDonor.startsWith("cepu ")
    ) {
      return "Communications, Electrical and Plumbing Union (CEPU)";
    }

    if (
      lowerDonor.includes("electrical trades union") ||
      /^etu ?/.test(lowerDonor)
    ) {
      return "Electrical Trades Union of Australia (ETU)";
    }

    // must be before TWU
    if (/TWU ?Super/i.test(lowerDonor)) {
      return "TWU Super";
    }

    if (
      (lowerDonor.includes("transport") &&
        /workers?/.test(lowerDonor) &&
        lowerDonor.includes("union")) ||
      lowerDonor.startsWith("twu ")
    ) {
      return "Transport Workers' Union of Australia (TWU)";
    }

    if (
      (lowerDonor.includes("construction") &&
        lowerDonor.includes("forestry") &&
        lowerDonor.includes("union")) ||
      /^CFMEU ?/i.test(lowerDonor)
    ) {
      return "Construction, Forestry, Maritime, Mining & Energy Union (CFMEU)";
    }

    return donor;
  }

  async extractYearData(): Promise<ExtractedYearData[]> {
    if (this.extractedOnce) {
      this.log(
        "Skipping year data extraction, already ran and loaded everything at once",
      );
      return [];
    }

    this.extractedOnce = true;
    const records: ExtractedYearData[] = [];
    const findReturnId = createReturnIdLookup(await this.cachedDonorReturns());

    records.push(
      ...(await streamParseCsv(
        this.cacheFile(),
        /Donations Made\.csv/,
        (record) => {
          const [yearRange, donor, receiver, date, value] = record as string[];

          let isoDate = date
            ? parseDmyDate(date, "/")
            : yearRange.split("-")[0];

          // workaround for data typo
          if (isoDate.startsWith("2106")) {
            isoDate = `2016-${isoDate.substring(5)}`;
          }

          if (this.minimumProcessedYear > isoDate.substring(0, 4)) return;

          const address: DonationAddress = { [AddressField.Country]: "AU" };
          const donorType: DonorType | undefined = classifyDonorType(
            this.normalizeDonor(donor, address),
          );
          const returnId = findReturnId(yearRange, donor);

          return {
            idx: `r${records.length}`,
            [DonationField.Amount]: parseFloat(value),
            [DonationField.DonorName]: donor,
            [DonationField.Date]: isoDate,
            [DonationField.Address]: address,
            [DonationField.Receiver]: receiver as ReceiverId,
            ...(donorType !== undefined && {
              [DonationField.DonorType]: donorType,
            }),
            ...(returnId !== undefined && {
              [DonationField.SourceDocument]: String(returnId),
            }),
          };
        },
      )),
    );

    // records.push(
    //   ...(await streamParseCsv(
    //     this.cacheFile(),
    //     /Detailed Receipts\.csv/,
    //     (record) => {
    //       const [
    //         financialYear,
    //         returnType,
    //         recipientName,
    //         receivedFrom,
    //         receiptType,
    //         value,
    //       ] = record as string[];
    //
    //       const isoDate = financialYear.split("-")[0];
    //
    //       if (this.minimumProcessedYear > isoDate.substring(0, 4)) return;
    //
    //       const normalizeReceiver = this.normalizeReceiver(recipientName);
    //
    //       if (skipParties.has(normalizeReceiver)) return;
    //
    //       if (!this.parties[normalizeReceiver]) return;
    //
    //       return {
    //         idx: `r${records.length}`,
    //         amount: parseFloat(value),
    //         donor: receivedFrom,
    //         date: isoDate,
    //         address: { country: "AU" },
    //         receiver: normalizeReceiver,
    //       };
    //     },
    //   )),
    // );

    return records;
  }
}

const streamParseCsv = async (
  filePath: string,
  pattern: RegExp,
  cb: (record: string[]) => ExtractedYearData | undefined,
) => {
  const deferred = new Deferred<ExtractedYearData[]>();
  const records: ExtractedYearData[] = [];

  // parse donations made csv in zip file
  const csvInZipStream = fs
    .createReadStream(filePath)
    .pipe(unzipper.ParseOne(pattern));

  const parser = parse({
    delimiter: ",",
    fromLine: 2, // Skip the header line
    relax_column_count: true,
  });

  parser.on("end", function () {
    console.log("got donations", records.length);
    deferred.resolve(records);
  });

  // Use the readable stream api to consume records
  parser.on("readable", () => {
    let record: unknown;
    while ((record = parser.read()) !== null) {
      if (!record) continue;

      const extracted = cb(record as string[]);
      if (!extracted) continue;
      records.push(extracted);
    }
  });

  // Catch any error
  parser.on("error", function (err) {
    console.error(err.message);
    deferred.reject(err);
  });

  console.log("streaming csv in zip file to csv parser");
  csvInZipStream.pipe(parser);

  return deferred.promise;
};
