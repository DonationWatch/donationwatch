import type {
  ExtractedDonationAddress,
  ReceiverId,
} from "@donationwatch/core/types/donation";
import type { ReadableStream as NodeReadableStream } from "stream/web";

import { TrackedCountry } from "@donationwatch/core/types/country";
import {
  AddressField,
  DonationField,
  DonationType,
} from "@donationwatch/core/types/donation";
import { COUNTRY_CONFIG } from "@donationwatch/core/utils/country-config";
import { parseDmyDate } from "@donationwatch/core/utils/date";
import { parse } from "csv-parse";
import { createWriteStream } from "fs";
import fs from "fs/promises";
import path from "path";
import { Readable } from "stream";
import { finished } from "stream/promises";
import unzipper from "unzipper";

import type { ExtractedYearData, PartyConfig } from "../data-loader";

import { parseLocaleAmount } from "../amount";
import { DataLoader } from "../data-loader";
import { donorMeta } from "./donor-meta";

const SOURCE_BASE_URL =
  "https://cdn.tse.jus.br/estatistica/sead/odsele/prestacao_contas_anual_partidaria";

const NULL_SENTINELS = new Set(["#NULO#", "#NE#"]);

const stripAccents = (value: string): string =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const isNullValue = (value: string | undefined): boolean => {
  if (!value) return true;
  const trimmed = value.trim();
  return trimmed === "" || NULL_SENTINELS.has(trimmed);
};

const parseBrDate = (raw: string | undefined): string | null => {
  if (isNullValue(raw)) return null;
  try {
    return parseDmyDate(raw!, "/");
  } catch {
    return null;
  }
};

const isCpfEnteredAsAmount = (rawCpf: string, amount: number): boolean => {
  const cpfDigits = rawCpf.replace(/\D/g, "");
  if (cpfDigits.length !== 11) return false;
  const amountCentavos = Math.round(amount * 100)
    .toString()
    .padStart(11, "0");
  return amountCentavos === cpfDigits;
};

const isPrivateDonationRow = (
  origemDoacao: string,
  descricaoReceita: string,
): boolean => {
  const origem = stripAccents(origemDoacao.trim()).toLowerCase();
  const receita = stripAccents(descricaoReceita.trim()).toUpperCase();

  // Keep only actual donations and member/MP contributions (exclude non-donation
  // revenue like bank interest, supplier reimbursements, asset sales, or
  // prohibited sources).
  const isDonationOrContribution =
    receita.startsWith("DOACOES") || receita.startsWith("CONTRIBUICOES");

  if (!isDonationOrContribution) return false;

  // Private individual donations/contributions
  if (origem.includes("pessoas fisicas")) {
    return true;
  }

  // Crowdfunding pass-throughs (recorded under Pessoas Jurídicas for the
  // crowdfunding platform), explicitly excluding party-to-party transfers.
  if (
    receita.includes("FINANCIAMENTO COLETIVO") &&
    origem.includes("pessoas juridicas")
  ) {
    return true;
  }

  return false;
};

const classifyDonationType = (
  naturezaRecurso: string,
  descricaoReceita: string,
): DonationType => {
  const natureza = stripAccents(naturezaRecurso.trim()).toLowerCase();
  if (natureza.includes("estimavel")) {
    return DonationType.PropertyOrService;
  }

  const receita = stripAccents(descricaoReceita.trim()).toUpperCase();
  if (receita.includes("CONTRIBUICOES - DE FILIADOS")) {
    return DonationType.MembershipFee;
  }

  return DonationType.Money;
};

