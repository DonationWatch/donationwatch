import type { ReceiverId } from "@donationwatch/core/types/donation";

import { TrackedCountry } from "@donationwatch/core/types/country";
import {
  AddressField,
  DonationField,
  DonationType,
} from "@donationwatch/core/types/donation";
import { DonorType } from "@donationwatch/core/types/donor";
import { COUNTRY_CONFIG } from "@donationwatch/core/utils/country-config";
import { currentYear, fillYears } from "@donationwatch/core/utils/date";
import { execFileSync } from "child_process";
import fs from "fs/promises";
import path from "path";

import type { ExtractedYearData, PartyConfig } from "../data-loader";

import { parseLocaleAmount } from "../amount";
import { DataLoader } from "../data-loader";
import { RANDOM_COLOR_MARKER } from "../util";
import { donorMeta } from "./donor-meta";

// The page that links the register of each year. A register is replaced by a
// new file with a new name on every update, so the links are read from here.
const SOURCE_PAGE_URL = COUNTRY_CONFIG[TrackedCountry.italy].source.url;
const FETCH_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
};
const REGISTER_LINK_REGEX = /href="([^"]*_dal_0101(\d{4})[^"]*\.pdf)"/gi;

/** Finds the register PDF of each year in the HTML of the source page. */
export const extractRegisterUrls = (
  html: string,
  baseUrl: string = SOURCE_PAGE_URL,
): Map<string, string> => {
  const urls = new Map<string, string>();
  for (const [, href, year] of html.matchAll(REGISTER_LINK_REGEX)) {
    urls.set(year, new URL(href.replaceAll("&amp;", "&"), baseUrl).href);
  }
  return urls;
};

interface ParsedPdfRow {
  party: string;
  dateErog?: string;
  year?: string;
  transDate?: string;
  donors: string[];
  numDonors: number;
  amount?: number;
  inKind: boolean;
  notes: string[];
}

const CANCELLED_NOTE_REGEX = /annullat|invio errato|restituit/i;
const RESTORED_NOTE_REGEX = /ripristinat/i;
const STATE_FUNDING_REGEX =
  /\b2\s*X\s*(?:1000|MILLE|100)\b|\bECONOMIA E FINANZE\b|^MEF\b|\bAGENZI[AE] ED ENTI (?:DELLA )?FISCALIT/i;
const XML_TEXT_LINE_REGEX =
  /^<text top="(\d+)" left="(\d+)"[^>]*>(.*)<\/text>$/;

function unescapeXmlText(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .trim();
}

export class ItLoader extends DataLoader {
  donorMeta = donorMeta;
  private extractedByPdfYearPromise?: Promise<Map<string, ExtractedYearData[]>>;
  private registerUrlsPromise?: Promise<Map<string, string>>;
  private swappedNameCanonicalMap = new Map<string, string>();

  constructor() {
    super("IT", TrackedCountry.italy);
  }

  parties: Record<string, PartyConfig> = {
    PD: {
      code: "PD",
      name: "Partito Democratico",
      short: "PD",
      color: "#38a434",
      wiki: 9034086,
    },
    M5S: {
      code: "M5S",
      name: "Movimento 5 Stelle",
      short: "M5S",
      color: "#F2CB13",
      wiki: 24587131,
    },
    FDI: {
      code: "FDI",
      name: "Fratelli d'Italia",
      short: "FdI",
      color: "#0B3B6A",
      wiki: 37973241,
    },
    FI: {
      code: "FI",
      name: "Forza Italia",
      short: "Forza Italia",
      color: "#03649f",
      wiki: 40545644,
    },
    LEGA: {
      code: "LEGA",
      name: "Lega per Salvini Premier",
      short: "Lega",
      color: "#203087",
      wiki: 61745818,
    },
    IV: {
      code: "IV",
      name: "Italia Viva",
      short: "Italia Viva",
      color: "#f5007d",
      wiki: 61803557,
    },
    AZ: {
      code: "AZ",
      name: "Azione",
      short: "Azione",
      color: "#312287",
      wiki: 61705711,
    },
    PEU: {
      code: "PEU",
      name: "+Europa",
      short: "+Europa",
      color: "#ffc119",
      wiki: 55871578,
    },
    NM: {
      code: "NM",
      name: "Noi Moderati",
      short: "Noi Moderati",
      color: "#212f5a",
      wiki: 71502376,
    },
    SCN: {
      code: "SCN",
      name: "Sud chiama Nord",
      short: "Sud chiama Nord",
      color: "#ffd533",
      wiki: 71847460,
    },
    CAMB: {
      code: "CAMB",
      name: "Cambiamo!",
      short: "Cambiamo!",
      color: "#f06b33",
      wiki: 61492925,
    },
    "SÜDTIROLER VOLKSPARTEI": {
      code: "SVP",
      name: "Südtiroler Volkspartei",
      short: "SVP",
      color: "#dc0d26",
      wiki: 424756,
    },
    LEGANORD: {
      code: "LEGANORD",
      name: "Lega Nord",
      short: "Lega Nord",
      color: "#232176",
      wiki: 357391,
    },
    SI: {
      code: "SI",
      name: "Sinistra Italiana",
      short: "Sinistra Italiana",
      color: "#ef3e3e",
      wiki: 48478503,
    },
    VERDI: {
      code: "EV",
      name: "Europa Verde",
      short: "Europa Verde",
      color: "#57b35d",
      wiki: 60419075,
    },
    "ASSOCIAZIONE AGENDA": {
      code: "AGENDA",
      name: "Associazione Agenda",
      short: "Associazione Agenda",
      color: RANDOM_COLOR_MARKER,
    },
    "CORAGGIO ITALIA": {
      code: "CI",
      name: "Coraggio Italia",
      short: "Coraggio Italia",
      color: "#e6007e",
      wiki: 67777131,
    },
    "SICILIA VERA": {
      code: "SICVERA",
      name: "Sicilia Vera",
      short: "Sicilia Vera",
      wiki: 71577804,
      color: "#d00019",
    },
    "COMITATO GIOVANNI TOTI LIGURIA": {
      code: "TOTI",
      name: "Comitato Giovanni Toti Liguria",
      short: "Toti Liguria",
      color: RANDOM_COLOR_MARKER,
    },
    "NOI CON L'ITALIA": {
      code: "NCI",
      name: "Noi con l'Italia",
      short: "Noi con l'Italia",
      color: "#236186",
      wiki: 56089870,
    },
    "ASSOCIAZIONE ROUSSEAU": {
      code: "ROUSSEAU",
      name: "Associazione Rousseau",
      short: "Associazione Rousseau",
      color: RANDOM_COLOR_MARKER,
    },
    "VERDI DEL SUDTIROLO": {
      code: "VERDISUDTIROLO",
      name: "Verdi Grüne Vërc - Verdi del Sudtirolo",
      short: "Verdi del Sudtirolo",
      color: "#7bc242",
      wiki: 10592905,
    },
    "UNION VALDÔTAINE": {
      code: "UV",
      name: "Union Valdôtaine",
      short: "Union Valdôtaine",
      color: "#4b4d53",
      wiki: 1868499,
    },
    "ALTERNATIVA POPOLARE": {
      code: "AP",
      name: "Alternativa Popolare",
      short: "Alternativa Popolare",
      color: "#013a71",
      wiki: 53521920,
    },
    "SÜD-TIROLER FREIHEIT": {
      code: "STF",
      name: "Süd-Tiroler Freiheit",
      short: "Süd-Tiroler Freiheit",
      color: "#c00d1e",
      wiki: 16588491,
    },
    FFS: {
      code: "FFS",
      name: "Fondazione Democrazia Cristiana (già Fondazione Fiorentino Sullo)",
      short: "Fondazione Democrazia Cristiana",
      color: RANDOM_COLOR_MARKER,
    },
    "LOMBARDIA IDEALE": {
      code: "LOMBIDEALE",
      name: "Lombardia Ideale",
      short: "Lombardia Ideale",
      color: "#1f3f71",
    },
    "PARTITO AUTONOMISTA TRENTINO TIROLESE": {
      code: "PATT",
      name: "Partito Autonomista Trentino Tirolese",
      short: "PATT",
      color: "#141018",
      wiki: 9571545,
    },
    ART1: {
      code: "ART1",
      name: "Articolo Uno",
      short: "Articolo Uno",
      color: "#e41019",
      wiki: 53304815,
    },
    "COMITATO ELETTORALE CARLO CALENDA SINDACO": {
      code: "CALENDASINDACO",
      name: "Comitato Elettorale Carlo Calenda Sindaco",
      short: "Calenda Sindaco",
      color: RANDOM_COLOR_MARKER,
    },
    "TEAM K": {
      code: "TEAMK",
      name: "Team K",
      short: "Team K",
      color: "#fff200",
      wiki: 58842315,
    },
    'ASSOCIAZIONE DI PARTECIPAZIONE POLITICA "PER ELENA PRESIDENTE"': {
      code: "PERELENA",
      name: 'Associazione di Partecipazione Politica "Per Elena Presidente"',
      short: "Per Elena Presidente",
      color: RANDOM_COLOR_MARKER,
    },
    "COMITATO ELETTORALE DI GIUSEPPE SALA": {
      code: "SALASINDACO",
      name: "Comitato Elettorale di Giuseppe Sala",
      short: "Giuseppe Sala Sindaco",
      color: RANDOM_COLOR_MARKER,
    },
    PRC: {
      code: "PRC",
      name: "Partito della Rifondazione Comunista",
      short: "Rifondazione Comunista",
      color: "#d30202",
      wiki: 42034584,
    },
    "COMITATO ELETTORALE DELL'ASSOCIAZIONE IMPEGNO CIVICO LUIGI DI MAIO - CENTRO DEMOCRATICO PER LE ELEZIONI POLITICHE 2022":
      {
        code: "IC",
        name: "Impegno Civico Luigi Di Maio - Centro Democratico",
        short: "Impegno Civico",
        color: RANDOM_COLOR_MARKER,
      },
    BANDECCHI: {
      code: "BANDECCHI",
      name: "Comitato Promotore Stefano Bandecchi",
      short: "Comitato Bandecchi",
      color: RANDOM_COLOR_MARKER,
    },
    "FUER SUEDTIROL MIT WIDMANN": {
      code: "FSW",
      name: "Für Südtirol mit Widmann",
      short: "Für Südtirol mit Widmann",
      color: RANDOM_COLOR_MARKER,
    },
    "ASSOCIAZIONE CAMPOBASE": {
      code: "CAMPOBASE",
      name: "Associazione Campobase",
      short: "Campobase",
      color: "#487da5",
    },
    MODERATI: {
      code: "MODERATI",
      name: "Moderati",
      short: "Moderati",
      color: "#0091d0",
      wiki: 666680,
    },
    "ITALIA AL CENTRO": {
      code: "IAC",
      name: "Italia al Centro",
      short: "Italia al Centro",
      color: "#eb6a28",
      wiki: 70786678,
    },
    "VERDE È POPOLARE": {
      code: "VEP",
      name: "Verde è Popolare",
      short: "Verde è Popolare",
      color: RANDOM_COLOR_MARKER,
    },
    "PARTITO LIBERALDEMOCRATICO": {
      code: "PLD",
      name: "Partito Liberaldemocratico",
      short: "Partito Liberaldemocratico",
      color: "#024079",
      wiki: 79699278,
    },
    "PATTO PER L'AUTONOMIA": {
      code: "PPA",
      name: "Patto per l'Autonomia",
      short: "Patto per l'Autonomia",
      color: "#1a68a6",
      wiki: 57584686,
    },
    "FEDRIGA PRESIDENTE": {
      code: "FEDRIGA",
      name: "Fedriga Presidente",
      short: "Fedriga Presidente",
      color: RANDOM_COLOR_MARKER,
    },
    "FONDAZIONE DE GASPERI": {
      code: "FDEGASPERI",
      name: "Fondazione De Gasperi",
      short: "Fondazione De Gasperi",
      color: RANDOM_COLOR_MARKER,
    },
    "COMITATO SILVIA SALIS SINDACA": {
      code: "SALISSINDACA",
      name: "Comitato Silvia Salis Sindaca",
      short: "Silvia Salis Sindaca",
      color: "#E05A47",
    },
    "DEMOCRAZIA SOLIDALE - DEMOS": {
      code: "DEMOS",
      name: "Democrazia Solidale - DEMOS",
      short: "DEMOS",
      color: "#007f84",
      wiki: 43235864,
    },
    'COMITATO ELETTORALE PER LA LISTA CIVICA "LAVORIAMO PER MILANO CON SALA"': {
      code: "LAVORIAMOMILANOSALA",
      name: 'Comitato Elettorale per la Lista Civica "Lavoriamo per Milano con Sala"',
      short: "Lavoriamo per Milano con Sala",
      color: "#22407e",
    },
    "ASSOCIAZIONE LE CITTA' VISIBILI. DOVE INIZIA IL CAMBIAMENTO DEL PAESE": {
      code: "CITTAVISIBILI",
      name: "Associazione Le Città Visibili",
      short: "Le Città Visibili",
      color: RANDOM_COLOR_MARKER,
    },
    "MOVIMENTO ASSOCIATIVO ITALIANI ALL'ESTERO": {
      code: "MAIE",
      name: "Movimento Associativo Italiani all'Estero",
      short: "MAIE",
      color: "#004497",
      wiki: 16977186,
    },
    "L'ITALIA C'E'": {
      code: "LITALIACE",
      name: "L'Italia C'è",
      short: "L'Italia C'è",
      color: "#0050a0",
      wiki: 71511220,
    },
    "SINISTRA FUTURA PER LA FEDERAZIONE DELLA SINISTRA SARDA": {
      code: "SINISTRAFUTURA",
      name: "Sinistra Futura per la Federazione della Sinistra Sarda",
      short: "Sinistra Futura",
      color: RANDOM_COLOR_MARKER,
    },
    "RADICALI ITALIANI": {
      code: "RADICALI",
      name: "Radicali Italiani",
      short: "Radicali Italiani",
      color: "#AF1020",
      wiki: 845597,
    },
    LIBEG: {
      code: "LIBEG",
      name: "LibertàEguale",
      short: "LibertàEguale",
      color: "#8E44AD",
    },
    "FUTURO NAZIONALE CON ROBERTO VANNACCI": {
      code: "FN",
      name: "Futuro Nazionale con Roberto Vannacci",
      short: "Futuro Nazionale",
      color: RANDOM_COLOR_MARKER,
      wiki: 82315731,
    },
  };

  cacheFile(year: string): string {
    return path.join(this.cacheDir, `${year}.pdf`);
  }

  private async loadRegisterUrls(): Promise<Map<string, string>> {
    const res = await fetch(SOURCE_PAGE_URL, { headers: FETCH_HEADERS });
    if (!res.ok) {
      throw new Error(
        `Failed to fetch ${SOURCE_PAGE_URL}: ${res.status} ${res.statusText}`,
      );
    }
    const urls = extractRegisterUrls(await res.text());
    if (urls.size === 0) {
      throw new Error(
        `No register PDF links found on ${SOURCE_PAGE_URL}, the page layout may have changed`,
      );
    }
    return urls;
  }

  async loadYearDataToCache(year: string): Promise<void> {
    this.registerUrlsPromise ??= this.loadRegisterUrls();
    const url = (await this.registerUrlsPromise).get(year);
    if (!url) {
      this.warn(`[IT] No register for ${year} on ${SOURCE_PAGE_URL} yet`);
      return;
    }

    const res = await fetch(url, { headers: FETCH_HEADERS });
    if (!res.ok) {
      throw new Error(
        `Failed to fetch ${url}: ${res.status} ${res.statusText}`,
      );
    }

    // write to a temp file first so a failed download can't break the cache
    const targetFile = this.cacheFile(year);
    const partFile = `${targetFile}.part`;
    await fs.writeFile(partFile, Buffer.from(await res.arrayBuffer()));
    await fs.rename(partFile, targetFile);
  }

  async extractYearData(year: string): Promise<ExtractedYearData[]> {
    this.extractedByPdfYearPromise ??= this.extractAllCachedPdfs();
    const byYear = await this.extractedByPdfYearPromise;
    return byYear.get(year) ?? [];
  }

  private async extractAllCachedPdfs(): Promise<
    Map<string, ExtractedYearData[]>
  > {
    const result = new Map<string, ExtractedYearData[]>();
    // Track (rawParty, fullDate, donor, amount) -> first seen transmission date
    // across all PDFs in chronological order so re-transmitted batches are
    // dropped while same-transmission duplicates are preserved.
    const seenTransmissionByKey = new Map<string, string>();
    const maxBuffer = 200 * 1024 * 1024;

    const years = fillYears(
      COUNTRY_CONFIG[TrackedCountry.italy].minYear,
      currentYear(),
    );
    for (const year of years) {
      const pdfPath = this.cacheFile(year);
      try {
        await fs.access(pdfPath);
      } catch {
        result.set(year, []);
        continue;
      }

      // Needs `pdftohtml` from poppler-utils on the PATH. `-i` skips the cover
      // page image, which would otherwise be written into the cache dir.
      const xmlText = execFileSync(
        "pdftohtml",
        ["-i", "-xml", "-stdout", pdfPath],
        { encoding: "utf8", maxBuffer },
      );

      const pages = xmlText.split("<page ").slice(2); // skip XML header and page 1 (cover page)
      const parsedRows: ParsedPdfRow[] = [];

      for (const pageChunk of pages) {
        let party: string | null = null;
        let curRow: ParsedPdfRow | null = null;

        const lines = pageChunk.split("\n");
        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith("<text ")) continue;

          const match = line.match(XML_TEXT_LINE_REGEX);
          if (!match) continue;

          const top = Number(match[1]);
          const left = Number(match[2]);
          const txt = unescapeXmlText(match[3]);
          if (!txt) continue;

          // Party header: because of an iText PdfPageEvent listener leak in the
          // upstream generator, all earlier parties' headers are painted at
          // top=51, left=41 and covered by white rectangles; the last one
          // painted on the page is always the visible party header.
          if (top === 51 && left === 41) {
            party = txt;
            continue;
          }

          if (top < 65) continue;

          // Skip page number footer (e.g. "- 12 -")
          if (txt.startsWith("-") && txt.endsWith("-")) continue;

          if (left === 48) {
            if (curRow && curRow.year !== undefined) {
              parsedRows.push(curRow);
            }
            curRow = {
              party: party ?? "",
              dateErog: txt,
              donors: [],
              numDonors: 1,
              inKind: false,
              notes: [],
            };
          } else if (left === 130) {
            if (curRow === null || curRow.year !== undefined) {
              if (curRow && curRow.year !== undefined) {
                parsedRows.push(curRow);
              }
              curRow = {
                party: party ?? "",
                dateErog: undefined,
                donors: [],
                numDonors: 1,
                inKind: false,
                notes: [],
              };
            }
            curRow.year = txt;
          } else if (left === 189) {
            if (curRow) {
              curRow.transDate = txt;
            }
          } else if (left === 306) {
            if (curRow === null) {
              // Wrapped donor or co-donor spilled over from the bottom of the previous page
              const prevRow = parsedRows.at(-1);
              if (prevRow) {
                prevRow.donors.push(txt);
              }
            } else {
              curRow.donors.push(txt);
            }
          } else if (left === 568) {
            if (curRow) {
              curRow.numDonors = parseInt(txt, 10) || 1;
            }
          } else if (left === 627) {
            if (curRow) {
              curRow.amount = parseLocaleAmount(txt.replaceAll("€", ""), {
                decimal: ",",
              });
            }
          } else if (left === 767) {
            if (curRow) {
              curRow.inKind = txt.toLowerCase() === "si";
            }
          } else if (left === 857) {
            if (curRow === null) {
              const prevRow = parsedRows.at(-1);
              if (prevRow) {
                prevRow.notes.push(txt);
              }
            } else {
              curRow.notes.push(txt);
            }
          }
        }

        if (curRow && curRow.year !== undefined) {
          parsedRows.push(curRow);
        }
      }

      const yearDonations: ExtractedYearData[] = [];
      let rowIdx = 0;

      for (const row of parsedRows) {
        if (!row.party || row.amount === undefined || isNaN(row.amount)) {
          continue;
        }

        const noteStr = row.notes.join(" ").trim();
        if (
          noteStr &&
          CANCELLED_NOTE_REGEX.test(noteStr) &&
          !RESTORED_NOTE_REGEX.test(noteStr)
        ) {
          continue;
        }

        const donorName =
          row.numDonors > 1
            ? row.donors.join(" / ").trim()
            : row.donors.join(" ").trim();
        if (!donorName) continue;

        // Exclude state 2x1000 / MEF tax-allocation payouts and intra-party branch transfers
        if (
          STATE_FUNDING_REGEX.test(donorName) ||
          this.isIntraPartyTransfer(donorName, row.party)
        ) {
          continue;
        }

        if (row.dateErog !== undefined) {
          const dedupKey = [
            row.party.toUpperCase().replace(/\s+/g, " ").trim(),
            row.dateErog,
            donorName.toUpperCase().replace(/\s+/g, " ").trim(),
            row.amount.toFixed(2),
          ].join("|");
          const transDate = row.transDate ?? "";
          const firstSeenTrans = seenTransmissionByKey.get(dedupKey);

          if (firstSeenTrans === undefined) {
            seenTransmissionByKey.set(dedupKey, transDate);
          } else if (firstSeenTrans !== transDate) {
            // Re-transmitted in a subsequent monthly filing -> skip duplicate
            continue;
          }
        }

        const formattedDate = this.parseDate(row.dateErog, row.year || year);

        yearDonations.push({
          idx: `${year}-r${rowIdx++}`,
          [DonationField.Date]: formattedDate,
          [DonationField.Amount]: row.amount,
          [DonationField.DonorName]: donorName,
          [DonationField.Receiver]: row.party as ReceiverId,
          [DonationField.Address]: {
            [AddressField.Country]: "IT",
          },
          [DonationField.DonorType]: this.inferDonorType(donorName),
          [DonationField.DonationType]: row.inKind
            ? DonationType.PropertyOrService
            : DonationType.Money,
        });
      }

      result.set(year, yearDonations);
    }

    // Build canonical LASTNAME FIRSTNAME map for 2-token individual names where
    // both "A B" and "B A" appear in the dataset.
    const twoTokenCounts = new Map<string, { count: number; total: number }>();
    for (const rows of result.values()) {
      for (const r of rows) {
        if (r[DonationField.DonorType] !== DonorType.Individual) continue;
        const cleaned = this.cleanDonorBase(r[DonationField.DonorName]);
        const parts = cleaned.split(" ");
        if (parts.length === 2) {
          const cur = twoTokenCounts.get(cleaned) ?? { count: 0, total: 0 };
          cur.count++;
          cur.total += r[DonationField.Amount];
          twoTokenCounts.set(cleaned, cur);
        }
      }
    }

    this.swappedNameCanonicalMap.clear();
    for (const [name, info] of twoTokenCounts.entries()) {
      const [first, second] = name.split(" ");
      const swapped = `${second} ${first}`;
      if (swapped === name) continue;
      const swappedInfo = twoTokenCounts.get(swapped);
      if (!swappedInfo) continue;

      if (
        info.count < swappedInfo.count ||
        (info.count === swappedInfo.count && info.total < swappedInfo.total)
      ) {
        this.swappedNameCanonicalMap.set(name, swapped);
      }
    }

    return result;
  }

  private cleanDonorBase(donor: string): string {
    let s = super
      .normalizeDonor(donor, { [AddressField.Country]: "IT" })
      .toUpperCase()
      .replace(/[“”"]/g, "")
      .replace(/’/g, "'")
      .replace(/A'(?=\s|$)/g, "À")
      .replace(/E'(?=\s|$)/g, "È")
      .replace(/I'(?=\s|$)/g, "Ì")
      .replace(/O'(?=\s|$)/g, "Ò")
      .replace(/U'(?=\s|$)/g, "Ù")
      .replace(
        /\bSOCIET[ÀA] PER AZIONI ABBREVIABILE IN [A-Z0-9.\s]+$/g,
        "S.P.A.",
      )
      .replace(/\bSOCIET[ÀA] PER AZIONI\b/g, "S.P.A.")
      .replace(
        /\bSOCIET[ÀA] A RESPONSABILIT[ÀA] LIMITATA SEMPLIFICATA\b/g,
        "S.R.L.S.",
      )
      .replace(/\bSOCIET[ÀA] A RESPONSABILIT[ÀA] LIMITATA\b/g, "S.R.L.")
      .replace(/\bSOCIET[ÀA] IN ACCOMANDITA SEMPLICE\b/g, "S.A.S.")
      .replace(/\bSOCIET[ÀA] IN NOME COLLETTIVO\b/g, "S.N.C.")
      .replace(/\bSOCIET[ÀA] COOPERATIVA\b/g, "SOC. COOP.")
      .replace(/(?:^|\s)SOC\.?\s*COOP\.?(?=\s|$)/g, " SOC. COOP.")
      .replace(/\s+(?:CON SOCIO UNICO|A SOCIO UNICO|UNIPERSONALE)\b/g, "")
      .replace(
        /\s+-\s+(?:ROMA|MILANO|CREMONA|ARZANO\s*\(NA\)|TORINO|NAPOLI|GENOVA|BOLOGNA|FIRENZE|BARI|PALERMO|VENEZIA|VERONA|PADOVA|BRESCIA|BERGAMO|MODENA|PARMA|REGGIO EMILIA)\b.*$/g,
        "",
      )
      .replace(/\s+/g, " ")
      .trim();

    if (s === "FINANZIARI D'INVESTIMENTO FININVEST S.P.A.") {
      s = "FINANZIARIA D'INVESTIMENTO FININVEST S.P.A.";
    } else if (
      s === "TCI - TELECOMUNICAZIONI ITALIA" ||
      s === "TCI TELECOMUNICAZIONI"
    ) {
      s = "TCI - TELECOMUNICAZIONI ITALIA SRL";
    } else if (
      s === "FONDAZIONE GIOVANNI ARVEDI E LUCIANA BRUSCHINI" ||
      s === "FONDAZIONE ARVEDI E BUSCHINI"
    ) {
      s = "FONDAZIONE GIOVANNI ARVEDI E LUCIANA BUSCHINI";
    } else if (s === "ROCCA MARIO GIANFELICE" || s === "ROCCA GIANFELICE") {
      s = "ROCCA GIANFELICE MARIO";
    } else if (s === "FASCINA MARTA") {
      s = "FASCINA MARTA ANTONIA";
    } else if (s === "BENIFEI BRANDO") {
      s = "BENIFEI BRANDO MARIA";
    } else if (s === "UNTERBERGER JULIANE") {
      s = "UNTERBERGER JULIA";
    } else if (s === "GUSMEROLI ALBERTO") {
      s = "GUSMEROLI ALBERTO LUIGI";
    } else if (s === "SCUTELLA ELISA") {
      s = "SCUTELLÀ ELISA";
    } else if (s === "FASSINO PIERO FRANCO") {
      s = "FASSINO PIERO FRANCO RODOLFO";
    } else if (s === "QUARTAPELLE LIA") {
      s = "QUARTAPELLE PROCOPIO LIA";
    }

    return s;
  }

  protected override normalizeDonor(donor: string): string {
    const cleaned = this.cleanDonorBase(donor);
    return this.swappedNameCanonicalMap.get(cleaned) ?? cleaned;
  }

  private isIntraPartyTransfer(donorName: string, rawParty: string): boolean {
    const donorNorm = this.normalizeReceiver(donorName);
    const partyNorm = this.normalizeReceiver(rawParty);

    if (donorNorm === partyNorm) return true;
    if (
      (donorNorm === "LEGA" && partyNorm === "LEGANORD") ||
      (donorNorm === "LEGANORD" && partyNorm === "LEGA")
    ) {
      return true;
    }
    if (donorNorm === "M5S" && partyNorm === "ASSOCIAZIONE ROUSSEAU") {
      return true;
    }
    return false;
  }

  protected override normalizeReceiver(receiver: string): string {
    const clean = super.normalizeReceiver(receiver);
    const upper = clean.toUpperCase().replace(/\s+/g, " ").trim();

    if (
      upper === "PEU" ||
      upper.includes("+EUROPA") ||
      upper.includes("PIU EUROPA") ||
      upper.includes("PIÙ EUROPA") ||
      upper === "+ EUROPA"
    )
      return "PEU";
    if (
      upper === "PD" ||
      upper.includes("PARTITO DEMOCRATICO") ||
      upper.startsWith("PD CIRCOLO") ||
      upper.startsWith("PD NAZIONALE") ||
      upper.startsWith("PARTITO POLITICO PD ") ||
      upper.startsWith("CIRCOLO 02PD")
    )
      return "PD";
    if (
      upper === "M5S" ||
      upper.includes("MOVIMENTO 5 STELLE") ||
      upper.includes("MOVIMENTO CINQUE STELLE") ||
      upper.includes("5 STELLE") ||
      upper === "COMITATO TOSCANA 2025" ||
      upper === "COMITATO MARCHE 2050" ||
      upper === "COMITATO VENETO 2050"
    )
      return "M5S";
    if (
      upper === "FDI" ||
      upper.includes("FRATELLI D'ITALIA") ||
      upper.includes("FRATELLI D ITALIA") ||
      upper.includes("FREATELLI DI ITALIA")
    )
      return "FDI";
    if (
      upper === "FI" ||
      upper.includes("FORZA ITALIA") ||
      upper.includes("FORZA ITALIA BERLUSCONI")
    )
      return "FI";
    if (
      upper === "LEGA" ||
      upper.includes("LEGA - SALVINI") ||
      upper.includes("SALVINI PREMIER") ||
      upper.includes("LEGA SALVINI PREMIER")
    )
      return "LEGA";
    if (upper === "IV" || upper.includes("ITALIA VIVA")) return "IV";
    if (
      upper === "AZ" ||
      upper === "AZIONE" ||
      upper.includes("AZIONI POLITICHE") ||
      upper.includes("AZIONE - ITALIA VIVA")
    )
      return "AZ";
    if (
      upper === "AVS" ||
      upper.includes("VERDI E SINISTRA") ||
      upper.includes("ALLEANZA VERDI")
    )
      return "AVS";
    if (upper === "NM" || upper.includes("NOI MODERATI")) return "NM";
    if (upper === "SCN" || upper.includes("SUD CHIAMA NORD")) return "SCN";
    if (upper === "CAMB" || upper.includes("CAMBIAMO")) return "CAMB";

    if (
      upper.startsWith("LEGA NORD") ||
      upper.startsWith("LEGA ALTO ADIGE") ||
      upper.startsWith("LEGA VALLE D'AOSTA")
    )
      return "LEGANORD";

    if (
      upper.startsWith("EUROPA VERDE") ||
      upper.startsWith("FEDERAZIONE DEI VERDI") ||
      upper.startsWith("FEDERAZIONE REGIONALE DI EUROPA VERDE")
    )
      return "VERDI";

    if (upper.startsWith("SINISTRA ITALIANA")) return "SI";
    if (upper.startsWith("ARTICOLO 1 - MOVIMENTO DEMOCRATICO")) return "ART1";
    if (upper.startsWith("PARTITO DELLA RIFONDAZIONE COMUNISTA")) return "PRC";
    if (upper.startsWith("SINISTRA CIVICA ECOLOGISTA")) return "SCEAC";
    if (upper === "STELLA ALPINA" || upper === "MOVIMENTO STELLA ALPINA")
      return "STELLAALPINA";
    if (upper.includes("LIBERT") && upper.includes("EGUALE")) return "LIBEG";
    if (
      upper.includes("FONDAZIONE FIORENTINO SULLO") ||
      upper.includes("FONDAZIONE DEMOCRAZIA CRISTIANA")
    )
      return "FFS";
    if (upper.includes("BANDECCHI") && upper.includes("COMITATO PROMOTORE"))
      return "BANDECCHI";
    if (
      upper === "VERDI GRUNE VËRC - VERDI DEL SUDTIROLO" ||
      upper === "VERDI DEL SUDTIROLO"
    )
      return "VERDI DEL SUDTIROLO";
    if (
      upper === "ORIZZONTI LIBERALI - VERSO IL PARTITO LIBERAL DEMOCRATICO" ||
      upper === "PARTITO LIBERALDEMOCRATICO"
    )
      return "PARTITO LIBERALDEMOCRATICO";
    if (upper === "IO STO CON BOLZANO (LA CIVICA)" || upper === "LA CIVICA")
      return "LA CIVICA";

    return upper;
  }

  private parseDate(
    dateErogStr: string | undefined,
    fallbackYear: string,
  ): string {
    if (!dateErogStr) return fallbackYear;
    const parts = dateErogStr.split("/");
    if (parts.length === 3) {
      const day = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10);
      const yyyy = parseInt(parts[2], 10);

      if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
        const candidate = `${parts[2]}-${parts[1].padStart(2, "0")}-${parts[0].padStart(2, "0")}`;
        if (!isNaN(new Date(candidate).getTime())) {
          return candidate;
        }
      }
      if (yyyy > 1900 && yyyy < 2100) {
        return `${yyyy}`;
      }
    }
    return fallbackYear;
  }

  private inferDonorType(donor: string): DonorType {
    const upper = donor.toUpperCase();
    if (
      upper.includes("S.P.A.") ||
      /\bSPA\b/.test(upper) ||
      upper.includes("S.R.L.") ||
      /\bSRL\b/.test(upper) ||
      upper.includes("S.R.L.S.") ||
      upper.includes("S.N.C.") ||
      upper.includes("S.A.S.") ||
      upper.includes("S.S.") ||
      upper.includes("SOC. COOP") ||
      upper.includes("SOC.COOP") ||
      upper.includes("COOPERATIVA") ||
      upper.includes("CONSORZIO") ||
      upper.includes("COMPANY") ||
      upper.includes("GROUP") ||
      upper.includes("HOLDING") ||
      upper.includes("FONDAZIONE") ||
      upper.includes("ASSOCIAZIONE") ||
      upper.includes("COMITATO") ||
      upper.includes("FEDERAZIONE") ||
      upper.includes("SINDACATO") ||
      upper.includes("UNIONE")
    ) {
      return DonorType.Company;
    }
    return DonorType.Individual;
  }
}
