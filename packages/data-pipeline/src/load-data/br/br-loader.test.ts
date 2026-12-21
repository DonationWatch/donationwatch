import {
  AddressField,
  DonationField,
  DonationType,
} from "@donationwatch/core/types/donation";
import fs from "fs/promises";
import os from "os";
import path from "path";
import { Readable } from "stream";
import unzipper from "unzipper";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import type { ExtractedYearData } from "../data-loader";

import { BrLoader } from "./br-loader";

const COLUMNS = [
  "SG_PARTIDO",
  "DS_TP_ORIGEM_DOACAO",
  "DS_RECEITA",
  "DS_TP_NATUREZA_RECURSO",
  "NR_CPF_CNPJ_DOADOR",
  "NM_DOADOR",
  "DT_RECEITA",
  "VR_RECEITA",
] as const;

type Row = Record<(typeof COLUMNS)[number], string>;

const row = (fields: Partial<Row> = {}): Row => ({
  SG_PARTIDO: "PT",
  DS_TP_ORIGEM_DOACAO: "Pessoas Físicas",
  DS_RECEITA: "DOAÇÕES - DE PESSOAS FÍSICAS",
  DS_TP_NATUREZA_RECURSO: "Financeiro",
  NR_CPF_CNPJ_DOADOR: "12345678901",
  NM_DOADOR: "JOÃO DA SILVA",
  DT_RECEITA: "15/03/2023",
  VR_RECEITA: "10.000,50",
  ...fields,
});

/** A TSE file: every field in double quotes, `;` between them, ISO-8859-1. */
const tseCsv = (rows: Row[]): Buffer =>
  Buffer.from(
    [COLUMNS, ...rows.map((r) => COLUMNS.map((column) => r[column]))]
      .map((fields) => fields.map((field) => `"${field}"`).join(";"))
      .join("\n"),
    "latin1",
  );

let loader: BrLoader;
let cacheDir: string;

/** Runs `extractYearData` on a zip that holds `files`, without the extract cache. */
const extract = async (
  files: { path: string; content: Buffer }[],
): Promise<ExtractedYearData[]> => {
  await fs.writeFile(loader.cacheFile("2023"), "");
  vi.spyOn(unzipper.Open, "file").mockResolvedValue({
    files: files.map(({ path: filePath, content }) => ({
      path: filePath,
      // split mid-file, so a multi-byte decode would break across chunks
      stream: () =>
        Readable.from([
          content.subarray(0, content.length / 2),
          content.subarray(content.length / 2),
        ]),
    })),
  } as unknown as unzipper.CentralDirectory);
  return loader.extractYearData("2023");
};

const extractRows = (rows: Row[]) =>
  extract([
    { path: "leiame.pdf", content: Buffer.from("") },
    {
      path: "receita_anual_partidaria_2023_BRASIL.csv",
      content: tseCsv(rows),
    },
  ]);

beforeEach(async () => {
  loader = new BrLoader();
  cacheDir = await fs.mkdtemp(path.join(os.tmpdir(), "br-loader-"));
  (loader as unknown as { cacheDir: string }).cacheDir = cacheDir;
  vi.spyOn(
    loader as unknown as {
      cachedExtract: (
        name: string,
        sourceFile: string,
        codeFiles: string[],
        extract: () => Promise<unknown>,
      ) => Promise<unknown>;
    },
    "cachedExtract",
  ).mockImplementation((_name, _sourceFile, _codeFiles, run) => run());
});

afterEach(async () => {
  await fs.rm(cacheDir, { recursive: true, force: true });
});

