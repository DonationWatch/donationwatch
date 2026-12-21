import { globSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";

test("every country loader has a test next to it", () => {
  const loaderDirs = new Set(
    globSync("*/*-loader.ts", { cwd: import.meta.dirname }).map((file) =>
      path.dirname(file),
    ),
  );
  const testedDirs = new Set(
    globSync("*/*.test.ts", { cwd: import.meta.dirname }).map((file) =>
      path.dirname(file),
    ),
  );

  expect(loaderDirs.size).toBeGreaterThan(0);
  expect([...loaderDirs].filter((dir) => !testedDirs.has(dir))).toEqual([]);
});
