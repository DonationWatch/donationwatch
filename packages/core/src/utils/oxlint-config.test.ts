import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";

// An override's rule options replace the base options instead of extending
// them, so each no-restricted-imports override repeats the base list. This
// test keeps those copies from drifting.

interface RestrictedImportsOptions {
  paths?: unknown[];
  patterns?: unknown[];
}

interface OxlintConfig {
  rules: Record<string, unknown>;
  overrides: { files: string[]; rules?: Record<string, unknown> }[];
}

const config = JSON.parse(
  readFileSync(
    path.resolve(import.meta.dirname, "../../../../.oxlintrc.json"),
    "utf8",
  ),
) as OxlintConfig;

const restrictedImports = (
  rules: Record<string, unknown> | undefined,
): RestrictedImportsOptions | undefined => {
  const rule = rules?.["no-restricted-imports"];
  return Array.isArray(rule)
    ? (rule[1] as RestrictedImportsOptions)
    : undefined;
};

/**
 * Base restrictions an override leaves out on purpose, keyed by its `files`.
 * shadcn components in packages/ui use `import * as React from "react"`,
 * which the `react` importNames restriction rejects; no-restricted-properties
 * still bans React.useContext and React.forwardRef there.
 */
const ALLOWED_OMISSIONS: Record<string, string[]> = {
  "packages/ui/**/*": ["react"],
};

const base = restrictedImports(config.rules)!;
const overrides = config.overrides.filter((override) =>
  restrictedImports(override.rules),
);

describe(".oxlintrc.json no-restricted-imports overrides", () => {
  test("the base config restricts imports", () => {
    expect(base.paths?.length).toBeGreaterThan(0);
    expect(overrides.length).toBeGreaterThan(0);
  });

  test.each(overrides.map((override) => [override.files.join(", "), override]))(
    "%s keeps every base restriction",
    (_, override) => {
      const options = restrictedImports(override.rules)!;
      const omitted = ALLOWED_OMISSIONS[override.files.join(", ")] ?? [];
      const basePaths = (base.paths ?? []).filter(
        (entry) => !omitted.includes((entry as { name: string }).name),
      );
      expect(options.paths).toEqual(expect.arrayContaining(basePaths));
      expect(options.patterns).toEqual(
        expect.arrayContaining(base.patterns ?? []),
      );
    },
  );
});
