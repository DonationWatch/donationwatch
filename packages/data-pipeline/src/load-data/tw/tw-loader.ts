import type { ReceiverId } from "@donationwatch/core/types/donation";

import { TrackedCountry } from "@donationwatch/core/types/country";
import {
  AddressField,
  DonationField,
  DonationType,
} from "@donationwatch/core/types/donation";
import { DonorType } from "@donationwatch/core/types/donor";
import { isNotNullandNotUndefined } from "@donationwatch/core/utils/array";
import { currentYear, parseRocDate } from "@donationwatch/core/utils/date";
import { smallDonorsPool } from "@donationwatch/core/utils/donor";
import { parse } from "csv-parse/sync";
import fs from "fs/promises";
import path from "path";
import unzipper from "unzipper";

import type { ExtractedYearData, PartyConfig } from "../data-loader";

import { DataLoader } from "../data-loader";
import { isValidTaiwanUbn } from "../registration-numbers";
import { RANDOM_COLOR_MARKER } from "../util";
import { donorMeta } from "./donor-meta";

/**
 * The Control Yuan (監察院) publishes the annual political donation reports of
 * all parties on its public inspection platform (政治獻金公開查閱平臺). The
 * same download is listed on data.gov.tw, e.g. dataset 175227 for ROC year
 * 113 (2024). `SearchType=4` selects party reports, `YearOrSerial` the ROC
 * year. The ZIP holds `incomes.csv` with one row per receipt.
 */
const downloadUrl = (rocYear: number) =>
  `https://ardata.cy.gov.tw/api/v1/Search/download?ElectionName=&ElectionArea=&AccountNumber=&YearOrSerial=${rocYear}&Version=&SearchType=4&DownloadType=3`;

const ROC_YEAR_OFFSET = 1911;

/**
 * Individual donations below this amount (NT$) are pooled per party and year,
 * together with the anonymous donations. The source names every donor, down to NT$100 gifts, but only with a
 * masked ID number, so small donors are mostly private people that cannot be
 * told apart by name. Party totals stay the same.
 */
export const TW_NAMED_INDIVIDUAL_MIN_AMOUNT = 10_000;

/** Income categories ("收支科目") of the party reports. */
type TwIncomeCategory =
  | "個人捐贈收入"
  | "營利事業捐贈收入"
  | "人民團體捐贈收入"
  | "匿名捐贈收入"
  | "其他收入"
  | "其它收入";

/**
 * Donations by donor type. Other income (bank interest and the like) is not a
 * donation and is left out.
 */
const DONOR_TYPES: Partial<Record<TwIncomeCategory, DonorType>> = {
  個人捐贈收入: DonorType.Individual,
  營利事業捐贈收入: DonorType.Company,
  人民團體捐贈收入: DonorType.UnincorporatedAssociation,
  匿名捐贈收入: DonorType.AnonymizedDonor,
};

/**
 * Party renames. The reports keep the name the party had in that year, so the
 * old names are mapped to the current one.
 */
const RENAMED_PARTIES: Record<string, string> = {
  基進側翼政團: "台灣基進",
  台灣團結聯盟: "台聯黨",
  綠黨: "台灣綠黨",
  臺灣雙語無法黨: "臺灣SoR無法黨",
};

/** A row of `incomes.csv`. Columns missing in older years are undefined. */
export interface TwIncomeRow {
  "擬參選人／政黨": string;
  交易日期: string;
  收支科目: string;
  "捐贈者／支出對象": string;
  "身分證／統一編號": string;
  收入金額: string;
  存入專戶日期?: string;
  "返還/繳庫"?: string;
  金錢類?: string;
}

export class TwLoader extends DataLoader {
  constructor() {
    super("TW", TrackedCountry.taiwan);
  }

