/**
 * Prints what a crawler without JavaScript reads from a page: the h1, h2s,
 * meta description, robots tag and lead paragraph of its server HTML.
 *
 *   pnpm ssr:check /en/germany/2023/donors              # local `pnpm dev`
 *   pnpm ssr:check /en/germany/2023 --origin=http://localhost:3001
 *   pnpm ssr:check https://<preview>.workers.dev/en/germany/2023/donors
 *
 * Exits with 1 when the page does not answer 200 or has no single h1.
 *
 * With `--hydration`, compares the text of each page section
 * (`section[aria-labelledby^=sec-]`: paragraphs and list rows) with
 * JavaScript off against the hydrated page, in a headless browser:
 *
 *   pnpm ssr:check /en/germany/party/CDU/donors --hydration
 *
 * Exits with 1 when server text changes or goes away after hydration, or a
 * section renders on only one side. Rows added after loading only count.
 */
import { parseArgs } from "node:util";

import { checkHydration } from "./check-hydration.ts";
import { inspectServerHtml } from "./inspect-server-html.ts";

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    origin: { type: "string", default: "http://localhost:3000" },
    hydration: { type: "boolean", default: false },
  },
});

const [target] = positionals;
if (!target || positionals.length > 1) {
  console.error(
    "Usage: pnpm ssr:check <url-or-path> [--origin=http://localhost:3000] [--hydration]",
  );
  process.exit(2);
}

const url = new URL(target, values.origin);

if (values.hydration) {
  process.exit(await checkHydration(url));
}

const response = await fetch(url, { redirect: "follow" });
const report = inspectServerHtml(await response.text());

const line = (label: string, value: string | null) =>
  console.log(`${label.padEnd(12)} ${value ?? "(none)"}`);

line("url", response.url);
line("status", String(response.status));
line("title", report.title);
if (report.h1.length === 0) line("h1", null);
report.h1.forEach((h1) => line("h1", h1));
report.h2.forEach((h2) => line("h2", h2));
line("description", report.metaDescription);
line("robots", report.robots);
line("lead", report.lead);

const problems = [
  response.status !== 200 && `status ${response.status}`,
  report.h1.length !== 1 && `${report.h1.length} h1 elements`,
].filter(Boolean);
if (problems.length > 0) {
  console.error(`\nFAIL: ${problems.join(", ")}`);
  process.exit(1);
}
