import fs from "fs/promises";
import os from "os";
import path from "path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";

import { findCrnsInCache } from "./companies-house";

describe("findCrnsInCache", () => {
  let cacheDir: string;
  const writeDump = (content: string) =>
    fs.writeFile(path.join(cacheDir, "valid-company-numbers.txt"), content);

  beforeEach(async () => {
    cacheDir = await fs.mkdtemp(path.join(os.tmpdir(), "companies-house-"));
  });

  afterEach(async () => {
    await fs.rm(cacheDir, { recursive: true, force: true });
  });

  test("returns the requested numbers that are in the dump", async () => {
    await writeDump(
      "00000001\tFIRST LTD\n00000002\n00000003\tTHIRD LTD\n00000004\tLAST LTD",
    );

    const found = await findCrnsInCache(
      cacheDir,
      new Set(["00000002", "00000004", "09999999"]),
    );

    expect(found).toEqual(new Set(["00000002", "00000004"]));
  });

  test("matches whole numbers only, not prefixes or company names", async () => {
    await writeDump("00000012\t00000001 HOLDINGS LTD\n");

    const found = await findCrnsInCache(cacheDir, new Set(["00000001"]));

    expect(found).toEqual(new Set());
  });

  test("returns null when there is no dump", async () => {
    expect(await findCrnsInCache(cacheDir, new Set(["00000001"]))).toBeNull();
  });

  test("returns null when the dump has no entries, so nothing is treated as unverified", async () => {
    await writeDump("\n\n");

    expect(await findCrnsInCache(cacheDir, new Set(["00000001"]))).toBeNull();
  });
});
