import { describe, expect, test } from "vitest";

import {
  COUNTRIES,
  COUNTRY_CODE_LIST,
  COUNTRY_CODES,
  countryCodesToCountry,
} from "./countries";

describe("countries registries", () => {
  test("COUNTRIES and COUNTRY_CODES stay in 1:1 bijection with unique codes", () => {
    expect(Object.keys(COUNTRY_CODES)).toHaveLength(COUNTRIES.size);
    expect(new Set(COUNTRY_CODE_LIST).size).toBe(COUNTRIES.size);

    for (const country of COUNTRIES) {
      const code = COUNTRY_CODES[country];
      expect(code).toBeTruthy();
      expect(countryCodesToCountry[code]).toBe(country);
    }
  });
});
