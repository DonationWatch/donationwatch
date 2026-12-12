import {
  DonationField,
  DonationType,
} from "@donationwatch/core/types/donation";
import { DonorType } from "@donationwatch/core/types/donor";
import { beforeEach, describe, expect, test } from "vitest";

import { FiLoader } from "./fi-loader";

let loader: FiLoader;

beforeEach(() => {
  loader = new FiLoader();
});

// Rows are verbatim lines of the VTV "ajantasaiset ilmoitukset" CSV files.
describe("FI loader transformRawDonation", () => {
  test("reads a donation of a private person to a party", () => {
    const extracted = loader.transformRawDonation(
      "2026-02-10;;Vasemmistoliitto r.p.;0802437-3;01;2026;;;2 000,00;;Pasi Antero;Pentikäinen;Tampere;2 000,00;;;",
      0,
    );

    expect(extracted).toMatchObject({
      idx: "r0",
      [DonationField.Amount]: 2000,
      [DonationField.DonorName]: "Pasi Antero Pentikäinen",
      [DonationField.Date]: "2026-01-01",
      [DonationField.Receiver]: "Vasemmistoliitto r.p.",
      [DonationField.DonorType]: DonorType.Individual,
    });
    expect(extracted).not.toHaveProperty([DonationField.OriginalReceiver]);
    expect(extracted).not.toHaveProperty([
      DonationField.DonorRegistrationNumber,
    ]);
  });

  test("keeps the sub-organisation and the business ID of an organisation donor", () => {
    const extracted = loader.transformRawDonation(
      "2026-02-09;;Helsingin Kokoomus ry;136.135;01;2026;HOK-Elanto Liiketoiminta Oy;1837957-3;10 833,00;;;;;10 833,00;;;",
      3,
    );

    expect(extracted).toMatchObject({
      idx: "r3",
      [DonationField.Amount]: 10833,
      [DonationField.DonorName]: "HOK-Elanto Liiketoiminta Oy",
      [DonationField.Receiver]: "Helsingin Kokoomus ry",
      [DonationField.OriginalReceiver]: "Helsingin Kokoomus ry",
      [DonationField.DonorType]: DonorType.Company,
      [DonationField.DonorRegistrationNumber]: "1837957-3",
      [DonationField.DonationType]: DonationType.Money,
    });
  });

  test("marks support given in a form other than money", () => {
    const extracted = loader.transformRawDonation(
      "2026-09-09;;Pirkanmaan Kokoomus ry;98.623;01;2026;Pirkanmaan Kansallissäätiö sr;1052402-7;547,00;X;;;;547,00;X;;",
      0,
    );

    expect(extracted).toMatchObject({
      [DonationField.Amount]: 547,
      [DonationField.DonorType]: DonorType.NonProfitLegalEntity,
      [DonationField.DonationType]: DonationType.PropertyOrService,
    });
  });

  test("reads plain integer amounts and drops a register number that is not a business ID", () => {
    const extracted = loader.transformRawDonation(
      "2011-02-14;;Suomen Sosialidemokraattinen Puolue r.p.;0117005-2;01;2011;    Työväenlehdistön kannatusyhdistys ry;149.407;50000;;;;;50000;;;",
      0,
    );

    expect(extracted).toMatchObject({
      [DonationField.Amount]: 50000,
      [DonationField.DonorName]: "Työväenlehdistön kannatusyhdistys ry",
      [DonationField.Date]: "2011-01-01",
      [DonationField.Receiver]: "Suomen Sosialidemokraattinen Puolue r.p.",
    });
    expect(extracted).not.toHaveProperty([
      DonationField.DonorRegistrationNumber,
    ]);
  });

  test("keeps a semicolon that is part of the donor name", () => {
    const extracted = loader.transformRawDonation(
      "2026-10-07;;Suomen Sosialidemokraattinen Puolue r.p.;0117005-2;06;2026;Suomen luonto- ja ympäristökoulujen liitto ry;Finlands natur...;2219607-5;2 820,00;;;;;2 820,00;;;",
      0,
    );

    expect(extracted).toMatchObject({
      [DonationField.Amount]: 2820,
      [DonationField.DonorName]:
        "Suomen luonto- ja ympäristökoulujen liitto ry;Finlands natur...",
      [DonationField.Date]: "2026-06-01",
      [DonationField.DonorRegistrationNumber]: "2219607-5",
    });
  });

  // Public money stays in the data with its own type, as in the UK loader.
  test.each([
    "Suomen Eduskunta",
    "Perussuomalaisten Eduskuntaryhmä, läpikulkuerä",
    "Euroopan Unionin vierailijaryhmäkorvaus",
    "Porin kaupunki",
  ])("marks money from %s as public funds", (donor) => {
    const extracted = loader.transformRawDonation(
      `2021-02-10;;Vasemmistoliitto r.p.;0802437-3;01;2021;${donor};;2000;;;;;2000;;;`,
      0,
    );

    expect(extracted).toMatchObject({
      [DonationField.DonorType]: DonorType.PublicFund,
      [DonationField.DonationType]: DonationType.PublicFunds,
    });
  });

  describe("transfers inside a party", () => {
    const fromAssociation =
      "2026-02-09;;Uudenmaan Kokoomus ry;97.251;01;2026;Helsingin Kokoomus ry, ruotsiksi Samlingspartiet i Helsingfo...;1003907-2;5 200,00;;;;;5 200,00;;;";
    const fromFoundation =
      "2019-02-18;;Kansallinen Kokoomus r.p.;0213498-5;02;2019;Kansallisen Kokoomuspuolueen Säätiö sr;1491706-3;300 000,00;;;;;300 000,00;;;";

    test("skips a donor that is a reporting party association with the same name", () => {
      const partyOrganisations = FiLoader.collectPartyOrganisations([
        "2026-02-09;;Helsingin Kokoomus ry;136.135;01;2026;Oy Lunden Ab;1992388-4;5 000,00;;;;;5 000,00;;;",
      ]);

      expect(
        loader.transformRawDonation(fromAssociation, 0, partyOrganisations),
      ).toBeUndefined();
    });

    test("skips a donor that is a reporting party association with the same business ID", () => {
      const partyOrganisations = FiLoader.collectPartyOrganisations([
        "2026-02-09;;Helsingin Kokoomus;1003907-2;01;2026;Oy Lunden Ab;1992388-4;5 000,00;;;;;5 000,00;;;",
      ]);

      expect(
        loader.transformRawDonation(fromAssociation, 0, partyOrganisations),
      ).toBeUndefined();
    });

    // The official statistics of the register count the support of a
    // foundation close to the party, also when the foundation reports itself.
    test("keeps the support of a reporting party foundation", () => {
      const partyOrganisations = FiLoader.collectPartyOrganisations([
        "2019-02-18;;Kansallisen Kokoomuspuolueen Säätiö;1491706-3;02;2019;Oy Lunden Ab;1992388-4;5 000,00;;;;;5 000,00;;;",
      ]);

      expect(
        loader.transformRawDonation(fromFoundation, 0, partyOrganisations)?.[
          DonationField.Amount
        ],
      ).toEqual(300000);
    });

    test("keeps a donor that does not report to the register", () => {
      const partyOrganisations = FiLoader.collectPartyOrganisations([
        "2026-02-09;;Pirkanmaan Kokoomus ry;98.623;01;2026;Oy Lunden Ab;1992388-4;5 000,00;;;;;5 000,00;;;",
      ]);

      expect(
        loader.transformRawDonation(fromAssociation, 0, partyOrganisations)?.[
          DonationField.Amount
        ],
      ).toEqual(5200);
    });
  });

  test.each(["0", "9-9", ""])("skips a row with the amount %j", (amount) => {
    expect(
      loader.transformRawDonation(
        `2026-02-10;;Vasemmistoliitto r.p.;0802437-3;01;2026;;;${amount};;Pasi Antero;Pentikäinen;Tampere;${amount};;;`,
        0,
      ),
    ).toBeUndefined();
  });

  // The party of each organisation is the one in its official disclosure URL.
  test.each([
    ["Tikkurilan Työväenyhdistys ry", "SDP"],
    ["Tikkurila Säätiö", "SDP"],
    ["Finlands Svenska Socialdemokrater rf", "SDP"],
    ["Turun urheiluväen sos dem yhdistys ry", "SDP"],
    ["Kokoomuksen Opiskelijaliitto Tuhatkunta", "KOK"],
    ["Varsinais-Suomen Kansallissäätiö", "KOK"],
    ["Svensk Ungdom, Svenska folkpartiets ungdomsorganisation r.f.", "RKP"],
    ["Suomen Keskustanuoret ry", "KESK"],
    ["Helsingin Vihreät ry", "VIHR"],
    ["Pohjois-Pohjanmaan Vasemmisto ry", "VAS"],
    ["Perussuomalaisten Uudenmaan piiri ry", "PS"],
    ["Suomen Kristillisdemokraatit (KD) R.P.", "KD"],
    ["Suomen Kommunistinen Puolue r.p.", "SKP"],
    ["Korjausliike r.p.", "SIN"],
    // A party without an entry keeps its name, so the loader reports it.
    ["Piraattipuolue r.p.", "Piraattipuolue r.p."],
  ])("assigns %s to %s", (organisation, party) => {
    expect(loader.normalizeReceiver(organisation)).toEqual(party);
  });

  test.each([
    [
      "Suomen Ammattiliittojen Keskusjärjestö SAK ry, ruotsiksi Fin...",
      DonorType.NonProfitLegalEntity,
    ],
    [
      "Julkisten ja hyvinvointialojen liitto JHL ry, Förbundet för ...",
      DonorType.NonProfitLegalEntity,
    ],
    [
      "Fonden för intressebevakning av det svenska i Finland",
      DonorType.NonProfitLegalEntity,
    ],
    ["Osuuskunta KPY", DonorType.Company],
    ["Rakennusosakeyhtiö Hartela", DonorType.Company],
    ["Oy Lunden Ab", DonorType.Company],
    ["Marjatta Rasin tukiryhmä", DonorType.Other],
  ])("detects the donor type of %s", (donor, donorType) => {
    const extracted = loader.transformRawDonation(
      `2021-02-10;;Vasemmistoliitto r.p.;0802437-3;01;2021;${donor};;2000;;;;;2000;;;`,
      0,
    );

    expect(extracted?.[DonationField.DonorType]).toEqual(donorType);
  });
});
