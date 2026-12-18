import type { DonorMetaSource } from "@donationwatch/core/types/donor";

import { RelationKind } from "@donationwatch/core/types/donor";

// Wiki ids are en.wikipedia.org page ids.
export const donorMeta: DonorMetaSource = {
  donors: {
    "Ramūnas Karbauskis": {
      wiki: 49743251,
    },
    "Viktor Uspaskich": {
      wiki: 4873676,
    },
    "Jolanta Blažytė": {
      wiki: 67473785,
    },
    "Virginijus Sinkevičius": {
      wiki: 55914684,
    },
    "Šarūnas Birutis": {
      wiki: 1484581,
    },
    "Juozas Olekas": {
      wiki: 18576002,
    },
    "Laima Liucija Andrikienė": {
      wiki: 1484516,
    },
    "Eugenijus Gentvilas": {
      wiki: 1484566,
    },
    "Artūras Zuokas": {
      wiki: 1227136,
    },
    "Visvaldas Matijošaitis": {
      wiki: 60010699,
    },
    "Arūnas Valinskas": {
      wiki: 19800646,
    },
    "Vytenis Povilas Andriukaitis": {
      wiki: 20043615,
    },
    "Petras Auštrevičius": {
      wiki: 44073743,
    },
    "Kazimira Danutė Prunskienė": {
      wiki: 6482454,
    },
    "Aurelijus Veryga": {
      wiki: 65318804,
    },
    "Remigijus Lapinskas": {
      wiki: 65486821,
    },
    "Gintautas Bartkus": {
      wiki: 78421966,
    },
    'Akcinė bendrovė "Achema"': {
      wiki: 31599549,
    },
    'Akcinė bendrovė "LIFOSA"': {
      wiki: 31883485,
    },
    'Akcinė bendrovė "ŽEMAITIJOS PIENAS"': {
      wiki: 75404793,
    },
    'Akcinė bendrovė "ROKIŠKIO SŪRIS"': {
      wiki: 75405665,
    },
    'UAB "Alma littera"': {
      wiki: 46213083,
    },
    "UAB LIETUVOS KINO STUDIJA": {
      wiki: 49044850,
    },
  },

  relations: [
    // Achemos grupė concern: Achema, its stevedoring company KLASCO and
    // the trading and logistics subsidiaries
    [
      ['UAB koncernas "ACHEMOS GRUPĖ"', RelationKind.company],
      ['Akcinė bendrovė "Achema"', RelationKind.company],
      [
        'Akcinė bendrovė "KLAIPĖDOS JŪRŲ KROVINIŲ KOMPANIJA"',
        RelationKind.company,
      ],
      ['Uždaroji akcinė bendrovė "Transachema"', RelationKind.company],
      ['Uždaroji akcinė bendrovė "AGROCHEMA"', RelationKind.company],
    ],
    // Karbauskis founded and owns Agrokoncernas; Česlovas is his father,
    // Jurga his sister
    [
      ["Ramūnas Karbauskis", RelationKind.owner],
      ["Česlovas Vytautas Karbauskis", RelationKind.family],
      ["Jurga Karbauskytė", RelationKind.family],
      ['Uždaroji akcinė bendrovė "Agrokoncernas"', RelationKind.company],
      ['Uždaroji akcinė bendrovė "Agrokoncerno grupė"', RelationKind.company],
      ['UAB "Agrokoncerno grūdai"', RelationKind.company],
    ],
    // Uspaskich founded the Vikonda concern (Kėdainių konservų fabrikas);
    // Blažytė, his former wife, chairs and co-owns it
    [
      ["Viktor Uspaskich", RelationKind.family],
      ["Jolanta Blažytė", RelationKind.owner],
      [
        'Uždaroji akcinė bendrovė "Kėdainių konservų fabrikas"',
        RelationKind.company,
      ],
    ],
    // Antanas Trumpa is the main shareholder of Rokiškio sūris, his son
    // Dalius its chief executive
    [
      ["Antanas Trumpa", RelationKind.owner],
      ["Dalius Trumpa", RelationKind.family],
      ['Akcinė bendrovė "ROKIŠKIO SŪRIS"', RelationKind.company],
    ],
    // Arvi group
    [
      ['Uždaroji akcinė bendrovė "ARVI" ir ko', RelationKind.company],
      ['UAB "ARVI KALAKUTAI"', RelationKind.company],
    ],
  ],
};
