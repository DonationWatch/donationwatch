import type { DonorMetaSource } from "@donationwatch/core/types/donor";

import { RelationKind } from "@donationwatch/core/types/donor";

// Brazil bans corporate donations, so every donor is a natural person.
// Wiki IDs are English Wikipedia page IDs.
export const donorMeta: DonorMetaSource = {
  donors: {
    // Rubens Ometto (Cosan)
    "Rubens Ometto Silveira Mello": {
      wiki: 31538878,
    },
    // Jorge Gerdau Johannpeter (Gerdau)
    "Jorge Gerdau Johannpeter": {
      wiki: 38690081,
    },
    // Alexandre Grendene Bartelle (Grendene)
    "ALEXANDRE GRENDENE BARTELLE": {
      wiki: 50392233,
    },
    // Beatriz Bracher
    "BEATRIZ SAWAYA BOTELHO BRACHER": {
      wiki: 56668214,
    },
    // Elisa Bracher
    "ELISA SAWAYA BOTELHO BRACHER": {
      wiki: 55781858,
    },
    // Tasso Jereissati
    "TASSO RIBEIRO JEREISSATI": {
      wiki: 15425439,
    },
    // Jayme Garfinkel (Porto Seguro)
    "JAYME BRASIL GARFINKEL": {
      wiki: 40611968,
    },
    // Henrique Meirelles
    "HENRIQUE DE CAMPOS MEIRELLES": {
      wiki: 4011792,
    },
    // Abilio Diniz
    "ABILIO DOS SANTOS DINIZ": {
      wiki: 6229129,
    },
    // Otaviano Pivetta
    "OTAVIANO OLAVO PIVETTA": {
      wiki: 52475449,
    },
    // Eduardo Girão
    "LUIS EDUARDO GRANGEIRO GIRAO": {
      wiki: 61219501,
    },
    // Arminio Fraga
    "Armínio Fraga Neto": {
      wiki: 1245480,
    },
    // Guilherme Leal (Natura)
    "GUILHERME PEIRAO LEAL": {
      wiki: 29057391,
    },
    // Elie Horn (Cyrela)
    "ELIE HORN": {
      wiki: 33008413,
    },
    // Beto Sicupira (3G Capital)
    "CARLOS ALBERTO DA VEIGA SICUPIRA": {
      wiki: 44890670,
    },
    // Fabiano Silveira
    "FABIANO AUGUSTO MARTINS SILVEIRA": {
      wiki: 50663800,
    },
    // Rubens Menin (MRV)
    "RUBENS MENIN TEIXEIRA DE SOUZA": {
      wiki: 54300278,
    },
    // Flávio Rocha (Riachuelo)
    "Flávio Gurgel Rocha": {
      wiki: 56402060,
    },
    // Ibaneis Rocha
    "IBANEIS ROCHA BARROS JUNIOR": {
      wiki: 59008004,
    },
    // Mauro Mendes
    "MAURO MENDES FERREIRA": {
      wiki: 59106958,
    },
    // Josimar Maranhãozinho
    "Josimar Cunha Rodrigues": {
      wiki: 79599310,
    },
    // Rodrigo Pacheco
    "Rodrigo Otávio Soares Pacheco": {
      wiki: 61253891,
    },
  },
  relations: [
    // Gerdau Johannpeter family (Gerdau)
    [
      ["FREDERICO CARLOS GERDAU JOHANNPETER", RelationKind.family],
      ["KLAUS GERDAU JOHANNPETER", RelationKind.family],
      ["Jorge Gerdau Johannpeter", RelationKind.family],
      ["ARTHUR CHAGAS GERDAU JOHANNPETER", RelationKind.family],
      ["RICHARD CHAGAS GERDAU JOHANNPETER", RelationKind.family],
      ["CARLOS BIER GERDAU JOHANNPETER", RelationKind.family],
      ["ANDRE BIER GERDAU JOHANNPETER", RelationKind.family],
    ],

    // Bracher family (Itaú BBA): children of Fernão Bracher, and Candido's wife Teresa
    [
      ["BEATRIZ SAWAYA BOTELHO BRACHER", RelationKind.family],
      ["ELISA SAWAYA BOTELHO BRACHER", RelationKind.family],
      ["Cândido Botelho Bracher", RelationKind.family],
      ["TERESA CRISTINA R. R. B. BRACHER", RelationKind.family],
    ],

    // Grendene Bartelle twin brothers (Grendene)
    [
      ["PEDRO GRENDENE BARTELLE", RelationKind.family],
      ["ALEXANDRE GRENDENE BARTELLE", RelationKind.family],
    ],

    // Mattar brothers (Localiza founders)
    [
      ["JOSE SALIM MATTAR JUNIOR", RelationKind.family],
      ["EUGENIO PACELLI MATTAR", RelationKind.family],
    ],

    // Brandão Resende brothers (Localiza co-founders)
    [
      ["Flavio Brandao Resende", RelationKind.family],
      ["Antonio Claudio Brandao Resende", RelationKind.family],
    ],

    // Jereissati family (Tasso Jereissati; Carlos Jereissati of Iguatemi / Grupo Jereissati)
    [
      ["TASSO RIBEIRO JEREISSATI", RelationKind.family],
      ["RENATA QUEIROZ JEREISSATI", RelationKind.family],
      ["JOANA QUEIROZ JEREISSATI", RelationKind.family],
      ["CARLOS FRANCISCO RIBEIRO JEREISSATI", RelationKind.family],
      ["CARLOS JEREISSATI", RelationKind.family],
      ["PEDRO JEREISSATI", RelationKind.family],
    ],

    // Pinheiro Koren de Lima family (Hapvida)
    [
      ["CÂNDIDO PINHEIRO KOREN DE LIMA", RelationKind.family],
      ["CÂNDIDO PINHEIRO KOREN DE LIMA JÚNIOR", RelationKind.family],
      ["JORGE FONTOURA PINHEIRO KOREN DE LIMA", RelationKind.family],
      ["Ana Christina Fontoura Koren de Lima", RelationKind.family],
    ],

    // Godoy Bueno family (Dasa / Amil): Dulce and her son Pedro
    [
      ["Pedro de Godoy Bueno", RelationKind.family],
      ["Dulce Pugliese de Godoy Bueno", RelationKind.family],
    ],

    // Menin family (MRV, Banco Inter): Rubens and his children
    [
      ["RUBENS MENIN TEIXEIRA DE SOUZA", RelationKind.family],
      ["Rafael Nazareth Menin Teixeira De Souza", RelationKind.family],
      [
        "Maria Fernanda Nazareth Menin Teixeira De Souza Maia",
        RelationKind.family,
      ],
    ],

    // Diniz family: Abilio Diniz and his children
    [
      ["ABILIO DOS SANTOS DINIZ", RelationKind.family],
      ["ANA MARIA FALLEIROS DOS SANTOS DINIZ D AVILA", RelationKind.family],
      ["João Paulo Falleiros dos Santos Diniz", RelationKind.family],
    ],

    // Valadares Gontijo family (Direcional Engenharia): founder Ricardo, his wife and son
    [
      ["RICARDO VALADARES GONTIJO", RelationKind.family],
      ["ANA LÚCIA RIBEIRO VALADARES GONTIJO", RelationKind.family],
      ["Ricardo Ribeiro Valadares Gontijo", RelationKind.family],
    ],

    // Seibel brothers (Leo Madeiras, Dexco)
    [
      ["Helio Seibel", RelationKind.family],
      ["SALO DAVI SEIBEL", RelationKind.family],
    ],

    // Etlin brothers
    [
      ["PATRICE PHILIPPE NOGUEIRA BAPTISTA ETLIN", RelationKind.family],
      ["JEAN MARC ROBERT NOGUEIRA BAPTISTA ETLIN", RelationKind.family],
    ],

    // Maggi family (Amaggi): relatives of Blairo Maggi
    [
      ["ANDRESSA MAGGI LOCKS", RelationKind.family],
      ["THAIANA MAGI LOCKS", RelationKind.family],
      ["ITAMAR LOCKS", RelationKind.family],
      ["ANDRE LUIZ MAGGI PISSOLLO", RelationKind.family],
      ["BRUNO MAGGI PISSOLLO", RelationKind.family],
      ["Guilherme Maggi Schmidt", RelationKind.family],
      ["FABRICIO MAGGI SCHMIDT", RelationKind.family],
    ],

    // Scheffer family (Grupo Scheffer)
    [
      ["ELIZEU ZULMAR MAGGI SCHEFFER", RelationKind.family],
      ["CAROLINA MOGNON SCHEFFER", RelationKind.family],
      ["GUILHERME MOGNON SCHEFFER", RelationKind.family],
    ],

    // Varella family: Lael Varella and his sons
    [
      ["LAEL VIEIRA VARELLA", RelationKind.family],
      ["LAEL VIEIRA VARELLA FILHO", RelationKind.family],
      ["Misael Artur Ferreira Varella", RelationKind.family],
      ["Luciano Ferreira Varella", RelationKind.family],
    ],
  ],
};
