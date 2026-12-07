import { describe, expect, test } from "vitest";

import {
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
