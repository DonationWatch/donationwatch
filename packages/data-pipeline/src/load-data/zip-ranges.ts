/** An inclusive range of numeric postal codes that belongs to one region. */
export interface ZipRange {
  from: number;
  till: number;
  region: string;
}

/**
 * Returns the region of the first range that contains `zip`. Both range ends
 * are included, so single-zip ranges (`from === till`) match too.
 */
export const findZipRegion = (ranges: ZipRange[], zip: string): string => {
  const number = parseInt(zip, 10);

  const found = ranges.find(
    (range) => range.from <= number && number <= range.till,
  );
  if (!found) {
    throw new Error(`Unable to map zipcode: ${zip}`);
  }

  return found.region;
};
