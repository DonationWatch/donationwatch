import {
  DonationField,
  DonationType,
} from "@donationwatch/core/types/donation";
import { DonorType } from "@donationwatch/core/types/donor";
import { describe, expect, test } from "vitest";

import type { LtCsvRow } from "./lt-loader";

import { LtLoader, parseLtCsv } from "./lt-loader";

const HEADER =
  'Eilės Nr.,Politinė kampanija,Politinės kampanijos dalyvis,Dalyvio vardas,Dalyvio pavardė/ pavadinimas,Atstovaujamojo politinės kampanijos dalyvio vardas,Atstovaujamojo politinės kampanijos dalyvio pavardė / pavadinimas,Fizinis / Juridinis asmuo,Lėšų tipas,Pajamų / Išlaidų suma (eurais),Aukotojo / Paslaugų teikėjo kodas,Aukotojo / Paslaugų teikėjo pavadinimas/ pavardė,Aukotojo / Paslaugų teikėjo vardas,Pajamų šaltinis / Išlaidų paskirtis,Pajamų / Išlaidų dokumento data,"Pajamų / Išlaidų dokumento serija, numeris",Aukotojų skaičius,Lėšų forma,Apmokėta iš politinės kampanijos sąskaitos (eurais),Apmokėta iš ne  politinės kampanijos sąskaitos (eurais),Skolos įsipareigojimai (eurais),Padengta skolos dalis po ataskaitos pateikimo (eurais),Skolų įsipareigojimų (dalies jų) įvykdymo data,Dalyvio tipas,Apygardos Nr.,Apygardos pavadinimas,Iškėlusi organizacija/ asmuo,Dalyvio reg. būsena,"VRK sprendimo, kuriuo papildytas žiniaraštis, numeris","VRK sprendimo, kuriuo papildytas žiniaraštis, data"';

const SEIMAS =
  "2024 m. spalio 13 d. Lietuvos Respublikos Seimo rinkimų politinė kampanija";

// shaped like rows of the VRK export, names changed
const CSV = [
  `\uFEFF${HEADER}`,
  `1,${SEIMAS},LIBERALŲ SĄJŪDIS (S),,Liberalų sąjūdis,,,Fizinis asmuo,Pajamos,"1 500,00",Neskelbiama,PETRAITIS,JONAS,FAA - Fizinio asmens auka,2024-09-02,12,1,Piniginės lėšos,"1 500,00","0,00","0,00","0,00",,Politinė partija,,,Liberalų sąjūdis,Registruotas,,`,
  `2,${SEIMAS},Liberalų sąjūdžio kandidatė ONA ŽEMAITĖ-PETRAITIENĖ (S),ONA,ŽEMAITĖ-PETRAITIENĖ,ONA,ŽEMAITĖ-PETRAITIENĖ,Fizinis asmuo,Pajamos,"197,75",Neskelbiama,KAZLAUSKIENĖ,RŪTA,FAA - Fizinio asmens auka,2024-09-18,1,1,Savanoriški darbai,"0,00","197,75","0,00","0,00",,Kandidatas,32,Panevėžio miesto,Liberalų sąjūdis,Registruotas,,`,
  `3,${SEIMAS},"POLITINĖ PARTIJA ""NEMUNO AUŠRA"" (S)",,"Politinė partija ""Nemuno Aušra""",,,Juridinis asmuo,Pajamos,"974,05",Neskelbiama,"UAB ""Tvari statyba""",,JAA - Juridinio asmens auka,2024-08-01,3,1,Nepiniginės lėšos,"0,00","974,05","0,00","0,00",,Politinė partija,,,"Politinė partija ""Nemuno Aušra""",Registruotas,,`,
  `4,${SEIMAS},LIBERALŲ SĄJŪDIS (S),,Liberalų sąjūdis,,,Fizinis asmuo,Pajamos,"60,00",Neskelbiama,Neskelbiama,Neskelbiama,MA - Fizinio asmens maža auka,2024-09-03,4,1,Piniginės lėšos,"60,00","0,00","0,00","0,00",,Politinė partija,,,Liberalų sąjūdis,Registruotas,,`,
  `5,${SEIMAS},LIBERALŲ SĄJŪDIS (S),,Liberalų sąjūdis,,,Fizinis asmuo,Pajamos,"5 000,00",Neskelbiama,,,VBA - Politines partijos gauti valstybės biudžeto asignavimai,2024-09-04,5,0,Piniginės lėšos,"5 000,00","0,00","0,00","0,00",,Politinė partija,,,Liberalų sąjūdis,Registruotas,,`,
  `6,${SEIMAS},LIBERALŲ SĄJŪDIS (S),,Liberalų sąjūdis,,,Fizinis asmuo,Išlaidos,"300,00",Neskelbiama,TRUKŠINA,SVETLANA,IA - Politinės kampanijos iždininko atlyginimui,2024-09-05,sutartis,0,Piniginės lėšos,"300,00","0,00","0,00","0,00",,Politinė partija,,,Liberalų sąjūdis,Registruotas,,`,
  `7,${SEIMAS},Kandidatas ANTANAS VARNAS (S),ANTANAS,VARNAS,ANTANAS,VARNAS,Fizinis asmuo,Pajamos,"250,00",Neskelbiama,JONAITIS,PETRAS,FAA - Fizinio asmens auka,2024-09-06,7,1,Piniginės lėšos,"250,00","0,00","0,00","0,00",,Kandidatas,8,Pilaitės–Karoliniškių,Išsikėlė pats/pati,Registruotas,,`,
].join("\n");