// Canonical donor names keyed by accent-stripped, uppercased spelling variants.
// TSE publishes names as typed by each campaign, so the same individual often
// appears with missing accents, typos, or abbreviated middle names.
const DONOR_ALIASES: Record<string, string> = {
  // Rubens Ometto Silveira Mello
  "RUBENS OMETTO SILVEIRA MELLO": "Rubens Ometto Silveira Mello",
  "RUBENS OMETTO SILVEIRA": "Rubens Ometto Silveira Mello",
  "RUBENS OMETTO": "Rubens Ometto Silveira Mello",
  "RUBENS OMETTO SILVEIRA MELO": "Rubens Ometto Silveira Mello",
  "RUBENS OMETTO S MELLO": "Rubens Ometto Silveira Mello",
  // Beatriz Sawaya Botelho Bracher
  "BEATRIZ SAWAYA BOTELHO BRACHER": "BEATRIZ SAWAYA BOTELHO BRACHER",
  "BEATRIZ SAWAIA BOTELHO BRACHER": "BEATRIZ SAWAYA BOTELHO BRACHER",
  // Cândido Botelho Bracher
  "CANDIDO BOTELHO BRACHER": "Cândido Botelho Bracher",
  // Jayme Brasil Garfinkel
  "JAYME BRASIL GARFINKEL": "JAYME BRASIL GARFINKEL",
  "JAIME BRASIL GARFINKEL": "JAYME BRASIL GARFINKEL",
  "JAYME GARFINKEL": "JAYME BRASIL GARFINKEL",
  // Otaviano Olavo Pivetta
  "OTAVIANO OLAVO PIVETTA": "OTAVIANO OLAVO PIVETTA",
  "OTAVIANO OLAVO PIVETA": "OTAVIANO OLAVO PIVETTA",
  // Luís Eduardo Grangeiro Girão
  "LUIS EDUARDO GRANGEIRO GIRAO": "LUIS EDUARDO GRANGEIRO GIRAO",
  "LUIS EDUARDO GRANJEIRO GIRAO": "LUIS EDUARDO GRANGEIRO GIRAO",
  // Armínio Fraga Neto
  "ARMINIO FRAGA NETO": "Armínio Fraga Neto",
  // Carlos Alberto da Veiga Sicupira
  "CARLOS ALBERTO DA VEIGA SICUPIRA": "CARLOS ALBERTO DA VEIGA SICUPIRA",
  "CARLOS ALBERTO VEIGA SICUPIRA": "CARLOS ALBERTO DA VEIGA SICUPIRA",
  "CARLOS ALBERTO DA VEIGA SICUPIR": "CARLOS ALBERTO DA VEIGA SICUPIRA",
  "CARLOS ALBERTO V. SICUPIRA": "CARLOS ALBERTO DA VEIGA SICUPIRA",
  // Flávio Gurgel Rocha
  "FLAVIO GURGEL ROCHA": "Flávio Gurgel Rocha",
  // Ibaneis Rocha Barros Junior
  "IBANEIS ROCHA BARROS JUNIOR": "IBANEIS ROCHA BARROS JUNIOR",
  "IBANEIS ROCHA": "IBANEIS ROCHA BARROS JUNIOR",
  // Rodrigo Otávio Soares Pacheco
  "RODRIGO OTAVIO SOARES PACHECO": "Rodrigo Otávio Soares Pacheco",
  // Gerdau Johannpeter family
  "FREDERICO CARLOS GERDAU JOHANNPETER": "FREDERICO CARLOS GERDAU JOHANNPETER",
  "FREDERICO C. G. JOHANNPETER": "FREDERICO CARLOS GERDAU JOHANNPETER",
  "ARTHUR CHAGAS GERDAU JOHANNPETER": "ARTHUR CHAGAS GERDAU JOHANNPETER",
  "ARTHUR CHAGAS GERDAU": "ARTHUR CHAGAS GERDAU JOHANNPETER",
  // Pedro Grendene Bartelle
  "PEDRO GRENDENE BARTELLE": "PEDRO GRENDENE BARTELLE",
  "PEDRO GRENDENE BARTELLI": "PEDRO GRENDENE BARTELLE",
  // Pinheiro Koren de Lima family
  "CANDIDO PINHEIRO KOREN DE LIMA": "CÂNDIDO PINHEIRO KOREN DE LIMA",
  "CANDIDO PINHEIRO KOREN DE LIMA JUNIOR":
    "CÂNDIDO PINHEIRO KOREN DE LIMA JÚNIOR",
  "CANDIDO PINHEIRO KOREN LIMA JUNIOR": "CÂNDIDO PINHEIRO KOREN DE LIMA JÚNIOR",
  "JORGE FONTOURA PINHEIRO KOREN DE LIMA":
    "JORGE FONTOURA PINHEIRO KOREN DE LIMA",
  "JORGE FONTURA PINHEIRO KOREN DE LIMA":
    "JORGE FONTOURA PINHEIRO KOREN DE LIMA",
  "JORGE FONTOURA PINHEIRO KOREN": "JORGE FONTOURA PINHEIRO KOREN DE LIMA",
  "JORGE FONTOURA PINHO KOREN DE LIMA": "JORGE FONTOURA PINHEIRO KOREN DE LIMA",
  "ANA CHRISTINA FONTOURA KOREN DE LIMA":
    "Ana Christina Fontoura Koren de Lima",
  "ANA CHRISTINA FONTOURA KOREN": "Ana Christina Fontoura Koren de Lima",
  "ANA CHIRISTINA FONTOURA DE KOREN LIMA":
    "Ana Christina Fontoura Koren de Lima",
  // Rafael Nazareth Menin Teixeira De Souza
  "RAFAEL NAZARETH MENIN TEIXEIRA DE SOUZA":
    "Rafael Nazareth Menin Teixeira De Souza",
  "RAFAEL NAZARETH MENIN TEIXEIRA": "Rafael Nazareth Menin Teixeira De Souza",
  "RAFAEL NAZARET MENIN TEIXEIRA DE SOUZA":
    "Rafael Nazareth Menin Teixeira De Souza",
  // Valadares Gontijo family
  "ANA LUCIA RIBEIRO VALADARES GONTIJO": "ANA LÚCIA RIBEIRO VALADARES GONTIJO",
  "ANA LUCIA R. VALADARES GONTIJO": "ANA LÚCIA RIBEIRO VALADARES GONTIJO",
  "RICARDO RIBEIRO VALADARES GONTIJO": "Ricardo Ribeiro Valadares Gontijo",
  "RICARDO RIBEIRO V GONTIJO": "Ricardo Ribeiro Valadares Gontijo",
  // Etlin brothers
  "PATRICE PHILIPPE NOGUEIRA BAPTISTA ETLIN":
    "PATRICE PHILIPPE NOGUEIRA BAPTISTA ETLIN",
  "PATRICE ETLIN": "PATRICE PHILIPPE NOGUEIRA BAPTISTA ETLIN",
  "PATRICE PHILLIPPE N. B. ETLIN": "PATRICE PHILIPPE NOGUEIRA BAPTISTA ETLIN",
  "PATRICE PHILLIPPE NOGUEIRA BAPTISTA ETLIN":
    "PATRICE PHILIPPE NOGUEIRA BAPTISTA ETLIN",
  "PATRICE PHIL NOG BAPT ETLIN": "PATRICE PHILIPPE NOGUEIRA BAPTISTA ETLIN",
  "JEAN MARC ROBERT NOGUEIRA BAPTISTA ETLIN":
    "JEAN MARC ROBERT NOGUEIRA BAPTISTA ETLIN",
  "JEAN MARC ROBERT NOGUEIRA BAPT ETLIN":
    "JEAN MARC ROBERT NOGUEIRA BAPTISTA ETLIN",
  "JEAN MARC ROBERT N. B. ETLIN": "JEAN MARC ROBERT NOGUEIRA BAPTISTA ETLIN",
  "JEAN-MARC ETLIN": "JEAN MARC ROBERT NOGUEIRA BAPTISTA ETLIN",
  // Guilherme Maggi Schmidt
  "GUILHERME MAGGI SCHMIDT": "Guilherme Maggi Schmidt",
  "GUILHERME MAGGI SCHMID": "Guilherme Maggi Schmidt",
  // Elizeu Zulmar Maggi Scheffer
  "ELIZEU ZULMAR MAGGI SCHEFFER": "ELIZEU ZULMAR MAGGI SCHEFFER",
  "ELIZEU ZULMAN MAGGI SCHEFFER": "ELIZEU ZULMAR MAGGI SCHEFFER",
  "ELIZEU ZULMAR M SCHEFFER": "ELIZEU ZULMAR MAGGI SCHEFFER",
  // Lael Vieira Varella Filho
  "LAEL VIEIRA VARELLA FILHO": "LAEL VIEIRA VARELLA FILHO",
  "LAEL VIEIRA VARELA FILHO": "LAEL VIEIRA VARELLA FILHO",
};

