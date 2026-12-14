import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, test } from "vitest";

const REPO_ROOT = path.resolve(import.meta.dirname, "../../../..");
const OXLINT_BIN = path.join(REPO_ROOT, "node_modules/.bin/oxlint");
const OXLINT_CONFIG = path.join(REPO_ROOT, ".oxlintrc.json");

interface OxlintDiagnostic {
  code: string;
  severity: string;
  labels: { span: { line: number } }[];
}

const PLUGIN = path.join(REPO_ROOT, "scripts/oxlint-plugins/donationwatch.mjs");

interface LintOptions {
  /** Lint with only this rule enabled instead of the repo config. */
  rule?: string;
  /** Fixture file name, e.g. to test file-name exceptions. */
  fileName?: string;
}

const lintSnippet = (
  source: string,
  { rule, fileName = "fixture.ts" }: LintOptions = {},
): OxlintDiagnostic[] => {
  const dir = mkdtempSync(path.join(tmpdir(), "dw-oxlint-"));
  const file = path.join(dir, fileName);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, source, "utf8");

  let config = OXLINT_CONFIG;
  if (rule) {
    config = path.join(dir, ".oxlintrc.json");
    writeFileSync(
      config,
      JSON.stringify({
        plugins: [],
        jsPlugins: [PLUGIN],
        categories: {},
        rules: { [`donationwatch/${rule}`]: "error" },
      }),
      "utf8",
    );
  }

  try {
    let stdout = "";
    try {
      stdout = execFileSync(
        OXLINT_BIN,
        ["--format", "json", "-c", config, file],
        { cwd: REPO_ROOT, encoding: "utf8" },
      );
    } catch (error) {
      stdout = String((error as { stdout?: string | Buffer }).stdout ?? "");
    }
    const parsed = JSON.parse(stdout) as { diagnostics: OxlintDiagnostic[] };
    return parsed.diagnostics.filter((d) =>
      d.code.startsWith("donationwatch("),
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

/** `[rule, line]` pairs, the shape most tests assert on. */
const lintLines = (source: string[], options: LintOptions = {}) =>
  lintSnippet(source.join("\n"), options).map((d) => [
    d.code.replace(/^donationwatch\((.*)\)$/, "$1"),
    d.labels[0]?.span.line,
  ]);

describe("donationwatch oxlint plugin: date helpers", () => {
  test("prefer-to-iso-date flags 10-char ISO date slices and split('T')[0]", () => {
    const diagnostics = lintSnippet(
      [
        "const a = new Date().toISOString().slice(0, 10);",
        "const b = new Date().toISOString().substring(0, 10);",
        'const c = new Date().toISOString().substring(0, "2020-01-01".length);',
        'const d = new Date().toISOString().split("T")[0];',
        "const e = (new Date().toISOString())!.slice(0, 10);",
        "export { a, b, c, d, e };",
      ].join("\n"),
    );

    expect(diagnostics.map((d) => [d.code, d.labels[0]?.span.line])).toEqual([
      ["donationwatch(prefer-to-iso-date)", 1],
      ["donationwatch(prefer-to-iso-date)", 2],
      ["donationwatch(prefer-to-iso-date)", 3],
      ["donationwatch(prefer-to-iso-date)", 4],
      ["donationwatch(prefer-to-iso-date)", 5],
    ]);
  });

  test("prefer-to-iso-date ignores non-10-char ISO slices", () => {
    const diagnostics = lintSnippet(
      [
        "const a = new Date().toISOString().slice(0, 4);",
        "const b = new Date().toISOString().slice(0, 7);",
        "const c = new Date().toISOString().slice(0, 19);",
        "const d = new Date().toISOString().slice(0);",
        "export { a, b, c, d };",
      ].join("\n"),
    );

    expect(diagnostics).toEqual([]);
  });

  test("prefer-donation-year flags slicing DonationField.Date to 4 chars", () => {
    const diagnostics = lintSnippet(
      [
        "declare const DonationField: { Date: 0 };",
        "declare const row: [string];",
        "const a = row[DonationField.Date].slice(0, 4);",
        "const b = row[DonationField.Date].substring(0, 4);",
        "const c = row[DonationField.Date]!.substring(0, 4);",
        "export { a, b, c };",
      ].join("\n"),
    );

    expect(diagnostics.map((d) => [d.code, d.labels[0]?.span.line])).toEqual([
      ["donationwatch(prefer-donation-year)", 3],
      ["donationwatch(prefer-donation-year)", 4],
      ["donationwatch(prefer-donation-year)", 5],
    ]);
  });

  test("prefer-donation-year ignores other date slices and lengths", () => {
    const diagnostics = lintSnippet(
      [
        "declare const DonationField: { Date: 0 };",
        "declare const row: [string];",
        "declare const dateStr: string;",
        "const a = row[DonationField.Date].slice(0, 10);",
        "const b = dateStr.slice(0, 4);",
        "export { a, b };",
      ].join("\n"),
    );

    expect(diagnostics).toEqual([]);
  });
});

describe("donationwatch oxlint plugin: copied helpers in loaders", () => {
  test("prefer-replace-all flags replace() with a one-character string", () => {
    expect(
      lintLines(
        [
          "declare const s: string;",
          'const a = s.replace(".", "");',
          'const b = s.replace(",", ".");',
          "export { a, b };",
        ],
        { rule: "prefer-replace-all" },
      ),
    ).toEqual([
      ["prefer-replace-all", 2],
      ["prefer-replace-all", 3],
    ]);
  });

  test("prefer-replace-all ignores longer strings, regexes and replaceAll", () => {
    expect(
      lintLines(
        [
          "declare const s: string;",
          'const a = s.replace("ca.", "");',
          'const b = s.replace(/\\./g, "");',
          'const c = s.replaceAll(".", "");',
          "export { a, b, c };",
        ],
        { rule: "prefer-replace-all" },
      ),
    ).toEqual([]);
  });

  test("no-manual-iso-date flags year-month-day template literals", () => {
    expect(
      lintLines(
        [
          "declare const year: string, month: string, day: string;",
          "declare const y: string, m: string, d: string;",
          "declare const yearPart: string, monthPart: string, dayPart: string;",
          "declare const monthNum: number, dayNum: number;",
          "const a = `${year}-${month}-${day}`;",
          "const b = `${y}-${m}-${d}`;",
          "const c = `20${yearPart}-${monthPart}-${dayPart}`;",
          'const e = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;',
          'const f = `${year}-${String(monthNum).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;',
          "export { a, b, c, e, f };",
        ],
        { rule: "no-manual-iso-date" },
      ),
    ).toEqual([
      ["no-manual-iso-date", 5],
      ["no-manual-iso-date", 6],
      ["no-manual-iso-date", 7],
      ["no-manual-iso-date", 8],
      ["no-manual-iso-date", 9],
    ]);
  });

  test("no-manual-iso-date ignores other dash-joined ids", () => {
    expect(
      lintLines(
        [
          "declare const year: string, quarter: string, idx: number;",
          "declare const didx: number, knabTypeId: number;",
          "const a = `${year}-${quarter}-${idx}`;",
          "const b = `${year}-${didx}-${idx}`;",
          "const c = `${year}-${knabTypeId}-${idx}`;",
          "const e = `${year}-${idx}`;",
          "export { a, b, c, e };",
        ],
        { rule: "no-manual-iso-date" },
      ),
    ).toEqual([]);
  });
});

describe("donationwatch oxlint plugin: no-local-copy-of-shared-helper", () => {
  test("flags local functions named like a core utils export", () => {
    expect(
      lintLines(
        [
          "const toIsoDate = (value: string) => value;",
          "function normalizeName(name: string) { return name; }",
          "const numbersSum = function (values: number[]) { return values.length; };",
          "export { toIsoDate, normalizeName, numbersSum };",
        ],
        { rule: "no-local-copy-of-shared-helper" },
      ),
    ).toEqual([
      ["no-local-copy-of-shared-helper", 1],
      ["no-local-copy-of-shared-helper", 2],
      ["no-local-copy-of-shared-helper", 3],
    ]);
  });

  test("ignores plain values, imports, methods and other names", () => {
    expect(
      lintLines(
        [
          'import { toIsoDate } from "@donationwatch/core/utils/date";',
          'const sourceId = "s1";',
          "const parseRow = (row: string) => row;",
          "class Loader { toIsoDate() { return toIsoDate(); } }",
          "export { sourceId, parseRow, Loader };",
        ],
        { rule: "no-local-copy-of-shared-helper" },
      ),
    ).toEqual([]);
  });
});

describe("donationwatch oxlint plugin: prefer-escape-html", () => {
  test("flags hand-written & escaping", () => {
    expect(
      lintLines(
        [
          "declare const s: string;",
          'const a = s.replaceAll("&", "&amp;");',
          'const b = s.replace(/&/g, "&amp;");',
          "export { a, b };",
        ],
        { rule: "prefer-escape-html" },
      ),
    ).toEqual([
      ["prefer-escape-html", 2],
      ["prefer-escape-html", 3],
    ]);
  });

  test("ignores other replacements and the helper's own file", () => {
    expect(
      lintLines(
        [
          "declare const s: string;",
          'const a = s.replaceAll("&", "and");',
          'const b = s.replaceAll("<", "&lt;");',
          "export { a, b };",
        ],
        { rule: "prefer-escape-html" },
      ),
    ).toEqual([]);
    expect(
      lintLines(
        [
          'export const escapeHtml = (v: string) => v.replaceAll("&", "&amp;");',
        ],
        { rule: "prefer-escape-html", fileName: "core/src/utils/string.ts" },
      ),
    ).toEqual([]);
  });
});

describe("donationwatch oxlint plugin: prefer-sum-by", () => {
  test("flags reduce() that adds to an accumulator starting at 0", () => {
    expect(
      lintLines(
        [
          "declare const xs: { sum: number }[];",
          "declare const ns: number[];",
          "const a = xs.reduce((acc, x) => acc + x.sum, 0);",
          "const b = ns.reduce((total, n) => total + n, 0);",
          "const c = xs.reduce(function (acc, x) { return acc + x.sum; }, 0);",
          "export { a, b, c };",
        ],
        { rule: "prefer-sum-by" },
      ),
    ).toEqual([
      ["prefer-sum-by", 3],
      ["prefer-sum-by", 4],
      ["prefer-sum-by", 5],
    ]);
  });

  test("ignores other reductions", () => {
    expect(
      lintLines(
        [
          "declare const ns: number[];",
          "const a = ns.reduce((acc, n) => acc * n, 1);",
          "const b = ns.reduce((acc, n) => acc + n, 10);",
          "const c = ns.reduce((acc, n) => Math.max(acc, n), 0);",
          'const d = ns.reduce((acc, n) => acc + String(n), "");',
          "export { a, b, c, d };",
        ],
        { rule: "prefer-sum-by" },
      ),
    ).toEqual([]);
  });
});

describe("donationwatch oxlint plugin: no-get-full-year", () => {
  test("flags getFullYear() and allows getUTCFullYear()", () => {
    expect(
      lintLines(
        [
          "declare const d: Date;",
          "const a = d.getFullYear();",
          "const b = new Date().getFullYear();",
          "const c = d.getUTCFullYear();",
          "export { a, b, c };",
        ],
        { rule: "no-get-full-year" },
      ),
    ).toEqual([
      ["no-get-full-year", 2],
      ["no-get-full-year", 3],
    ]);
  });
});

describe("donationwatch oxlint plugin: prefer-year-only-date", () => {
  test("flags a length-4 check on DonationField.Date", () => {
    expect(
      lintLines(
        [
          "declare const DonationField: { Date: 0 };",
          "declare const row: [string];",
          "const a = row[DonationField.Date].length === 4;",
          "const b = row[DonationField.Date].length !== 4;",
          "const c = 4 === row[DonationField.Date]!.length;",
          "export { a, b, c };",
        ],
        { rule: "prefer-year-only-date" },
      ),
    ).toEqual([
      ["prefer-year-only-date", 3],
      ["prefer-year-only-date", 4],
      ["prefer-year-only-date", 5],
    ]);
  });

  test("ignores other length checks", () => {
    expect(
      lintLines(
        [
          "declare const DonationField: { Date: 0 };",
          "declare const row: [string];",
          "declare const segments: string[];",
          "const a = segments.length === 4;",
          "const b = row[DonationField.Date].length === 10;",
          "export { a, b };",
        ],
        { rule: "prefer-year-only-date" },
      ),
    ).toEqual([]);
  });
});

describe("donationwatch oxlint plugin: no-raw-intl", () => {
  test("flags new Intl.* formatters", () => {
    expect(
      lintLines(
        [
          'const a = new Intl.DateTimeFormat("en", { month: "long" });',
          'const b = new Intl.ListFormat("en");',
          "export { a, b };",
        ],
        { rule: "no-raw-intl" },
      ),
    ).toEqual([
      ["no-raw-intl", 1],
      ["no-raw-intl", 2],
    ]);
  });

  test("ignores Intl types and static methods", () => {
    expect(
      lintLines(
        [
          "type Unit = Intl.RelativeTimeFormatUnit;",
          'const a = Intl.getCanonicalLocales("en");',
          "export type { Unit };",
          "export { a };",
        ],
        { rule: "no-raw-intl" },
      ),
    ).toEqual([]);
  });
});
