import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

const REPO_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../..",
);
const OXLINT_BIN = path.join(REPO_ROOT, "node_modules/.bin/oxlint");
const OXLINT_CONFIG = path.join(REPO_ROOT, ".oxlintrc.json");

interface OxlintDiagnostic {
  code: string;
  severity: string;
  labels: { span: { line: number } }[];
}

const lintSnippet = (source: string): OxlintDiagnostic[] => {
  const dir = mkdtempSync(path.join(tmpdir(), "dw-oxlint-"));
  const file = path.join(dir, "fixture.ts");
  writeFileSync(file, source, "utf8");

  try {
    let stdout = "";
    try {
      stdout = execFileSync(
        OXLINT_BIN,
        ["--format", "json", "-c", OXLINT_CONFIG, file],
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

describe("donationwatch date-helpers oxlint plugin", () => {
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
