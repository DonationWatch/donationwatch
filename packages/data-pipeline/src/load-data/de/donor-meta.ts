import type {
  DonorMetaSource,
  DonorMetaSourceItem,
} from "@donationwatch/core/types/donor";

import { RelationKind } from "@donationwatch/core/types/donor";

import { GERMAN_DONOR_INTERESTS_BY_NAME } from "./donor-interests";

const manualDonors: Record<string, DonorMetaSourceItem> = {
  "Deutsche Vermögensberatung AG": {
    wiki: 1720725,
  },
  "Bayerische Motoren Werke AG": {
    wiki: 9164,
  },
  "METALL NRW - Verband der Metall- und Elektro-Industrie Nordrhein-Westfalen e.V.":
    {
      wiki: 7684034,
    },
  "Daimler AG": {
    wiki: 59812,
  },
  "Allianz SE": {
    wiki: 16345,
  },
  "Berenberg Bank": {
    wiki: 4467798,
  },
  "vbm - Verband der Bayerischen Metall- und Elektro-Industrie e.V.": {
    wiki: 2731761,
  },
  "Südwestmetall – Verband der Metall- und Elektroindustrie Baden-Württemberg e.V.":
    {
      wiki: 1110253,
    },
  "Prof. Hans Georg Näder": {
    wiki: 4619344,
  },
  "Martin Herrenenknecht": {
    wiki: 2613713,
  },
  "Prof. Dr. Hans-Joachim Langmann": {
    wiki: 4773910,
  },
  "VCI - Verband der Chemischen Industrie e.V.": {
    wiki: 983196,
  },
  "Stefan Quandt": {
    wiki: 399724,
  },
  "Johanna Quandt": {
    wiki: 401512,
  },
  "Gabriele Quandt": {
    wiki: 401543,
  },
  "Susanne Klatten": {
    wiki: 401128,
  },
  "Evonik Industries AG": {
    wiki: 496416,
  },
  "Dr. Georg Jakob Kofler": {
    wiki: 462256,
  },
  "TRUMPF SE + Co. KG": {
    wiki: 791690,
  },
  "Dr. Lutz Helmig": {
    wiki: 1732928,
  },
  "Sydslesvigudvalget/ Kulturministeriet, Kulturstyrelsen": {
    wiki: 6450737,
  },
  "Dr. Arend Oetker": {
    wiki: 1457542,
  },
  "Ralph Dommermuth": {
    wiki: 804083,
  },
  "Sixt GmbH & Co. Autovermietung KG": {
    wiki: 2256595,
  },
  "Droege Group AG": {
    wiki: 4168397,
  },
  "Patrick Anton Walther Schwarz-Schütte": {
    wiki: 8071031,
  },
  "Klaus Groth": {
    wiki: 9166708,
  },
  "Stephan Schambach": {
    wiki: 8376432,
  },
  "Klaus-Michael Kühne": {
    wiki: 2041979,
  },
  "Flossbach von Storch AG": {
    wiki: 8777597,
  },
  "Florian Rehm": {
    wiki: 2265804,
  },
  "Dr. Klaus Hommels": {
    wiki: 11059504,
  },
  "Ulrich Horst Marseille": {
    wiki: 499456,
  },
  "Dr. Jürgen Todenhöfer": {
    wiki: 261269,
  },
  "Christ&Company Consulting GmbH": {
    wiki: 4619565,
  },
  "Torsten Toeller": {
    wiki: 3012893,
  },
  "Wolfgang Tillmans": {
    wiki: 599016,
  },
  "Coroplast Fritz Müller GmbH & Co. KG": {
    wiki: 7138852,
  },
  "UNITI Kraftstoff GmbH": {
    wiki: 2988598,
  },
  "Andreas Lesser": {
    wiki: 11548737,
  },
  "Campact e.V.": {
    wiki: 565683,
  },
  "Georg Nemetschek": {
    wiki: 4992515,
  },
  "Dr. Bartl Wimmer": {
    wiki: 7651827,
  },
  "Geschwister Oetker Beteiligungen KG": {
    wiki: 12425600,
  },
  "Dirk Ahlers": {
    wiki: 2229216,
  },
  "Dr. Theiss Naturwaren GmbH": {
    wiki: 4811769,
  },
  "August Storck KG": {
    wiki: 839604,
  },
  "Hans-Peter Stihl": {
    wiki: 2764228,
  },
  "GLS Germany GmbH + Co OHG": {
    wiki: 418083,
  },
  "Harald Christ": {
    wiki: 4619565,
  },
  "Hagedorn Management GmbH": {
    wiki: 10885397,
  },
  Gesamtmetall: {
    wiki: 346050,
  },
  "Johannes Peter Huth": {
    wiki: 11641185,
  },
  "Heristo AG": {
    wiki: 2130051,
  },
  "Deutsche Windtechnik AG": {
    wiki: 13194526,
  },
  "Bitpanda GmbH": {
    wiki: 13028738,
  },
  "Prof. Dr. Winfried Alexander Stöcker": {
    wiki: 8519192,
  },
  "Carsten Maschmeyer": {
    wiki: 1241500,
  },
  "Viessmann Generations Group GmbH+Co.KG": {
    wiki: 4255643,
  },
  "Peter Jungen Holding GmbH": {
    wiki: 6293980,
  },
  "Kurt von Storch": {
    wiki: 8777597,
  },
  "Media Force GmbH": {
    wiki: 12497072,
  },
  "Martin Herrenknecht": {
    wiki: 2613713,
  },
  "Nikolaus Knauf": {
    wiki: 2632508,
  },
  "HRS GmbH": {
    wiki: 3933259,
  },
  "Hubert Aiwanger": {
    wiki: 2439467,
  },
  "Klaus Laepple": {
    wiki: 3070715,
  },
  "Christoph Gröner": {
    wiki: 10427279,
  },
  "Thomas Hagedorn Holding GmbH": {
    wiki: 10885397,
  },
  "Firma Thielemann Beteiligungs GmbH": {
    wiki: 13016690,
  },
  "Frank Asbeck": {
    wiki: 3998203,
  },
  "Firma Marquardt GmbH": {
    wiki: 1686205,
  },
  "Kajo Neukirchen GmbH": {
    wiki: 4519837,
  },
  "Schön Klinik SE": {
    wiki: 3165561,
  },
  "Martin Alexander Walter Schoeller": {
    wiki: 12099911,
  },
  "Philip Harting": {
    wiki: 735913,
  },
  "ProMinent GmbH": {
    wiki: 5512671,
  },
  "Arnd Franz": {
    wiki: 1510967,
  },
  "Bernd Erich Beetz": {
    wiki: 11768738,
  },
  "Dr. Karl Gerhold": {
    wiki: 12741824,
  },
  "Hartmut Issmer": {
    wiki: 13230948,
  },
  "Christoph Meyer": {
    wiki: 3272719,
  },
};

