import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { Donation, ReceiverId } from "@donationwatch/core/types/donation";
import type {
  BrowserBasedLocale,
  ConstLocale,
} from "@donationwatch/core/utils/locales";

import { TrackedCountry } from "@donationwatch/core/types/country";
import { DonationField } from "@donationwatch/core/types/donation";
import { PartyField } from "@donationwatch/core/types/party";
import { makeBrand } from "@donationwatch/core/utils/brand";
import { getCountryName } from "@donationwatch/core/utils/countries";
import { formatCompactCountryCurrency } from "@donationwatch/core/utils/formatter";
import { getPartySync } from "@donationwatch/data/config/parties";
import { getCountryConfig } from "@donationwatch/data/queries/get-country-config";
import { exec } from "child_process";
import fs from "fs/promises";
import { createTranslator } from "next-intl";
import path from "path";
import { promisify } from "util";
import { transformWithOxc } from "vite";

import { getDonations } from "../load-donations";
import { REPO_ROOT, WEB_MESSAGES_DIR } from "../paths";
import { promptCountries } from "../utils";
import { interpolate } from "./string";

const log = (...args: unknown[]) =>
  console.log("[generate-social-media-posts]", ...args);

const execAsync = promisify(exec);

const countries = await promptCountries(
  "What country to generate a social media post for?",
);

const PARTIES_TO_LIST_FULLY = 3;

const countryTranslations: Record<TrackedCountry, ConstLocale> = {
  [TrackedCountry.germany]: "de",
  [TrackedCountry.canada]: "en",
  [TrackedCountry.austria]: "de",
  [TrackedCountry.croatia]: "hr",
  [TrackedCountry.serbia]: "en",
  [TrackedCountry.latvia]: "lv",
  [TrackedCountry.estonia]: "et",
  [TrackedCountry.australia]: "en",
  [TrackedCountry.europeanunion]: "en",
  [TrackedCountry.czechrepublic]: "cs",
  [TrackedCountry.switzerland]: "de",
  [TrackedCountry.unitedkingdom]: "en",
  [TrackedCountry.netherlands]: "nl",
  [TrackedCountry.georgia]: "en",
  [TrackedCountry.norway]: "no",
  [TrackedCountry.ukraine]: "uk",
  [TrackedCountry.france]: "fr",
  [TrackedCountry.sweden]: "en",
  [TrackedCountry.finland]: "en",
  [TrackedCountry.southafrica]: "en",
  [TrackedCountry.unitedstates]: "en",
  [TrackedCountry.brazil]: "pt",
  [TrackedCountry.italy]: "it",
  [TrackedCountry.taiwan]: "en",
  [TrackedCountry.lithuania]: "en",
};

const countryFlags: Record<TrackedCountry, string> = {
  [TrackedCountry.germany]: "🇩🇪",
  [TrackedCountry.canada]: "🇨🇦",
  [TrackedCountry.austria]: "🇦🇹",
  [TrackedCountry.croatia]: "🇭🇷",
  [TrackedCountry.serbia]: "🇷🇸",
  [TrackedCountry.latvia]: "🇱🇻",
  [TrackedCountry.estonia]: "🇪🇪",
  [TrackedCountry.australia]: "🇦🇺",
  [TrackedCountry.europeanunion]: "🇪🇺",
  [TrackedCountry.czechrepublic]: "🇨🇿",
  [TrackedCountry.switzerland]: "🇨🇭",
  [TrackedCountry.unitedkingdom]: "🇬🇧",
  [TrackedCountry.netherlands]: "🇳🇱",
  [TrackedCountry.georgia]: "🇬🇪",
  [TrackedCountry.norway]: "🇳🇴",
  [TrackedCountry.ukraine]: "🇺🇦",
  [TrackedCountry.france]: "🇫🇷",
  [TrackedCountry.sweden]: "🇸🇪",
  [TrackedCountry.finland]: "🇫🇮",
  [TrackedCountry.southafrica]: "🇿🇦",
  [TrackedCountry.unitedstates]: "🇺🇸",
  [TrackedCountry.brazil]: "🇧🇷",
  [TrackedCountry.italy]: "🇮🇹",
  [TrackedCountry.taiwan]: "🇹🇼",
  [TrackedCountry.lithuania]: "🇱🇹",
};