const rowsByNr = (): Record<string, LtCsvRow> =>
  Object.fromEntries(
    parseLtCsv(CSV).map((row) => [
      (row as unknown as Record<string, string>)["Eilės Nr."],
      row,
    ]),
  );

describe("parseLtCsv", () => {
  test("reads the BOM-prefixed export with quoted fields", () => {
    const rows = parseLtCsv(CSV);
    expect(rows).toHaveLength(7);
    expect(rows[2]["Iškėlusi organizacija/ asmuo"]).toBe(
      'Politinė partija "Nemuno Aušra"',
    );
  });

  test("fails loudly when VRK renames a column", () => {
    expect(() => parseLtCsv(CSV.replace("Lėšų forma", "Lėšų rūšis"))).toThrow(
      /Lėšų forma/,
    );
  });
});

describe("LtLoader.transformRow", () => {
  const loader = new LtLoader();
  const rows = rowsByNr();

  test("maps an individual's donation to the party", () => {
    const donation = loader.transformRow(rows["1"], "r1");
    expect(donation).toMatchObject({
      [DonationField.Amount]: 1500,
      [DonationField.DonorName]: "Jonas Petraitis",
      [DonationField.DonorType]: DonorType.Individual,
      [DonationField.Date]: "2024-09-02",
      [DonationField.Receiver]: "Liberalų sąjūdis",
    });
    expect(donation?.[DonationField.DonationType]).toBeUndefined();
    expect(donation?.[DonationField.OriginalReceiver]).toBeUndefined();
    expect(loader.parties["Liberalų sąjūdis"]).toBeDefined();
  });

  test("attributes a candidate's donation to the nominating party", () => {
    expect(loader.transformRow(rows["2"], "r2")).toMatchObject({
      [DonationField.DonorName]: "Rūta Kazlauskienė",
      [DonationField.Receiver]: "Liberalų sąjūdis",
      [DonationField.OriginalReceiver]: "Ona Žemaitė-Petraitienė",
      [DonationField.DonationType]: DonationType.PropertyOrService,
    });
  });

  test("keeps legal persons' names and marks in-kind donations", () => {
    expect(loader.transformRow(rows["3"], "r3")).toMatchObject({
      [DonationField.DonorName]: 'UAB "Tvari statyba"',
      [DonationField.DonorType]: DonorType.Other,
      [DonationField.DonationType]: DonationType.PropertyOrService,
      [DonationField.Receiver]: 'Politinė partija "Nemuno Aušra"',
    });
    expect(loader.parties['Politinė partija "Nemuno Aušra"']).toBeDefined();
  });

  test("skips pooled small donations, state and party money, and spending", () => {
    expect(loader.transformRow(rows["4"], "r4")).toBeUndefined();
    expect(loader.transformRow(rows["5"], "r5")).toBeUndefined();
    expect(loader.transformRow(rows["6"], "r6")).toBeUndefined();
  });

  test("skips self-nominated candidates", () => {
    expect(loader.transformRow(rows["7"], "r7")).toBeUndefined();
  });
});

describe("LtLoader.transformCsv", () => {
  const loader = new LtLoader();
  const nextYear = CSV.replace(",2024-09-02,", ",2025-01-08,");

  test("keeps only the given year's donations", () => {
    expect(loader.transformCsv(nextYear, "2024")).toHaveLength(2);
    expect(loader.transformCsv(nextYear, "2025")).toHaveLength(1);
  });

  test("keeps every year without a year filter", () => {
    expect(loader.transformCsv(nextYear)).toHaveLength(3);
  });
});