const donors: Record<string, DonorMetaSourceItem> = {};
for (const [name, meta] of Object.entries(manualDonors)) {
  donors[name] = { ...meta };
}
for (const [name, interests] of Object.entries(
  GERMAN_DONOR_INTERESTS_BY_NAME,
)) {
  donors[name] = {
    ...donors[name],
    interests: donors[name]?.interests ?? interests,
  };
}

export const donorMeta: DonorMetaSource = {
  donors,
  relations: [
    // Quandt/Klatten Family – BMW Major Shareholders
    [
      ["Susanne Klatten", RelationKind.family],
      ["Gabriele Quandt", RelationKind.family],
      ["Johanna Quandt", RelationKind.family],
      ["Stefan Quandt", RelationKind.family],
      ["Bayerische Motoren Werke AG", RelationKind.company],
    ],

    // Oetker Family
    [
      ["Dr. August Oetker KG", RelationKind.company],
      ["Geschwister Oetker Beteiligungen KG", RelationKind.company],
      ["Dr. Arend Oetker", RelationKind.family],
      ["Roland Oetker", RelationKind.family],
    ],

    // Lenz Family
    [
      ["Ulrich Lenz", RelationKind.family],
      ["Gisela Wendling-Lenz", RelationKind.family],
    ],

    // Gotthardt Family – GT3 Software
    [
      [
        "Dr. Brigitte Gotthardt c/o GT3 Software und Beteiligung GmbH",
        RelationKind.family,
      ],
      [
        "Frank Gotthardt c/o GT3 Software und Beteiligung GmbH",
        RelationKind.family,
      ],
    ],

    // Christ Family – Christ&Company Consulting
    [
      ["Harald Christ", RelationKind.owner],
      ["Christ&Company Consulting GmbH", RelationKind.company],
    ],

    // Hagedorn Family – Construction
    [
      ["Thomas Hagedorn Holding GmbH", RelationKind.company],
      ["Hagedorn Management GmbH", RelationKind.company],
    ],

    [
      ["Johannes Schuetze Holding AG", RelationKind.company],
      ["Johannes Schuetze Energy Import AG", RelationKind.company],
    ],

    [
      ["Hans-Helmuth Walter Schmidt", RelationKind.family],
      ["ConradW GmbH + Co.KG", RelationKind.company],
    ],

    [
      ["Philip Harting Familienstiftung", RelationKind.family],
      ["Philip Harting", RelationKind.owner],
    ],

    [
      ["Andrea Dumberger", RelationKind.family],
      ["Klaus Dumberger", RelationKind.family],
    ],

    [
      ["Ingo Horst Wilhelm Hillen", RelationKind.owner],
      ["MMI Leisure & Capital Management GmbH", RelationKind.company],
    ],

    [
      ["Dr. Karl Gerhold", RelationKind.owner],
      ["Verein Wirtschaft für Demokratie e.V. i.G.", RelationKind.company],
    ],

    // Allianz Group
    [
      ["Allianz SE", RelationKind.company],
      ["Allianz Deutschland AG", RelationKind.company],
      ["Allianz Deutschland SE", RelationKind.company],
    ],

    // Munich Re / ERGO Group
    [
      ["Münchener Rückversicherungsgesellschaft AG", RelationKind.company],
      ["ERGO Group AG", RelationKind.company],
      ["ERGO Versicherungsgruppe AG", RelationKind.company],
    ],

    // UNITI
    [
      ["UNITI Kraftstoff GmbH", RelationKind.company],
      ["UNITI Services GmbH", RelationKind.company],
    ],

    // Ralph Dommermuth
    [
      ["Ralph Dommermuth", RelationKind.owner],
      ["Ralph Dommermuth GmbH & Co. KG Beteiligungsges.", RelationKind.company],
    ],

    // Christoph Gröner
    [
      ["Christoph Gröner", RelationKind.owner],
      ["Gröner Family Office GmbH", RelationKind.company],
    ],

    // Dr. Wolff Group
    [
      ["Dr. Kurt Wolff GmbH & Co. KG", RelationKind.company],
      ["Dr. August Wolff GmbH & Co. KG Arzneimittel", RelationKind.company],
    ],
  ],
};
