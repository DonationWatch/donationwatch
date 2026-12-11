/**
 * Part of `pnpm test:i18n`, after `i18n-check`. Fails when:
 * - an `en` message puts a number next to a countable noun outside an ICU
 *   `plural` on that number,
 * - another locale drops a `plural` block that `en.json` has, or
 * - a locale's `plural` lacks a form its numbers need, such as Czech `few`
 *   (or `many` for decimal counts) or Latvian `zero`.
 *
 *   node scripts/i18n/check-plurals.ts
 */
import { readdirSync, readFileSync } from "node:fs";

import type { Messages } from "./icu-messages.ts";

import { findBareCounts } from "./find-bare-counts.ts";
import {
  findDroppedPlurals,
  findMissingCategories,
} from "./find-missing-plural-categories.ts";

const messagesDir = new URL("../../src/messages/", import.meta.url);
const readMessages = (file: string): Messages =>
  JSON.parse(readFileSync(new URL(file, messagesDir), "utf8"));

let failed = false;

const enMessages = readMessages("en.json");
const bareCounts = findBareCounts(enMessages);
if (bareCounts.length > 0) {
  failed = true;
  for (const { key, argument, noun } of bareCounts) {
    console.error(`en.json ${key}: {${argument}} ${noun}`);
  }
  console.error(
    `\n${bareCounts.length} number(s) next to a noun outside an ICU plural on that number.` +
      ` Use {${bareCounts[0].argument}, plural, one {…} other {…}}` +
      ` (see CODING_STANDARDS.md, "Plurals").` +
      ` If an argument holds a name, add it to NAME_ARGUMENTS in scripts/i18n/find-bare-counts.ts.\n`,
  );
}

const localeFiles = readdirSync(messagesDir).filter((file) =>
  file.endsWith(".json"),
);
const localeEntries = localeFiles.map((file) => ({
  file,
  locale: file.replace(/\.json$/, ""),
  messages: file === "en.json" ? enMessages : readMessages(file),
}));

const dropped = localeEntries
  .filter(({ file }) => file !== "en.json")
  .flatMap(({ file, messages }) =>
    findDroppedPlurals(enMessages, messages).map((entry) => ({
      file,
      ...entry,
    })),
  );
if (dropped.length > 0) {
  failed = true;
  for (const { file, key, argument } of dropped) {
    console.error(
      `${file} ${key}: missing {${argument}, plural, …} from en.json`,
    );
  }
  console.error(
    `\n${dropped.length} locale message(s) dropped an ICU plural present in en.json.\n`,
  );
}

const missing = localeEntries.flatMap(({ file, locale, messages }) =>
  findMissingCategories(messages, locale).map((entry) => ({ file, ...entry })),
);
if (missing.length > 0) {
  failed = true;
  for (const { file, key, argument, missing: categories } of missing) {
    console.error(
      `${file} ${key}: {${argument}, plural} lacks ${categories.join(", ")}`,
    );
  }
  console.error(
    `\n${missing.length} plural(s) lack a form the locale needs` +
      ` (Intl.PluralRules categories for 0–1000, plus 1.5 for decimal selectors).\n`,
  );
}

if (failed) process.exit(1);
console.log(
  "Plurals OK: no bare counts in en.json, all locales keep en plurals, no missing plural forms.",
);