export class BrLoader extends DataLoader {
  donorMeta = donorMeta;

  parties: Record<string, PartyConfig> = {
    PT: {
      code: "PT",
      short: "PT",
      name: "Partido dos Trabalhadores",
      color: "#e4142c",
      wiki: 224622,
    },
    PL: {
      code: "PL",
      short: "PL",
      name: "Partido Liberal",
      color: "#004f9f",
      wiki: 9373363,
    },
    MDB: {
      code: "MDB",
      short: "MDB",
      name: "Movimento Democrático Brasileiro",
      color: "#0A9246",
      wiki: 404682,
    },
    UNIÃO: {
      code: "UNIAO",
      short: "UNIÃO",
      name: "União Brasil",
      color: "#254aa5",
      wiki: 68925610,
    },
    PSD: {
      code: "PSD",
      short: "PSD",
      name: "Partido Social Democrático",
      color: "#83c34e",
      wiki: 43414895,
    },
    PP: {
      code: "PP",
      short: "PP",
      name: "Progressistas",
      color: "#234f74",
      wiki: 1109906,
    },
    REPUBLICANOS: {
      code: "REPUBLICANOS",
      short: "Republicanos",
      name: "Republicanos",
      color: "#005da9",
      wiki: 5091857,
    },
    PSB: {
      code: "PSB",
      short: "PSB",
      name: "Partido Socialista Brasileiro",
      color: "#e30016",
      wiki: 1496015,
    },
    PDT: {
      code: "PDT",
      short: "PDT",
      name: "Partido Democrático Trabalhista",
      color: "#223a7a",
      wiki: 957640,
    },
    PODE: {
      code: "PODE",
      short: "Podemos",
      name: "Podemos",
      color: "#6b2fb3",
      wiki: 9392284,
    },
    PSDB: {
      code: "PSDB",
      short: "PSDB",
      name: "Partido da Social Democracia Brasileira",
      color: "#ffcc01",
      wiki: 945655,
    },
    PSOL: {
      code: "PSOL",
      short: "PSOL",
      name: "Partido Socialismo e Liberdade",
      color: "#68008e",
      wiki: 1063759,
    },
    "PC do B": {
      code: "PCDOB",
      short: "PCdoB",
      name: "Partido Comunista do Brasil",
      color: "#da251c",
      wiki: 357590,
    },
    NOVO: {
      code: "NOVO",
      short: "NOVO",
      name: "Partido Novo",
      color: "#f3702b",
      wiki: 43596795,
    },
    AVANTE: {
      code: "AVANTE",
      short: "Avante",
      name: "Avante",
      color: "#D27901",
      wiki: 9392227,
    },
    SOLIDARIEDADE: {
      code: "SOLIDARIEDADE",
      short: "Solidariedade",
      name: "Solidariedade",
      color: "#F37021",
      wiki: 52357056,
    },
    PV: {
      code: "PV",
      short: "PV",
      name: "Partido Verde",
      color: "#00652e",
      wiki: 414987,
    },
    REDE: {
      code: "REDE",
      short: "REDE",
      name: "Rede Sustentabilidade",
      color: "#339A89",
      wiki: 50747142,
    },
    CIDADANIA: {
      code: "CIDADANIA",
      short: "Cidadania",
      name: "Cidadania",
      color: "#EC008C",
      wiki: 1483833,
    },
    PRD: {
      code: "PRD",
      short: "PRD",
      name: "Partido Renovação Democrática",
      color: "#026FC2",
      wiki: 72224358,
    },
    AGIR: {
      code: "AGIR",
      short: "Agir",
      name: "Agir",
      color: "#0033a1",
      wiki: 4505790,
    },
    MOBILIZA: {
      code: "MOBILIZA",
      short: "Mobiliza",
      name: "Mobilização Nacional",
      color: "#BF212E",
      wiki: 415028,
    },
    DC: {
      code: "DC",
      short: "DC",
      name: "Democracia Cristã",
      color: "#0b2574",
      wiki: 2228297,
    },
    PRTB: {
      code: "PRTB",
      short: "PRTB",
      name: "Partido Renovador Trabalhista Brasileiro",
      color: "#ffdf00",
      wiki: 9392127,
    },
    UP: {
      code: "UP",
      short: "UP",
      name: "Unidade Popular",
      color: "#000000",
      wiki: 63228865,
    },
    PSTU: {
      code: "PSTU",
      short: "PSTU",
      name: "Partido Socialista dos Trabalhadores Unificado",
      color: "#CC0000",
      wiki: 957633,
    },
    PCB: {
      code: "PCB",
      short: "PCB",
      name: "Partido Comunista Brasileiro",
      color: "#be0000",
      wiki: 409522,
    },
    PCO: {
      code: "PCO",
      short: "PCO",
      name: "Partido da Causa Operária",
      color: "#CE1920",
      wiki: 463098,
    },
    DEMOCRATA: {
      code: "DEMOCRATA",
      short: "Democrata",
      name: "Democrata",
      color: "#004C88",
      wiki: 52176092,
    },
    MISSÃO: {
      code: "MISSAO",
      short: "Missão",
      name: "Partido Missão",
      color: "#fbbf2b",
      wiki: 80304078,
    },
  };

