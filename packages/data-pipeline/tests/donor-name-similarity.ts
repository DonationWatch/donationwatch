import { normalizeSearch } from "@donationwatch/core/utils/string";

/** Legal forms, titles and filler words, which do not tell donors apart. */
const GENERIC_WORDS = new Set(
  [
    "ab ag as bv co gmbh inc kg limited llc llp ltd mbh nv plc pty sa se spa srl",
    "company corp corporation group groep holding holdings",
    "coop cooperativa soc societa",
    "dr jr mr mrs ms sr",
    "and de der die et for of the und van von",
  ].flatMap((words) => words.split(" ")),
);

const distinctiveWords = (name: string): string[] => {
  const words = name
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .map(normalizeSearch)
    .filter((word) => word.length > 1);
  const distinctive = words.filter((word) => !GENERIC_WORDS.has(word));
  return distinctive.length > 0 ? distinctive : words;
};

/** The share of the name's distinctive words that occur in `text`. */
const wordCoverage = (name: string, text: string): number => {
  const words = distinctiveWords(name);
  if (words.length === 0) return 0;
  return words.filter((word) => text.includes(word)).length / words.length;
};

const trigrams = (text: string): Set<string> => {
  const grams = new Set<string>();
  for (let i = 0; i < Math.max(1, text.length - 2); i++) {
    grams.add(text.slice(i, i + 3));
  }
  return grams;
};

const trigramSimilarity = (a: string, b: string): number => {
  const gramsA = trigrams(a);
  const gramsB = trigrams(b);
  return (2 * gramsA.intersection(gramsB).size) / (gramsA.size + gramsB.size);
};

/**
 * How much two spellings of a donor name have in common, from 0 to 1.
 *
 * Takes the best of three measures, so an abbreviated, extended or misspelled
 * name still scores high. It only looks at the two names: the score of a pair
 * does not change when other donors are added.
 */
export const donorNameSimilarity = (a: string, b: string): number => {
  const textA = normalizeSearch(a);
  const textB = normalizeSearch(b);
  return Math.max(
    trigramSimilarity(textA, textB),
    wordCoverage(a, textB),
    wordCoverage(b, textA),
  );
};