const deltaPrefix = (delta: number): string => (delta > 0 ? `+` : "");

const messageTranslations = {
  en: {
    title: "The donation data for {country} got refreshed:",
    line: "{receiver} {delta} ({count} donations)",
    hashtags: `#{country} #donations`,
    more: "and {otherParties} other parties {otherDelta} ({otherCount} donations)",
  },
  de: {
    title: "Die Spendendaten für {country} wurden aktualisiert:",
    line: "{receiver} {delta} ({count} Spenden)",
    hashtags: "#{country} #Spenden",
    more: "und {otherParties} weitere Parteien {otherDelta} ({otherCount} Spenden)",
  },
  cs: {
    title: "Údaje o darech pro {country} byly aktualizovány:",
    line: "{receiver} {delta} ({count} darů)",
    hashtags: `#{country} #dary`,
    more: "a {otherParties} dalších stran {otherDelta} ({otherCount} darů)",
  },
  nl: {
    title: "De donatiegegevens voor {country} zijn bijgewerkt:",
    line: "{receiver} {delta} ({count} donaties)",
    hashtags: `#{country} #donaties`,
    more: "en nog {otherParties} partijen {otherDelta} ({otherCount} donaties)",
  },
  lv: {
    title: "{country} ziedojumu dati ir atjaunināt:",
    line: "{receiver} {delta} ({count} ziedojumi)",
    hashtags: `#{country} #ziedojumi`,
    more: "un vēl {otherParties} partijas {otherDelta} ({otherCount} ziedojumi)",
  },
  et: {
    title: "{country} annetuste andmed on uuendatud:",
    line: "{receiver} {delta} ({count} annetust)",
    hashtags: `#{country} #annetused`,
    more: "ja veel {otherParties} parteid {otherDelta} ({otherCount} annetust)",
  },
  hr: {
    title: "Podaci o donacijama za {country} su ažurirani:",
    line: "{receiver} +{delta} (+{count} donacija)",
    hashtags: `#{country} #donacije`,
    more: "i još {otherParties} stranaka +{otherDelta} ({otherCount} donacija)",
  },
  no: {
    title: "Donasjonsdataene for {country} ble oppdatert:",
    line: "{receiver} {delta} ({count} donasjoner)",
    hashtags: `#{country} #donasjoner`,
    more: "og {otherParties} andre partier {otherDelta} ({otherCount} donasjoner)",
  },
  uk: {
    title: "Дані про пожертви для {country} оновлено:",
    line: "{receiver} {delta} ({count} пожертв)",
    hashtags: `#{country} #пожертви`,
    more: "та {otherParties} інших партій {otherDelta} ({otherCount} пожертв)",
  },
  fr: {
    title: "Les données de dons pour {country} ont été actualisées :",
    line: "{receiver} {delta} ({count} dons)",
    hashtags: "#{country} #financementpolitique #transparence",
    more: "et {otherParties} autres partis {otherDelta} ({otherCount} dons)",
  },
  pt: {
    title: "Os dados de doações de {country} foram atualizados:",
    line: "{receiver} {delta} ({count} doações)",
    hashtags: "#{country} #doacoes #transparencia",
    more: "e mais {otherParties} partidos {otherDelta} ({otherCount} doações)",
  },
  it: {
    title: "I dati sulle donazioni per {country} sono stati aggiornati:",
    line: "{receiver} {delta} ({count} donazioni)",
    hashtags: "#{country} #donazioni #trasparenza",
    more: "e altri {otherParties} partiti {otherDelta} ({otherCount} donazioni)",
  },
} satisfies Record<ConstLocale, unknown>;

const toHashTag = (text: string): string => {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .replace(/^[^a-z]+/, "");
};

const getDonationsFromLastGitRevision = async (
  countryConfig: CountryConfig,
): Promise<Donation[]> => {
  log(`Fetching donations from last Git revision for ${countryConfig.code}`);

  const relativePath = `packages/data-pipeline/src/data/${countryConfig.code.toLowerCase()}/donations.ts`;

  // Get the file content from the previous Git revision
  const { stdout: tsContent } = await execAsync(
    `git show $(git log --format=%H --skip=1 -n 1 -- "${relativePath}"):${relativePath}`,
    { cwd: REPO_ROOT, maxBuffer: 1024 * 1024 * 1024 },
  );

  // Transpile TypeScript to JavaScript
  const { code: jsCode } = await transformWithOxc(tsContent, "donations.ts");

  // Execute the JavaScript code to get the default export
  const fnBody = jsCode.replace(/export\s+default\s+/, "return ");
  // oxlint-disable-next-line typescript/no-implied-eval
  const moduleFunction = new Function(fnBody);

  return moduleFunction() as Donation[];
};

