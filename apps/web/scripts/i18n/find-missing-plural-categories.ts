/**
 * Finds:
 * - ICU `plural` blocks that lack a form the locale needs (such as Czech
 *   `few` for whole numbers, or Czech `many` for decimal counts like `mean`),
 * - non-English messages that drop a `plural` block present in `en.json`
 *   (`i18n-check` checks key/placeholder parity, not whether a locale kept a
 *   `plural`).
 */
import {
  type MessageFormatElement,
  parse,
  TYPE,
} from "@formatjs/icu-messageformat-parser";

import { flattenMessages, type Messages } from "./icu-messages.ts";

export type MissingCategories = {
  key: string;
  argument: string;
  missing: string[];
};

export type DroppedPlural = {
  key: string;
  argument: string;
};

/**
 * Plural selectors (`<key>:<argument>`) that receive decimal values (e.g.
 * averages) and therefore also need the locale's fractional plural category
 * (such as Czech `many` for `1.5`).
 */
const DECIMAL_PLURALS = new Set(["donors.histogram.p1:mean"]);

/**
 * The categories that whole numbers up to 1,000 select. Larger and decimal
 * numbers can select more (French `many` for 1,000,000, Czech `many` for
 * 1.5); most counts on this site are whole numbers, and decimal selectors are
 * listed in DECIMAL_PLURALS.
 */
function integerCategories(locale: string): Set<string> {
  const rules = new Intl.PluralRules(locale);
  const categories = new Set<string>();
  for (let n = 0; n <= 1000; n++) categories.add(rules.select(n));
  return categories;
}

export function findMissingCategories(
  messages: Messages,
  locale: string,
  decimalPlurals: ReadonlySet<string> = DECIMAL_PLURALS,
): MissingCategories[] {
  const required = integerCategories(locale);
  const decimalCategory = new Intl.PluralRules(locale).select(1.5);
  return flattenMessages(messages).flatMap(([key, value]) =>
    scan(parse(value), key, required, decimalCategory, decimalPlurals),
  );
}

function scan(
  elements: MessageFormatElement[],
  key: string,
  required: Set<string>,
  decimalCategory: string,
  decimalPlurals: ReadonlySet<string>,
): MissingCategories[] {
  return elements.flatMap((element) => {
    if (element.type === TYPE.tag) {
      return scan(
        element.children,
        key,
        required,
        decimalCategory,
        decimalPlurals,
      );
    }
    if (element.type !== TYPE.select && element.type !== TYPE.plural) {
      return [];
    }
    const nested = Object.values(element.options).flatMap((option) =>
      scan(option.value, key, required, decimalCategory, decimalPlurals),
    );
    if (element.type !== TYPE.plural || element.pluralType === "ordinal") {
      return nested;
    }
    const needed = decimalPlurals.has(`${key}:${element.value}`)
      ? new Set([...required, decimalCategory])
      : required;
    const missing = [...needed].filter(
      (category) => !(category in element.options),
    );
    return missing.length > 0
      ? [{ key, argument: element.value, missing }, ...nested]
      : nested;
  });
}

function collectPluralArguments(elements: MessageFormatElement[]): Set<string> {
  const args = new Set<string>();
  for (const element of elements) {
    if (element.type === TYPE.tag) {
      for (const arg of collectPluralArguments(element.children)) args.add(arg);
    } else if (element.type === TYPE.select || element.type === TYPE.plural) {
      if (element.type === TYPE.plural && element.pluralType !== "ordinal") {
        args.add(element.value);
      }
      for (const option of Object.values(element.options)) {
        for (const arg of collectPluralArguments(option.value)) args.add(arg);
      }
    }
  }
  return args;
}

export function findDroppedPlurals(
  source: Messages,
  target: Messages,
): DroppedPlural[] {
  const targetByKey = new Map(flattenMessages(target));
  return flattenMessages(source).flatMap(([key, sourceValue]) => {
    const targetValue = targetByKey.get(key);
    if (targetValue === undefined) return [];
    const sourcePlurals = collectPluralArguments(parse(sourceValue));
    if (sourcePlurals.size === 0) return [];
    const targetPlurals = collectPluralArguments(parse(targetValue));
    return [...sourcePlurals]
      .filter((argument) => !targetPlurals.has(argument))
      .map((argument) => ({ key, argument }));
  });
}
