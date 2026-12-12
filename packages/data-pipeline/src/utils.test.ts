import { describe, expect, test } from "vitest";

import {
  getCliCountries,
  jsonAsTsModule,
  jsonAsTsModuleWithType,
  parseJsonTsModule,
} from "./utils";

describe("parseJsonTsModule", () => {
  const data = [
    { 0: "2024-1", 3: 'Donor "Quoted" (Ltd)', 4: 1500.5 },
    { 0: "2024-2", 3: 'ends with ")', 4: -20 },
  ];

  test("reads back what jsonAsTsModule wrote", () => {
    expect(parseJsonTsModule(jsonAsTsModule(JSON.stringify(data)))).toEqual(
      data,
    );
  });

  test("reads back what jsonAsTsModuleWithType wrote, with a trailing newline", () => {
    const source = jsonAsTsModuleWithType(JSON.stringify(data), {
      name: "Donation[]",
      as: "Donation[]",
      import:
        'import type { Donation } from "@donationwatch/core/types/donation";',
    });

    expect(parseJsonTsModule(`${source}\n`)).toEqual(data);
  });

  test("rejects a file that is not a JSON-as-TS module", () => {
    expect(() => parseJsonTsModule("export default [];")).toThrow();
  });
});

describe("getCliCountries", () => {
  test("resolves country codes and IDs from --countries", () => {
    expect(getCliCountries(["--", "--countries=fi,unitedkingdom"])).toEqual([
      "finland",
      "unitedkingdom",
    ]);
  });

  test("accepts --country as an alias", () => {
    expect(getCliCountries(["--country", "DE"])).toEqual(["germany"]);
  });

  test("returns every country for --countries=all", () => {
    expect(getCliCountries(["--countries=all"])).toContain("finland");
    expect(getCliCountries(["--countries=all"])).toContain("austria");
  });

  test("returns undefined without the flag", () => {
    expect(getCliCountries(["--dataset=fake"])).toBeUndefined();
  });

  test("rejects an unknown country", () => {
    expect(() => getCliCountries(["--countries=XX"])).toThrow(/Unknown/);
  });

  test("rejects an empty --countries value", () => {
    expect(() => getCliCountries(["--countries="])).toThrow(/Empty/);
    expect(() => getCliCountries(["--countries=,"])).toThrow(/Empty/);
  });
});