describe("BR loader extractYearData", () => {
  test("reads an ISO-8859-1 row into a donation", async () => {
    const [donation, ...rest] = await extractRows([row()]);

    expect(rest).toEqual([]);
    expect(donation).toEqual({
      idx: "r1",
      [DonationField.Amount]: 10_000.5,
      [DonationField.Date]: "2023-03-15",
      [DonationField.DonorName]: "JOÃO DA SILVA",
      [DonationField.Receiver]: "PT",
      [DonationField.DonationType]: DonationType.Money,
      [DonationField.Address]: { [AddressField.Country]: "BR" },
    });
  });

  test("keeps unescaped quotes and semicolons inside a donor name", async () => {
    const donations = await extractRows([
      row({ NM_DOADOR: 'PIETRO D"AGOSTIN' }),
      row({ NM_DOADOR: "SILVA; SOUZA E CIA" }),
    ]);

    expect(donations.map((d) => d[DonationField.DonorName])).toEqual([
      'PIETRO D"AGOSTIN',
      "SILVA; SOUZA E CIA",
    ]);
    // a shifted column would end up in the amount or the party
    expect(donations.map((d) => d[DonationField.Amount])).toEqual([
      10_000.5, 10_000.5,
    ]);
  });

  test("keeps private donations, member contributions and crowdfunding only", async () => {
    const donations = await extractRows([
      row({ NM_DOADOR: "DONATION" }),
      row({
        NM_DOADOR: "MEMBER",
        DS_RECEITA: "CONTRIBUIÇÕES - DE FILIADOS",
      }),
      row({
        NM_DOADOR: "CROWDFUNDING PLATFORM",
        DS_TP_ORIGEM_DOACAO: "Pessoas Jurídicas",
        DS_RECEITA: "DOAÇÕES - FINANCIAMENTO COLETIVO",
      }),
      // a transfer between party bodies
      row({
        NM_DOADOR: "PARTY TRANSFER",
        DS_TP_ORIGEM_DOACAO: "Pessoas Jurídicas",
        DS_RECEITA: "DOAÇÕES - DE PESSOAS JURÍDICAS",
      }),
      // revenue that is no donation
      row({
        NM_DOADOR: "BANK INTEREST",
        DS_RECEITA: "RENDIMENTOS DE APLICAÇÕES FINANCEIRAS",
      }),
      row({
        NM_DOADOR: "PUBLIC FUND",
        DS_TP_ORIGEM_DOACAO: "Fundo Partidário",
        DS_RECEITA: "DOAÇÕES - FUNDO PARTIDÁRIO",
      }),
    ]);

    expect(donations.map((d) => d[DonationField.DonorName])).toEqual([
      "DONATION",
      "MEMBER",
      "CROWDFUNDING PLATFORM",
    ]);
  });

  test("classifies in-kind donations and membership fees", async () => {
    const donations = await extractRows([
      row({ DS_TP_NATUREZA_RECURSO: "Estimável" }),
      row({ DS_RECEITA: "CONTRIBUIÇÕES - DE FILIADOS" }),
      // in-kind wins over the revenue description
      row({
        DS_TP_NATUREZA_RECURSO: "Estimável",
        DS_RECEITA: "CONTRIBUIÇÕES - DE FILIADOS",
      }),
      row({ DS_RECEITA: "CONTRIBUIÇÕES - DE PARLAMENTARES" }),
    ]);

    expect(donations.map((d) => d[DonationField.DonationType])).toEqual([
      DonationType.PropertyOrService,
      DonationType.MembershipFee,
      DonationType.PropertyOrService,
      DonationType.Money,
    ]);
  });

  test("drops rows below the disclosure threshold or without amount, party, donor or date", async () => {
    const donations = await extractRows([
      row({ NM_DOADOR: "BELOW THRESHOLD", VR_RECEITA: "4.999,99" }),
      row({ NM_DOADOR: "AT THRESHOLD", VR_RECEITA: "5.000,00" }),
      // a refund is kept when it is large enough
      row({ NM_DOADOR: "REFUND", VR_RECEITA: "-6.000,00" }),
      row({ NM_DOADOR: "NO AMOUNT", VR_RECEITA: "#NULO#" }),
      row({ NM_DOADOR: "NO PARTY", SG_PARTIDO: "#NE#" }),
      row({ NM_DOADOR: "#NULO#" }),
      row({ NM_DOADOR: "NO DATE", DT_RECEITA: "#NULO#" }),
      row({ NM_DOADOR: "BROKEN DATE", DT_RECEITA: "2023" }),
    ]);

    expect(
      donations.map((d) => [
        d.idx,
        d[DonationField.DonorName],
        d[DonationField.Amount],
      ]),
    ).toEqual([
      ["r2", "AT THRESHOLD", 5000],
      ["r3", "REFUND", -6000],
    ]);
  });

  test("drops a row whose amount is the donor's CPF", async () => {
    const donations = await extractRows([
      // 123.456.789-01 typed into the amount field: 1,234,567.89 + "01"
      row({
        NM_DOADOR: "CPF AS AMOUNT",
        NR_CPF_CNPJ_DOADOR: "123.456.789-01",
        VR_RECEITA: "123.456.789,01",
      }),
      // the same amount from another donor is a donation
      row({
        NM_DOADOR: "LARGE DONOR",
        NR_CPF_CNPJ_DOADOR: "98765432100",
        VR_RECEITA: "123.456.789,01",
      }),
      // a 14-digit CNPJ never matches
      row({
        NM_DOADOR: "COMPANY",
        NR_CPF_CNPJ_DOADOR: "12345678000199",
        VR_RECEITA: "123.456.780.001,99",
      }),
    ]);

    expect(donations.map((d) => d[DonationField.DonorName])).toEqual([
      "LARGE DONOR",
      "COMPANY",
    ]);
  });

  test("returns nothing when the year has no archive", async () => {
    const open = vi.spyOn(unzipper.Open, "file");

    expect(await loader.extractYearData("2023")).toEqual([]);
    expect(open).not.toHaveBeenCalled();
  });

  test("reads only the national receita file of the archive", async () => {
    const content = tseCsv([row()]);

    expect(
      await extract([
        { path: "receita_anual_partidaria_2023_SP.csv", content },
        { path: "despesa_anual_partidaria_2023_BRASIL.csv", content },
      ]),
    ).toEqual([]);
    expect(
      await extract([
        { path: "despesa_anual_partidaria_2023_BRASIL.csv", content },
        { path: "2023/RECEITA_anual_partidaria_2023_Brasil.CSV", content },
      ]),
    ).toHaveLength(1);
  });
});