type FlatPartySum = Record<
  string,
  {
    sum: number;
    count: number;
    delta: number;
  }
>;

const calculatePartySums = (donations: Donation[]): FlatPartySum => {
  return donations.reduce<FlatPartySum>((acc, donation) => {
    acc[donation[DonationField.Receiver]] ??= { sum: 0, count: 0, delta: 0 };
    acc[donation[DonationField.Receiver]].sum += donation[DonationField.Amount];
    acc[donation[DonationField.Receiver]].count++;

    return acc;
  }, {});
};

const main = async () => {
  for (const country of countries) {
    const currentDonations = await getDonations(country);
    const countryConfig = await getCountryConfig(country);

    const getDonationsFromLastRevision =
      await getDonationsFromLastGitRevision(countryConfig);

    const currentPartySums = calculatePartySums(currentDonations);
    const lastPartySums = calculatePartySums(getDonationsFromLastRevision);

    // calculate the difference
    const partySumsDiff: FlatPartySum = {};
    for (const partyId in currentPartySums) {
      const currentSum = currentPartySums[partyId];
      const lastSum = lastPartySums[partyId] || { sum: 0, count: 0 };

      partySumsDiff[partyId] = {
        sum: currentSum.sum,
        delta: currentSum.sum - lastSum.sum,
        count: currentSum.count - lastSum.count,
      };
    }

    const partyDiffs = Object.entries(partySumsDiff)
      .filter(([, data]) => data.delta !== 0)
      .toSorted(([, a], [, b]) => b.delta - a.delta);

    log("Found party diffs:", partyDiffs);

    const lang = countryTranslations[country];
    // We cast the base language to a BrowserBasedLocale for compatibility with formatters.
    // In this Node.js context, we don't have a navigator, so we stick to the base language.
    const browserLang = makeBrand<BrowserBasedLocale>(lang);

    const messages = JSON.parse(
      await fs.readFile(path.join(WEB_MESSAGES_DIR, `${lang}.json`), "utf8"),
    );

    const tCountries = createTranslator({
      locale: lang,
      messages,
      namespace: "countries",
    });

    let message = `${countryFlags[countryConfig.id]} ${interpolate(
      messageTranslations[lang].title,
      {
        country: getCountryName(countryConfig, tCountries),
      },
    )}\n`;

    partyDiffs.slice(0, PARTIES_TO_LIST_FULLY).forEach(([receiver, data]) => {
      message += `- ${interpolate(messageTranslations[lang].line, {
        receiver: getPartySync(countryConfig.id, receiver as ReceiverId)[
          PartyField.Short
        ],
        delta:
          deltaPrefix(data.delta) +
          formatCompactCountryCurrency(browserLang, data.delta, countryConfig),
        count: deltaPrefix(data.count) + data.count,
      })}\n`;
    });

    if (partyDiffs.length > PARTIES_TO_LIST_FULLY) {
      const otherParties = partyDiffs.slice(PARTIES_TO_LIST_FULLY);
      let otherDelta = 0;
      let otherCount = 0;
      otherParties.forEach(([, data]) => {
        otherDelta += data.delta;
        otherCount += data.count;
      });

      message += `${interpolate(messageTranslations[lang].more, {
        otherParties: otherParties.length,
        otherDelta:
          deltaPrefix(otherDelta) +
          formatCompactCountryCurrency(browserLang, otherDelta, countryConfig),
        otherCount: deltaPrefix(otherCount) + otherCount,
      })}`;
    }

    message += `\n${interpolate(messageTranslations[lang].hashtags, {
      country: toHashTag(getCountryName(countryConfig, tCountries)),
    })}`;

    message += `\nhttps://donation.watch/${lang}/${countryConfig.id}`;

    console.log("\n###\n");
    console.log(message);
    console.log("\n###\n");
  }
};

void main();