describe("LtLoader with older and municipal campaigns", () => {
  const loader = new LtLoader();
  const MUNICIPAL =
    "2023 m. kovo 5 d. savivaldybių tarybų ir merų rinkimų politinė kampanija";
  const csv = [
    `\uFEFF${HEADER}`,
    // a party's candidate list in municipal elections
    `1,${MUNICIPAL},LIETUVOS SOCIALDEMOKRATŲ PARTIJA (S),,Lietuvos socialdemokratų partija,,,Fizinis asmuo,Pajamos,"400,00",Neskelbiama,PETRAITIS,JONAS,FAA - Fizinio asmens auka,2023-02-01,1,1,Piniginės lėšos,"400,00","0,00","0,00","0,00",,Kandidatų sąrašas,,,Lietuvos socialdemokratų partija,Registruotas,,`,
    // a committee, and a candidate it nominated under a name without "komitetas"
    `2,${MUNICIPAL},BIRŽŲ ATGIMIMAS (S),,Biržų atgimimas,,,Fizinis asmuo,Pajamos,"100,00",Neskelbiama,JONAITIS,PETRAS,FAA - Fizinio asmens auka,2023-02-02,2,1,Piniginės lėšos,"100,00","0,00","0,00","0,00",,Politinis komitetas,,,Biržų atgimimas,Registruotas,,`,
    `3,${MUNICIPAL},Kandidatas ANTANAS VARNAS (S),ANTANAS,VARNAS,ANTANAS,VARNAS,Fizinis asmuo,Pajamos,"250,00",Neskelbiama,JONAITIS,PETRAS,FAA - Fizinio asmens auka,2023-02-03,3,1,Auka grynaisiais,"250,00","0,00","0,00","0,00",,Kandidatas,,,Biržų atgimimas,Registruotas,,`,
    // a party under its former name
    `4,${SEIMAS},LIETUVOS CENTRO PARTIJA (S),,Lietuvos centro partija,,,Fizinis asmuo,Pajamos,"300,00",Neskelbiama,PETRAITIS,JONAS,FAA - Fizinio asmens auka,2016-09-01,4,1,Auka grynaisiais,"300,00","0,00","0,00","0,00",,Politinė partija,,,Lietuvos centro partija,Registruotas,,`,
    // a party without its name or nominating organisation
    `5,${SEIMAS},SOCIALISTINIS LIAUDIES FRONTAS (S),,,,,Fizinis asmuo,Pajamos,"50,00",Neskelbiama,PETRAITIS,JONAS,FAA - Fizinio asmens auka,2012-09-01,5,1,Piniginės lėšos,"50,00","0,00","0,00","0,00",,Politinė partija,,,,Registruotas,,`,
  ].join("\n");
  const donations = loader.transformCsv(csv);

  test("attributes a municipal candidate list to its party", () => {
    expect(donations[0]).toMatchObject({
      [DonationField.Receiver]: "Lietuvos socialdemokratų partija",
    });
    expect(donations[0][DonationField.OriginalReceiver]).toBeUndefined();
  });

  test("unescapes quotes in a donor name", () => {
    const [donation] = loader.transformCsv(
      [
        `\uFEFF${HEADER}`,
        `1,${SEIMAS},LIBERALŲ SĄJŪDIS (S),,Liberalų sąjūdis,,,Juridinis asmuo,Pajamos,"289,62",123456789,UAB &quot;Tvari statyba&quot;,,JAA - Juridinio asmens auka,2010-12-01,1,1,Piniginės lėšos,"289,62","0,00","0,00","0,00",,Politinė partija,,,Liberalų sąjūdis,Registruotas,,`,
      ].join("\n"),
    );
    expect(donation[DonationField.DonorName]).toBe('UAB "Tvari statyba"');
  });

  test("publishes a legal person's code, not a natural person's", () => {
    const [company, person] = loader.transformCsv(
      [
        `\uFEFF${HEADER}`,
        `1,${SEIMAS},LIBERALŲ SĄJŪDIS (S),,Liberalų sąjūdis,,,Juridinis asmuo,Pajamos,"289,62",123456789,"UAB ""Tvari statyba""",,JAA - Juridinio asmens auka,2010-12-01,1,1,Piniginės lėšos,"289,62","0,00","0,00","0,00",,Politinė partija,,,Liberalų sąjūdis,Registruotas,,`,
        `2,${SEIMAS},LIBERALŲ SĄJŪDIS (S),,Liberalų sąjūdis,,,Fizinis asmuo,Pajamos,"100,00",Neskelbiama,PETRAITIS,JONAS,FAA - Fizinio asmens auka,2010-12-02,2,1,Piniginės lėšos,"100,00","0,00","0,00","0,00",,Politinė partija,,,Liberalų sąjūdis,Registruotas,,`,
      ].join("\n"),
    );
    expect(company[DonationField.DonorRegistrationNumber]).toBe("123456789");
    expect(person[DonationField.DonorRegistrationNumber]).toBeUndefined();
  });

  test("groups renamed legal persons under their latest normalized name", () => {
    const freshLoader = new LtLoader();
    freshLoader.transformCsv(
      [
        `\uFEFF${HEADER}`,
        `1,${SEIMAS},LIBERALŲ SĄJŪDIS (S),,Liberalų sąjūdis,,,Juridinis asmuo,Pajamos,"289,62",987654321,"UAB ""Senas pavadinimas"",",,JAA - Juridinio asmens auka,2008-09-01,1,1,Piniginės lėšos,"289,62","0,00","0,00","0,00",,Politinė partija,,,Liberalų sąjūdis,Registruotas,,`,
        `2,${SEIMAS},LIBERALŲ SĄJŪDIS (S),,Liberalų sąjūdis,,,Juridinis asmuo,Pajamos,"579,24",987654321,"AB ""Naujas pavadinimas"",",,JAA - Juridinio asmens auka,2011-02-01,2,1,Piniginės lėšos,"579,24","0,00","0,00","0,00",,Politinė partija,,,Liberalų sąjūdis,Registruotas,,`,
      ].join("\n"),
    );
    const normalize = (
      freshLoader as unknown as {
        normalizeDonor: (
          donor: string,
          address: Record<string, string>,
        ) => string;
      }
    ).normalizeDonor.bind(freshLoader);
    expect(normalize('UAB "Senas pavadinimas",', {})).toBe(
      'AB "Naujas pavadinimas"',
    );
  });

  test("skips the money a party passes on to its own candidates", () => {
    const donations = loader.transformCsv(
      [
        `\uFEFF${HEADER}`,
        // under a spelling variant of its own name
        `1,${SEIMAS},Kandidatas JONAS VARNAS (S),JONAS,VARNAS,JONAS,VARNAS,Juridinis asmuo,Pajamos,"2 896,20",301753623,Tėvynės sąjunga-Lietuvos krikščionys demokratai,,JAA - Juridinio asmens auka,2008-09-01,1,1,Piniginės lėšos,"2 896,20","0,00","0,00","0,00",,Kandidatas,,,Tėvynės sąjunga - Lietuvos krikščionys demokratai,Registruotas,,`,
        // a party that gives to another party's candidate is a donor
        `2,${SEIMAS},Kandidatas JONAS VARNAS (S),JONAS,VARNAS,JONAS,VARNAS,Juridinis asmuo,Pajamos,"1 448,10",195725423,Darbo partija,,JAA - Juridinio asmens auka,2008-09-02,2,1,Piniginės lėšos,"1 448,10","0,00","0,00","0,00",,Kandidatas,,,Leiboristų partija,Registruotas,,`,
      ].join("\n"),
    );
    expect(donations).toHaveLength(1);
    expect(donations[0]).toMatchObject({
      [DonationField.DonorName]: "Darbo partija",
      [DonationField.Receiver]: "Leiboristų partija",
    });
  });

  test("names the candidate a party's own account reports income for", () => {
    const [donation] = loader.transformCsv(
      [
        `\uFEFF${HEADER}`,
        `1,${SEIMAS},LAISVĖS PARTIJA (S),,Laisvės partija,JONAS,VARNAS,Fizinis asmuo,Pajamos,"500,00",Neskelbiama,PETRAITIS,JONAS,FAA - Fizinio asmens auka,2024-09-01,1,1,Piniginės lėšos,"500,00","0,00","0,00","0,00",,Kandidatas,,,Laisvės partija,Registruotas,,`,
      ].join("\n"),
    );
    expect(donation).toMatchObject({
      [DonationField.Receiver]: "Laisvės partija",
      [DonationField.OriginalReceiver]: "Jonas Varnas",
    });
  });

  test("skips committees and the candidates they nominate", () => {
    expect(donations).toHaveLength(3);
    expect(donations.map((d) => d[DonationField.Receiver])).not.toContain(
      "Biržų atgimimas",
    );
  });

  test("maps a former party name to the current party", () => {
    expect(donations[1]).toMatchObject({
      [DonationField.Receiver]:
        "Tautos ir teisingumo sąjunga (centristai, tautininkai)",
      [DonationField.OriginalReceiver]: "Lietuvos centro partija",
    });
    expect(donations[1][DonationField.DonationType]).toBeUndefined();
  });

  test("names a party from its participant entry when VRK leaves it empty", () => {
    expect(donations[2]).toMatchObject({
      [DonationField.Receiver]: "Socialistinis liaudies frontas",
    });
    expect(donations[2][DonationField.OriginalReceiver]).toBeUndefined();
  });

  test("configures every receiver", () => {
    for (const d of donations) {
      expect(loader.parties[d[DonationField.Receiver]]).toBeDefined();
    }
  });
});
