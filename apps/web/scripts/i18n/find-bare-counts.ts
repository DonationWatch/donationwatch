/**
 * Finds messages that put a number argument next to a countable noun outside
 * an ICU `plural` block, such as `{count} donations`. The rule is in
 * CODING_STANDARDS.md ("Plurals"). ICU types a plain `{count}` as "any", so
 * the check guesses from the words that follow: an argument followed by a
 * countable noun (optionally after adjectives) counts as a number unless its
 * name is in NAME_ARGUMENTS. Inside a `plural`, only the selector itself or
 * its `formatted…` twin may stand before a noun (`{count, plural, one
 * {{formattedCount} donor} …}`); any other number there gets the wrong form.
 * A `#` before a noun is flagged too: it formats with the route locale.
 */
import {
  type MessageFormatElement,
  parse,
  TYPE,
} from "@formatjs/icu-messageformat-parser";

import { flattenMessages, type Messages } from "./icu-messages.ts";

export type BareCount = { key: string; argument: string; noun: string };

/** Countable nouns, singular and plural, that a number can count. */
const NOUNS = new Set(
  [
    ["check", "checks"],
    ["committee", "committees"],
    ["contribution", "contributions"],
    ["country", "countries"],
    ["day", "days"],
    ["donation", "donations"],
    ["donor", "donors"],
    ["entry", "entries"],
    ["month", "months"],
    ["movement", "movements"],
    ["name", "names"],
    ["party", "parties"],
    ["record", "records"],
    ["sector", "sectors"],
    ["state", "states"],
    ["time", "times"],
    ["transaction", "transactions"],
    ["type", "types"],
    ["year", "years"],
  ].flat(),
);

/** Words that can stand between the number and its noun. */
const ADJECTIVES = new Set([
  "active",
  "biggest",
  "different",
  "disclosed",
  "distinct",
  "documented",
  "federal",
  "individual",
  "largest",
  "named",
  "new",
  "other",
  "political",
  "registered",
  "separate",
  "single",
  "unique",
]);

/**
 * Argument names that hold a name, a year or an amount, never a count:
 * `{party} party page`, `{year} donors`, `{amount} donation from …`.
 */
const NAME_ARGUMENTS = new Set([
  "amount",
  "biggestSpanParty",
  "country",
  "donor",
  "donorSum",
  "party",
  "sum",
  "year",
]);

export function findBareCounts(messages: Messages): BareCount[] {
  return flattenMessages(messages).flatMap(([key, value]) =>
    scan(parse(value), key, []),
  );
}

function scan(
  elements: MessageFormatElement[],
  key: string,
  selectors: string[],
): BareCount[] {
  return elements.flatMap((element, index) => {
    if (element.type === TYPE.select) {
      return Object.values(element.options).flatMap((option) =>
        scan(option.value, key, selectors),
      );
    }
    if (element.type === TYPE.plural) {
      return Object.values(element.options).flatMap((option) =>
        scan(option.value, key, [...selectors, element.value]),
      );
    }
    if (element.type === TYPE.tag) {
      return scan(element.children, key, selectors);
    }
    let argument: string;
    if (element.type === TYPE.pound) {
      // `#` formats with the route locale, not the browser locale.
      argument = "#";
    } else if (element.type === TYPE.argument) {
      argument = element.value;
      if (NAME_ARGUMENTS.has(argument)) return [];
      if (selectors.some((selector) => selects(selector, argument))) return [];
    } else {
      return [];
    }
    const next = elements[index + 1];
    if (next?.type !== TYPE.literal || !/^\s/.test(next.value)) return [];
    const noun = countedNoun(next.value);
    return noun ? [{ key, argument, noun }] : [];
  });
}

/** Whether `argument` shows the number that `selector` picks the form for. */
function selects(selector: string, argument: string): boolean {
  return (
    argument === selector ||
    argument === `formatted${selector[0].toUpperCase()}${selector.slice(1)}`
  );
}

/** The countable noun at the start of `text`, after any adjectives. */
function countedNoun(text: string): string | undefined {
  for (const word of text.toLowerCase().match(/\p{L}+/gu) ?? []) {
    if (NOUNS.has(word)) return word;
    if (!ADJECTIVES.has(word)) return undefined;
  }
  return undefined;
}