  parties: Record<string, PartyConfig> = {
    民主進步黨: {
      color: "#1B9431",
      code: "DPP",
      short: "DPP",
      name: "Democratic Progressive Party (民主進步黨)",
      abbr: "DPP",
      wiki: 8845,
    },
    中國國民黨: {
      color: "#000099",
      code: "KMT",
      short: "KMT",
      name: "Kuomintang (中國國民黨)",
      abbr: "KMT",
      wiki: 16903,
    },
    台灣民眾黨: {
      color: "#28C7C7",
      code: "TPP",
      short: "TPP",
      name: "Taiwan People's Party (台灣民眾黨)",
      abbr: "TPP",
      wiki: 61411041,
    },
    時代力量: {
      color: "#FFE31A",
      code: "NPP",
      short: "NPP",
      name: "New Power Party (時代力量)",
      abbr: "NPP",
      wiki: 47351118,
    },
    台灣基進: {
      color: "#A73F24",
      code: "TSP",
      short: "TSP",
      name: "Taiwan Statebuilding Party (台灣基進)",
      abbr: "TSP",
      wiki: 62804374,
    },
    新黨: {
      color: "#FFD700",
      code: "NP",
      short: "New Party",
      name: "New Party (新黨)",
      abbr: "NP",
      wiki: 61920,
    },
    民國黨: {
      color: "#FCC800",
      code: "MKT",
      short: "Minkuotang",
      name: "Minkuotang (民國黨)",
      abbr: "MKT",
      wiki: 46233909,
    },
    國會政黨聯盟: {
      color: RANDOM_COLOR_MARKER,
      code: "CPA",
      short: "Congress Party Alliance",
      name: "Congress Party Alliance (國會政黨聯盟)",
      wiki: 59968234,
    },
    親民黨: {
      color: "#FF6310",
      code: "PFP",
      short: "PFP",
      name: "People First Party (親民黨)",
      abbr: "PFP",
      wiki: 130747,
    },
    小民參政歐巴桑聯盟: {
      color: "#EBE4CD",
      code: "OBASANG",
      short: "Obasang",
      name: "Taiwan Obasang Political Equality Party (小民參政歐巴桑聯盟)",
      wiki: 75994251,
    },
    台聯黨: {
      color: RANDOM_COLOR_MARKER,
      code: "TSU",
      short: "TSU",
      name: "Taiwan Solidarity Party (台聯黨)",
      abbr: "TSU",
      wiki: 130811,
    },
    中華統一促進黨: {
      color: "#253686",
      code: "CUPP",
      short: "CUPP",
      name: "Chinese Unification Promotion Party (中華統一促進黨)",
      abbr: "CUPP",
      wiki: 59297746,
    },
    台灣綠黨: {
      color: "#3AB483",
      code: "GPT",
      short: "Green Party",
      name: "Green Party Taiwan (台灣綠黨)",
      wiki: 130882,
    },
    安定力量: {
      color: RANDOM_COLOR_MARKER,
      code: "STABLE",
      short: "安定力量",
      name: "安定力量",
    },
    中華梅花黨: {
      color: RANDOM_COLOR_MARKER,
      code: "PLUM",
      short: "中華梅花黨",
      name: "中華梅花黨",
    },
    一邊一國行動黨: {
      color: "#17B4BB",
      code: "TAPA",
      short: "TAPA",
      name: "Taiwan Action Party Alliance (一邊一國行動黨)",
      abbr: "TAPA",
      wiki: 61547035,
    },
    台澎黨: {
      color: RANDOM_COLOR_MARKER,
      code: "TAIPENGDANG",
      short: "台澎黨",
      name: "台澎國際法法理建國黨",
    },
    中國國花黨: {
      color: RANDOM_COLOR_MARKER,
      code: "GUOHUA",
      short: "中國國花黨",
      name: "中國國花黨",
    },
    無黨團結聯盟: {
      color: "#C20F51",
      code: "NPSU",
      short: "NPSU",
      name: "Non-Partisan Solidarity Union (無黨團結聯盟)",
      abbr: "NPSU",
      wiki: 1256879,
    },
    中國庶民黨: {
      color: RANDOM_COLOR_MARKER,
      code: "SHUMIN",
      short: "中國庶民黨",
      name: "中國庶民黨",
    },
    信心希望聯盟: {
      color: RANDOM_COLOR_MARKER,
      code: "FHL",
      short: "Faith and Hope League",
      name: "Faith and Hope League (信心希望聯盟)",
      wiki: 53424113,
    },
    台灣維新: {
      color: "#5B4399",
      code: "TRP",
      short: "Taiwan Renewal Party",
      name: "Taiwan Renewal Party (台灣維新)",
    },
    社會民主黨: {
      color: RANDOM_COLOR_MARKER,
      code: "SDP",
      short: "SDP",
      name: "Social Democratic Party (社會民主黨)",
      abbr: "SDP",
      wiki: 59150712,
    },
    自由台灣黨: {
      color: "#E04155",
      code: "FTP",
      short: "Free Taiwan Party",
      name: "Free Taiwan Party (自由台灣黨)",
      wiki: 59328417,
    },
    左翼聯盟: {
      color: RANDOM_COLOR_MARKER,
      code: "LEFT",
      short: "左翼聯盟",
      name: "左翼聯盟",
    },
    統一聯盟黨: {
      color: RANDOM_COLOR_MARKER,
      code: "UNIFICATION",
      short: "統一聯盟黨",
      name: "統一聯盟黨",
    },
    臺灣SoR無法黨: {
      color: "#F3A49B",
      code: "SOR",
      short: "SoR",
      name: "FoRmosan SoR Party (臺灣SoR無法黨)",
      wiki: 80012397,
    },
    合一行動聯盟: {
      color: RANDOM_COLOR_MARKER,
      code: "HEYI",
      short: "合一行動聯盟",
      name: "合一行動聯盟",
    },
    綠黨社會民主黨聯盟: {
      color: RANDOM_COLOR_MARKER,
      code: "GSDA",
      short: "綠黨社會民主黨聯盟",
      name: "綠黨社會民主黨聯盟",
    },
    台灣澎友黨: {
      color: RANDOM_COLOR_MARKER,
      code: "PENGYOU",
      short: "台灣澎友黨",
      name: "台灣澎友黨",
    },
    喜樂島聯盟: {
      color: "#009E96",
      code: "FA",
      short: "Formosa Alliance",
      name: "Formosa Alliance (喜樂島聯盟)",
      wiki: 57344043,
    },
  };