  constructor() {
    super("BR", TrackedCountry.brazil);
  }

  cacheFile(year: string): string {
    return path.join(this.cacheDir, `${year}.zip`);
  }

  async loadYearDataToCache(year: string): Promise<void> {
    await fs.mkdir(this.cacheDir, { recursive: true });
    const zipPath = this.cacheFile(year);
    const url = `${SOURCE_BASE_URL}/prestacao_contas_anual_partidaria_${year}.zip`;

    const response = await fetch(url);
    if (response.status === 404) {
      this.warn(`[BR] No TSE archive available yet for ${year} (${url})`);
      return;
    }
    if (!response.ok || !response.body) {
      throw new Error(
        `Failed to download ${url}: ${response.status} ${response.statusText}`,
      );
    }

    const partPath = `${zipPath}.part`;
    const fileStream = createWriteStream(partPath);
    await finished(
      Readable.fromWeb(
        response.body as unknown as NodeReadableStream<Uint8Array>,
      ).pipe(fileStream),
    );
    await fs.rename(partPath, zipPath);
  }

  protected override normalizeDonor(
    donor: string,
    address: ExtractedDonationAddress,
  ): string {
    const normalized = super.normalizeDonor(donor, address);
    const key = stripAccents(normalized).toUpperCase();
    return DONOR_ALIASES[key] ?? normalized;
  }