describe("BR loader processYearData", () => {
  const extracted = (
    fields: Partial<ExtractedYearData>,
    index: number,
  ): ExtractedYearData => ({
    idx: `r${index}`,
    [DonationField.Amount]: 10_000,
    [DonationField.Date]: "2023-03-15",
    [DonationField.DonorName]: "JOÃO DA SILVA",
    [DonationField.Receiver]: "PT" as ExtractedYearData[DonationField.Receiver],
    [DonationField.DonationType]: DonationType.Money,
    [DonationField.Address]: { [AddressField.Country]: "BR" },
    ...fields,
  });

  const processRows = (rows: Partial<ExtractedYearData>[]) =>
    loader.processYearData(rows.map(extracted)).donations;

  test("books donations to a renamed or merged party under its successor", () => {
    // the donor is named after the party the source lists
    const donations = processRows(
      ["PMDB", "DEM", "PSL", "PPL", "PT"].map((party) => ({
        [DonationField.DonorName]: `Donor of ${party}`,
        [DonationField.Receiver]:
          party as ExtractedYearData[DonationField.Receiver],
      })),
    );

    expect(
      Object.fromEntries(
        donations.map((d) => [
          d[DonationField.DonorName],
          d[DonationField.Receiver],
        ]),
      ),
    ).toEqual({
      "Donor of PMDB": "MDB",
      "Donor of DEM": "UNIAO",
      "Donor of PSL": "UNIAO",
      "Donor of PPL": "PCDOB",
      "Donor of PT": "PT",
    });
  });

  test("merges the spelling variants of a known donor", () => {
    const donations = processRows([
      {
        [DonationField.DonorName]: "RUBENS OMETTO SILVEIRA MELO",
        [DonationField.Amount]: 10_000,
      },
      {
        [DonationField.DonorName]: "Rubens Ometto",
        [DonationField.Amount]: 20_000,
      },
      {
        [DonationField.DonorName]: "CÂNDIDO BOTELHO BRACHER",
        [DonationField.Amount]: 30_000,
      },
    ]);

    expect(
      Object.fromEntries(
        donations.map((d) => [
          d[DonationField.Amount],
          d[DonationField.DonorName],
        ]),
      ),
    ).toEqual({
      10000: "Rubens Ometto Silveira Mello",
      20000: "Rubens Ometto Silveira Mello",
      30000: "Cândido Botelho Bracher",
    });
  });

  test("drops party bodies that were filed as private donors", () => {
    const donations = processRows([
      { [DonationField.DonorName]: "PARTIDO DOS TRABALHADORES" },
      { [DonationField.DonorName]: "Diretório Nacional do PSDB" },
      { [DonationField.DonorName]: "DIRETORIO ESTADUAL PL" },
      { [DonationField.DonorName]: "COMISSÃO PROVISÓRIA MUNICIPAL" },
      { [DonationField.DonorName]: "COMISSAO PROVISORIO DE CAMPINAS" },
      // "partido" only counts as a whole word
      { [DonationField.DonorName]: "MARIA PARTIDORA LIMA" },
    ]);

    expect(donations.map((d) => d[DonationField.DonorName])).toEqual([
      "MARIA PARTIDORA LIMA",
    ]);
  });
});
