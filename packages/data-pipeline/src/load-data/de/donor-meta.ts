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
  "Christoph Meyer": {
    wiki: 3272719,
  },

  // Annual donor lists (Rechenschaftsberichte): the biggest donors that the lists added.
  "Axel Vogel": {
    wiki: 4942392,
  },
  "Petra Pau": {
    wiki: 43668,
  },
  "Matthias W. Birkwald": {
    wiki: 4756621,
  },
  "Kathrin Vogler": {
    wiki: 4756844,
  },
  "Petra Sitte": {
    wiki: 984869,
  },
  "Andrej Hunko": {
    wiki: 4756767,
  },
  "Kai Gehring": {
    wiki: 938595,
  },
  "Cornelia Möhring": {
    wiki: 4853964,
  },
  "Britta Haßelmann": {
    wiki: 938623,
  },
  "Janine Wissler": {
    wiki: 3274639,
  },
  "Anton Hofreiter": {
    wiki: 946093,
  },
  "Christian Meyer": {
    wiki: 3273631,
  },
  "Ralph Lenkert": {
    wiki: 4752771,
  },
  "Agnieszka Brugger": {
    wiki: 4783408,
  },
  "Renate Künast": {
    wiki: 14916,
  },
  "Monika Heinold": {
    wiki: 568648,
  },
  "Wulf Gallert": {
    wiki: 2309574,
  },
  "Stefan Wenzel": {
    wiki: 150876,
  },
  "Jürgen Trittin": {
    wiki: 2590,
  },
  "Jutta Krellmann": {
    wiki: 4763877,
  },
  "Maria Klein-Schmeink": {
    wiki: 4751521,
  },
  "Katja Kipping": {
    wiki: 110701,
  },
  "Caren Nicole Lay": {
    wiki: 2408001,
  },
  "Winfried Kretschmann": {
    wiki: 161981,
  },
  "Tarek Al-Wazir": {
    wiki: 1169722,
  },
  "Nicole Gohlke": {
    wiki: 4749104,
  },
  "Bodo Ramelow": {
    wiki: 110659,
  },
  "Beate Müller-Gemmeke": {
    wiki: 4775372,
  },
  "Cornelia Ernst": {
    wiki: 2208623,
  },
  "Franziska Brantner": {
    wiki: 4498744,
  },
  "Ska Keller": {
    wiki: 4197844,
  },
  "Matthias Gastel": {
    wiki: 7890644,
  },
  "Filiz Polat": {
    wiki: 330529,
  },
  "Sahra Wagenknecht": {
    wiki: 440646,
  },
  "Sven-Christian Kindler": {
    wiki: 4758287,
  },
  "Markus Kurth": {
    wiki: 939379,
  },
  "Katrin Göring-Eckardt": {
    wiki: 172174,
  },
  "Harald Ebner": {
    wiki: 6208739,
  },
  "Julia Verlinden": {
    wiki: 7893640,
  },
  "Oliver Keymis": {
    wiki: 2644308,
  },
  "Priska Hinz": {
    wiki: 171557,
  },
  "Katharina Fegebank": {
    wiki: 3647678,
  },
  "Corinna Rüffer": {
    wiki: 7932391,
  },
  "Dietmar Bartsch": {
    wiki: 422346,
  },
  "Klaus Friedrich Ernst": {
    wiki: 710093,
  },
  "Kordula Schulz-Asche": {
    wiki: 2085073,
  },
  "Christian Pegel": {
    wiki: 8008215,
  },
  "Niema Movassat": {
    wiki: 4752206,
  },
  "Thomas Gehring": {
    wiki: 4010774,
  },
  "Ulle Schauws": {
    wiki: 7885983,
  },
  "Jens Hinrich Kerstan": {
    wiki: 2133848,
  },
  "Josefine Paul": {
    wiki: 5439038,
  },
  "Kai Klose": {
    wiki: 4160002,
  },
  "Ulla Jelpke": {
    wiki: 953461,
  },
  "Uwe Feiler": {
    wiki: 7888161,
  },
  "Uwe Kekeritz": {
    wiki: 4770641,
  },
  "Rico Gebhardt": {
    wiki: 4222096,
  },
  "Jan Korte": {
    wiki: 962910,
  },
  "Frithjof Schmidt": {
    wiki: 695956,
  },
  "Marret Bohn": {
    wiki: 4972133,
  },
  "Terry Reintke": {
    wiki: 7331382,
  },
  "Claudia Roth": {
    wiki: 15626,
  },
  "Hubertus Heil": {
    wiki: 900359,
  },
  "Monika Lazar": {
    wiki: 487197,
  },
  "Hans-Willi Körfges": {
    wiki: 1889159,
  },
  "Gregor Gysi": {
    wiki: 1827,
  },
  "Ann Kathrin Linsenhoff": {
    wiki: 464571,
  },
  "Axel Schäfer": {
    wiki: 160485,
  },
  "Luise Amtsberg": {
    wiki: 4758493,
  },
  "Oliver Krischer": {
    wiki: 4748901,
  },
  "Thomas Lutze": {
    wiki: 4754178,
  },
  "Winfried Hermann": {
    wiki: 174512,
  },
  "Stephan Kühn": {
    wiki: 4750832,
  },
  "Rasmus Andresen": {
    wiki: 4855646,
  },
  "Daniel May": {
    wiki: 5635910,
  },
  "Helmut Scholz": {
    wiki: 4581548,
  },
  "Claudia Tausend": {
    wiki: 7934705,
  },
  "Rita Schwarzelühr-Sutter": {
    wiki: 940760,
  },
  "Markus Söder": {
    wiki: 159676,
  },
  "Dietmar Woidke": {
    wiki: 2276232,
  },
  "Joachim Herrmann": {
    wiki: 467423,
  },
  "Sabine Leidig": {
    wiki: 4757462,
  },
  "Sören Pellmann": {
    wiki: 9816180,
  },
  "Alexander Ulrich": {
    wiki: 984835,
  },
  "Wolfgang Strengmann-Kuhn": {
    wiki: 3196736,
  },
  "Cansel Kiziltepe": {
    wiki: 7886666,
  },
  "Miriam Staudte": {
    wiki: 3391435,
  },
  "Manuel Sarrazin": {
    wiki: 2138344,
  },
  "Sylvia Kotting-Uhl": {
    wiki: 939078,
  },
  "Frank Schwabe": {
    wiki: 984883,
  },
  "Ludwig Hartmann": {
    wiki: 3879721,
  },
  "Udo Philipp": {
    wiki: 10932249,
  },
  "Dagmar Ziegler": {
    wiki: 2354374,
  },
  "Ekin Deligöz": {
    wiki: 237541,
  },
  "Theresia Bauer": {
    wiki: 573271,
  },
  "Katja Keul": {
    wiki: 4748799,
  },
  "Petra Kammerevert": {
    wiki: 4660675,
  },
  "Lisa Paus": {
    wiki: 3948960,
  },
  "Katja Dörner": {
    wiki: 4753185,
  },
  "Axel Voss": {
    wiki: 4499219,
  },
  "Thomas Rachel": {
    wiki: 186952,
  },
  "Helmut Holter": {
    wiki: 422819,
  },
  "Jan Philipp Albrecht": {
    wiki: 1930086,
  },
  "Meta Janssen-Kucz": {
    wiki: 2182719,
  },
  "Michael Gerdes": {
    wiki: 4753277,
  },
  "Mathias Wagner": {
    wiki: 2085037,
  },
  "Jürgen Frömmrich": {
    wiki: 2085050,
  },
  "Stefan Zierke": {
    wiki: 7890578,
  },
  "Bernd Riexinger": {
    wiki: 1610266,
  },
  "Ilse Aigner": {
    wiki: 237775,
  },
  "Till Steffen": {
    wiki: 2139470,
  },
  "Margarete Bause": {
    wiki: 939114,
  },
  "Malu Dreyer": {
    wiki: 577426,
  },
  "Eva von Angern": {
    wiki: 3314385,
  },
  "Wibke Brems": {
    wiki: 5374339,
  },
  "André Hahn": {
    wiki: 3623727,
  },
  "Kirsten Tackmann": {
    wiki: 984852,
  },
  "Martina Michels": {
    wiki: 5407169,
  },
  "Gerhard Schick": {
    wiki: 936996,
  },
  "Heike Werner": {
    wiki: 4386290,
  },
  "Bernd Lange": {
    wiki: 5048931,
  },
  "Melanie Huml": {
    wiki: 348472,
  },
  "Kersten Steinke": {
    wiki: 984981,
  },
  "Robert Habeck": {
    wiki: 1569620,
  },
  "Anja Siegesmund": {
    wiki: 4710302,
  },
  "Verena Schäffer": {
    wiki: 5391148,
  },
  "Heike Hänsel": {
    wiki: 954095,
  },
  "Harald Weinberg": {
    wiki: 4774557,
  },
  "Sabine Zimmermann": {
    wiki: 985079,
  },
  "Frank Junge": {
    wiki: 7888160,
  },
  "Marcus Bocklet": {
    wiki: 2085045,
  },
  "Anja Margarete Helene Hajduk": {
    wiki: 412478,
  },
  "Michael Hübner": {
    wiki: 5387985,
  },
  "Stephan von Dassel": {
    wiki: 9629587,
  },
  "Markus Rinderspacher": {
    wiki: 4082829,
  },
  "Martin Dulig": {
    wiki: 770033,
  },
  "Thomas Nord": {
    wiki: 3162568,
  },
  "Helge Limburg": {
    wiki: 3491318,
  },
  "Katharina Dröge": {
    wiki: 7890438,
  },
  "Martin Häusling": {
    wiki: 2085057,
  },
  "Klaus Buchner": {
    wiki: 411209,
  },
  "Martina Stamm-Fibich": {
    wiki: 7934740,
  },
  "Victor Perli": {
    wiki: 3310759,
  },
  "Christian Lange": {
    wiki: 849921,
  },
  "Hans-Christian Ströbele": {
    wiki: 4578948,
  },
  "Johannes Fechner": {
    wiki: 7890700,
  },
  "Bärbel Kofler": {
    wiki: 413388,
  },
  "Martin Börschel": {
    wiki: 2185250,
  },
  "Gabriela Heinrich": {
    wiki: 7895128,
  },
  "Ursula Nonnemacher": {
    wiki: 4944946,
  },
  "Stefan Liebich": {
    wiki: 312636,
  },
  "Pia Schellhammer": {
    wiki: 6105430,
  },
  "Ingrid Nestle": {
    wiki: 4785136,
  },
  "Verena Osgyan": {
    wiki: 7878570,
  },
  "Anette Kramme": {
    wiki: 665625,
  },
  "Alexander Neu": {
    wiki: 7887549,
  },
  "Jens Koeppen": {
    wiki: 985054,
  },
  "Irene Mihalic": {
    wiki: 7902330,
  },
  "Thomas Nückel": {
    wiki: 7043493,
  },
  "Stefan Gebhardt": {
    wiki: 2932635,
  },
  "Achim Post": {
    wiki: 5166669,
  },
  "Felix Heinrichs": {
    wiki: 11474900,
  },
  "Julia Willie Hamburg": {
    wiki: 7548460,
  },
  "Yvonne Magwas": {
    wiki: 7892411,
  },
  "Arndt Klocke": {
    wiki: 1960382,
  },
  "Tobias Lindner": {
    wiki: 6265549,
  },
  "Reinfried Pohl": {
    wiki: 1318993,
  },
  "Erika von Kalben": {
    wiki: 5063599,
  },
  "Sevim Dagdelen": {
    wiki: 950778,
  },
  "Konstantin von Notz": {
    wiki: 4761874,
  },
  "Bernhard Pohl": {
    wiki: 4081770,
  },
  "Gesine Lötzsch": {
    wiki: 20015,
  },
  "Jörg-Diether Dehm-Desoi": {
    wiki: 110587,
  },
  "Angela Dorn-Rancke": {
    wiki: 4158513,
  },
  "Tabea Rößner": {
    wiki: 1439172,
  },
  "Cornelia Lüddemann": {
    wiki: 6107656,
  },
  "Florian Post": {
    wiki: 7812685,
  },
  "Frank Peter Kaufmann": {
    wiki: 2085069,
  },
  "Karin Müller": {
    wiki: 4160029,
  },
  "Judith Dommermuth": {
    wiki: 11560130,
  },
  "Claus Wisser": {
    wiki: 10389804,
  },
  "Robert Bosch GmbH": {
    wiki: 181043,
  },
  "IBC Solar AG": {
    wiki: 4964425,
  },
  "Bayerischer Bauindustrieverband e.V.": {
    wiki: 8467226,
  },
  "Südzucker AG": {
    wiki: 972655,
  },
  "Rheinmetall AG": {
    wiki: 573367,
  },
  "DZ Bank AG, Deutsche Zentral-Genossenschaftsbank": {
    wiki: 518518,
  },
  "LÖWEN ENTERTAINMENT GmbH": {
    wiki: 1633724,
  },
  "Pollmeier Massivholz GmbH & Co. KG": {
    wiki: 2221845,
  },
  "BayWa AG": {
    wiki: 878754,
  },
  "Dietmar Bücher Schlüsselfertiges Bauen": {
    wiki: 10965431,
  },
  "Gauselmann AG": {
    wiki: 922907,
  },
  "BHS Corrugated Maschinen und Anlagen GmbH": {
    wiki: 1120280,
  },
  "Adolf Würth GmbH & Co. KG": {
    wiki: 466050,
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
      ["Judith Dommermuth", RelationKind.family],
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

    // Reinfried Pohl – founder of Deutsche Vermögensberatung
    [
      ["Reinfried Pohl", RelationKind.owner],
      ["Deutsche Vermögensberatung AG", RelationKind.company],
    ],

    // Pollmeier
    [
      ["Ralf Pollmeier", RelationKind.owner],
      ["Pollmeier Massivholz GmbH & Co. KG", RelationKind.company],
      ["Pollmeier Schnittholz GmbH & Co. KG", RelationKind.company],
    ],

    // Dietmar Bücher
    [
      ["Dietmar Bücher", RelationKind.owner],
      ["Dietmar Bücher Schlüsselfertiges Bauen", RelationKind.company],
    ],

    // Gauselmann (Merkur Group)
    [
      ["Gauselmann AG", RelationKind.company],
      ["adp-Gauselmann GmbH", RelationKind.company],
    ],
  ],
};