  donorMeta = donorMeta;

  cacheFile(year: string) {
    return path.join(this.cacheDir, `incomes-${year}.csv`);
  }

  async loadYearDataToCache(year: string): Promise<void> {
    // Parties file a year's report after it ends; the platform answers a
    // request for a year without reports with HTTP 500.
    if (Number(year) >= Number(currentYear())) {
      this.log(`No party reports for ${year} yet, skipping`);
      return;
    }
    const url = downloadUrl(Number(year) - ROC_YEAR_OFFSET);
    this.log("Fetching", url);
    const res = await fetch(url);
    if (!res.ok) {
      if (res.status === 500 && Number(year) === Number(currentYear()) - 1) {
        this.log(`No party reports for ${year} yet (HTTP 500), skipping`);
        return;
      }
      throw new Error(`Fetching ${url} failed: ${res.status}`);
    }

    const zip = await unzipper.Open.buffer(
      Buffer.from(await res.arrayBuffer()),
    );
    const incomes = zip.files.find((file) => file.path === "incomes.csv");
    if (!incomes) {
      throw new Error(`No incomes.csv in ${url}`);
    }
    await fs.writeFile(this.cacheFile(year), await incomes.buffer());
  }

  protected override normalizeReceiver(receiver: string): string {
    const normalized = super.normalizeReceiver(receiver);
    return RENAMED_PARTIES[normalized] ?? normalized;
  }

  /** The transaction date, else the date it reached the party's account. */
  private rowDate(row: TwIncomeRow, year: string): string {
    for (const value of [row.交易日期, row.存入專戶日期]) {
      try {
        if (value) return parseRocDate(value);
      } catch {
        // try the next date
      }
    }
    this.warn("No valid date, using the report year", row);
    return year;
  }

  public transformRawDonation(
    row: TwIncomeRow,
    year: string,
    idx: number,
  ): ExtractedYearData | undefined {
    const donorType = DONOR_TYPES[row.收支科目.trim() as TwIncomeCategory];
    if (donorType === undefined) return;
    // returned to the donor or paid to the treasury, so the party kept nothing
    if (row["返還/繳庫"]?.trim()) return;

    const amount = parseFloat(row.收入金額.replace(/,/g, ""));
    const registrationNumber = row["身分證／統一編號"].trim();
    const date = this.rowDate(row, year);
    const receiver = this.normalizeReceiver(row["擬參選人／政黨"]);
    const isPooled =
      donorType === DonorType.AnonymizedDonor ||
      (donorType === DonorType.Individual &&
        amount < TW_NAMED_INDIVIDUAL_MIN_AMOUNT);

    return {
      idx: `r${idx}`,
      [DonationField.Amount]: amount,
      [DonationField.DonorName]: isPooled
        ? smallDonorsPool(
            date.slice(0, 4),
            this.parties[receiver]?.code ?? receiver,
          )
        : row["捐贈者／支出對象"],
      [DonationField.DonorType]: donorType,
      [DonationField.Date]: date,
      [DonationField.Address]: { [AddressField.Country]: "TW" },
      [DonationField.Receiver]: receiver as ReceiverId,
      [DonationField.DonationType]:
        row.金錢類?.trim() === "非金錢"
          ? DonationType.PropertyOrService
          : DonationType.Money,
      // individuals' ID numbers are masked; only business numbers are public
      ...(!isPooled &&
      donorType !== DonorType.Individual &&
      isValidTaiwanUbn(registrationNumber)
        ? { [DonationField.DonorRegistrationNumber]: registrationNumber }
        : undefined),
    };
  }

  async extractYearData(year: string): Promise<ExtractedYearData[]> {
    const csv = await this.cachedYearData(year);
    if (!csv) return [];

    // Some address fields open a quote they never close, and no field quotes
    // a comma, so quotes are read as plain text.
    const rows = parse(csv, {
      bom: true,
      quote: false,
      columns: true,
      skip_empty_lines: true,
      relax_column_count: true,
    }) as TwIncomeRow[];

    return rows
      .map((row, idx) => this.transformRawDonation(row, year, idx))
      .filter(isNotNullandNotUndefined);
  }
}
