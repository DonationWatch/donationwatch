import { lint } from "@google/design.md/linter";
import { readFileSync } from "node:fs";

// Lints DESIGN.md with @google/design.md and adds two checks the CLI cannot:
// - a missing `@path` file reference fails the run (the CLI only warns), and
// - every color token must equal its value in apps/web/src/app/globals.css,
//   which is the source of truth DESIGN.md copies.

const DESIGN_MD = "DESIGN.md";
const GLOBALS_CSS = "apps/web/src/app/globals.css";
const TAILWIND_THEME_CSS = "apps/web/node_modules/tailwindcss/theme.css";

type CssVars = Map<string, string>;

function readVars(block: string): CssVars {
  const vars: CssVars = new Map();
  for (const [, name, value] of block.matchAll(/--([\w-]+):\s*([^;]+);/g)) {
    vars.set(name, value.replace(/\s*!important$/, "").trim());
  }
  return vars;
}

function blockAfter(css: string, opener: RegExp): string {
  const match = opener.exec(css);
  if (!match) throw new Error(`${GLOBALS_CSS}: no block matches ${opener}`);
  const start = match.index + match[0].length;
  return css.slice(start, css.indexOf("}", start));
}

const css = readFileSync(GLOBALS_CSS, "utf8");
// The first `@theme` holds the brand ramp; its semantic colors are overridden
// by `@theme inline`, so semantic tokens are read from `:root` instead.
const brandRamp = readVars(blockAfter(css, /^@theme\s*\{/m));
const light = readVars(blockAfter(css, /^:root\s*\{/m));
const dark = readVars(
  blockAfter(css, /prefers-color-scheme:\s*dark\)\s*\{\s*:root\s*\{/),
);
const tailwindTheme = readVars(readFileSync(TAILWIND_THEME_CSS, "utf8"));

function resolveVar(value: string): string {
  return value.replace(/var\(--([\w-]+)\)/g, (ref, name: string) => {
    const resolved = brandRamp.get(name) ?? tailwindTheme.get(name);
    if (!resolved) throw new Error(`${GLOBALS_CSS}: cannot resolve ${ref}`);
    return resolveVar(resolved);
  });
}

function cssValueFor(token: string): string | undefined {
  if (token.startsWith("dark.")) return dark.get(token.slice("dark.".length));
  return light.get(token) ?? brandRamp.get(`color-${token}`);
}

const report = lint(readFileSync(DESIGN_MD, "utf8"), { filePath: DESIGN_MD });
const problems: string[] = [];

for (const finding of report.findings) {
  const line = `${finding.severity} ${finding.rule} ${finding.path ?? ""}: ${finding.message}`;
  if (finding.severity === "error" || finding.rule === "broken-ref") {
    problems.push(line);
  } else {
    console.log(line);
  }
}

// Convert the globals.css values with the same parser as the tokens by
// linting a synthetic DESIGN.md, then compare the resolved hex values.
const cssValues = new Map<string, string>();
for (const token of report.designSystem.colors.keys()) {
  const value = cssValueFor(token);
  if (value) {
    cssValues.set(token, resolveVar(value));
  } else {
    problems.push(
      `colors.${token}: no matching variable in ${GLOBALS_CSS} (:root, dark :root, or @theme --color-${token})`,
    );
  }
}
// Group tokens like `dark.background` become flat keys, so the synthetic
// document has no groups to resolve.
const flatKey = (token: string) => token.replaceAll(".", "--");
const fromCss = lint(
  [
    "---",
    "version: alpha",
    "name: globals.css",
    "colors:",
    ...[...cssValues].map(
      ([token, value]) => `  ${flatKey(token)}: ${JSON.stringify(value)}`,
    ),
    "---",
    "",
  ].join("\n"),
).designSystem.colors;
for (const token of cssValues.keys()) {
  const expected = fromCss.get(flatKey(token))?.hex;
  const actual = report.designSystem.colors.get(token)?.hex;
  if (expected !== actual) {
    problems.push(
      `colors.${token}: DESIGN.md has ${actual}, ${GLOBALS_CSS} resolves to ${expected ?? "an unparsable value"}`,
    );
  }
}

const { errors, warnings, infos } = report.summary;
console.log(
  `\n${DESIGN_MD}: ${errors} errors, ${warnings} warnings, ${infos} infos; ${cssValues.size} colors checked against ${GLOBALS_CSS}`,
);
if (problems.length > 0) {
  console.error(`\n${problems.length} problem(s):\n${problems.join("\n")}`);
  process.exitCode = 1;
}
