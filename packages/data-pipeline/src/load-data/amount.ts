export interface LocaleAmountFormat {
  /** The decimal separator. The other of `.` and `,` is a thousands separator. */
  decimal: "," | ".";
}

/**
 * Parses an amount written with thousands separators, e.g. `"1.234.567,89"`
 * (`decimal: ","`) or `"1,234,567.89"` (`decimal: "."`). Removes every
 * thousands separator, whitespace and apostrophe, not only the first one.
 */
export const parseLocaleAmount = (
  value: string,
  { decimal }: LocaleAmountFormat,
): number => {
  const thousands = decimal === "," ? "." : ",";
  const normalized = value
    .replace(/[\s'’]/g, "")
    .replaceAll(thousands, "")
    .replace(decimal, ".");

  return parseFloat(normalized);
};