  override normalizeReceiver(receiver: string): string {
    const trimmed = receiver.trim().replace(/\s+/g, " ");
    // Historical party renames / mergers in Brazil
    const renames: Record<string, string> = {
      PMDB: "MDB",
      PR: "PL",
      PRB: "REPUBLICANOS",
      PTN: "PODE",
      PEN: "PRD",
      PPS: "CIDADANIA",
      PRONA: "PL",
      PTC: "AGIR",
      PRP: "PRD",
      PPL: "PC do B",
      PHS: "PODE",
      PSC: "PODE",
      PTB: "PRD",
      PATRIOTA: "PRD",
      DEM: "UNIÃO",
      PSL: "UNIÃO",
      PROS: "SOLIDARIEDADE",
      SDD: "SOLIDARIEDADE",
      PMN: "MOBILIZA",
      PMB: "DEMOCRATA",
    };
    return renames[trimmed] ?? trimmed;
  }

  async extractYearData(year: string): Promise<ExtractedYearData[]> {
    const zipPath = this.cacheFile(year);
    try {
      await fs.access(zipPath);
    } catch {
      return [];
    }

    return this.cachedExtract(
      year,
      zipPath,
      [import.meta.filename],
      async () => {
        const directory = await unzipper.Open.file(zipPath);
        const csvEntry = directory.files.find((file) => {
          const lower = path.basename(file.path).toLowerCase();
          return (
            lower.startsWith("receita") &&
            lower.includes("brasil") &&
            lower.endsWith(".csv")
          );
        });

        if (!csvEntry) {
          this.warn(
            `[BR] No receita *BRASIL.csv found inside ${zipPath} (entries: ${directory.files.length})`,
          );
          return [];
        }

        const donations: ExtractedYearData[] = [];
        const minAmount =
          COUNTRY_CONFIG[TrackedCountry.brazil].minPublicDonationAmount;
        const decoder = new TextDecoder("iso-8859-1");

        const decodedStream = Readable.from(
          (async function* () {
            for await (const chunk of csvEntry.stream()) {
              yield decoder.decode(chunk as Uint8Array, { stream: true });
            }
            const tail = decoder.decode();
            if (tail) yield tail;
          })(),
        );

        // TSE wraps every field in double quotes separated by `;` but does not
        // escape embedded `"` inside donor names (e.g. `"PIETRO D"AGOSTIN"`).
        // Splitting on `";"` with `quote: false` handles both unescaped quotes
        // and embedded `;` inside fields.
        const parser = decodedStream.pipe(
          parse({
            delimiter: '";"',
            quote: false,
            columns: false,
            relax_column_count: true,
            skip_empty_lines: true,
            trim: true,
          }),
        );

        let colIdx: Record<string, number> | null = null;
        let rowIndex = 0;

        for await (const record of parser) {
          const fields = record as string[];
          if (fields.length > 0) {
            fields[0] = fields[0]!.replace(/^"/, "");
            fields[fields.length - 1] = fields[fields.length - 1]!.replace(
              /"$/,
              "",
            );
          }

          if (!colIdx) {
            colIdx = Object.fromEntries(fields.map((h, i) => [h, i]));
            continue;
          }

          rowIndex += 1;
          const get = (col: string): string => {
            const idx = colIdx![col];
            return idx === undefined ? "" : (fields[idx] ?? "");
          };

          const origemDoacao = get("DS_TP_ORIGEM_DOACAO");
          const descricaoReceita = get("DS_RECEITA");
          if (!isPrivateDonationRow(origemDoacao, descricaoReceita)) continue;

          const rawAmount = get("VR_RECEITA");
          if (isNullValue(rawAmount)) continue;
          const amount = parseLocaleAmount(rawAmount, { decimal: "," });
          if (!Number.isFinite(amount) || Math.abs(amount) < minAmount)
            continue;

          // Drop obvious SPCA filing errors where the donor's 11-digit CPF was
          // entered into the currency field (auto-formatted with 2 decimal digits).
          if (isCpfEnteredAsAmount(get("NR_CPF_CNPJ_DOADOR"), amount)) continue;

          const party = get("SG_PARTIDO");
          if (isNullValue(party)) continue;

          const donorName = get("NM_DOADOR");
          if (isNullValue(donorName)) continue;

          const isoDate = parseBrDate(get("DT_RECEITA"));
          if (!isoDate) continue;

          const date = this.normalizeIsoDate(isoDate);
          const donationType = classifyDonationType(
            get("DS_TP_NATUREZA_RECURSO"),
            descricaoReceita,
          );

          donations.push({
            idx: `r${rowIndex}`,
            [DonationField.Amount]: amount,
            [DonationField.Date]: date,
            [DonationField.DonorName]: donorName,
            [DonationField.Receiver]: party as ReceiverId,
            [DonationField.DonationType]: donationType,
            [DonationField.Address]: {
              [AddressField.Country]: "BR",
            },
          });
        }

        return donations;
      },
    );
  }
}
