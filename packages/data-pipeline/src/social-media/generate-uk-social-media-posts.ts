import { TrackedCountry } from "@donationwatch/core/types/country";
import { DonationField } from "@donationwatch/core/types/donation";
import { select } from "@inquirer/prompts";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type { QuarterRef } from "./uk/uk-quarter-stats";

import { getDonations } from "../load-donations";
import { getCliFlag } from "../utils";
import { getUkChartCards } from "./uk/uk-chart-cards";
import { optimizePngBestEffort, renderChartToPng } from "./uk/uk-chart-theme";
import { buildPreviewHtml } from "./uk/uk-preview-html";
import {
  QUARTER_MONTHS,
  buildEditorialThread,
  buildUkQuarterReport,
  filterDonationsByQuarter,
  getQuarter,
} from "./uk/uk-quarter-stats";

type QuarterSummary = Pick<QuarterRef, "year" | "quarter" | "key">;

const log = (...args: unknown[]) =>
  console.log("[generate-uk-social-media-posts]", ...args);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PIPELINE_ROOT = path.resolve(__dirname, "../..");

const promptQuarterSelection = async (
  availableQuarters: QuarterSummary[],
): Promise<{ year: number; quarter: number }> => {
  const flagQuarter = getCliFlag("quarter");
  const cliQuarter = process.argv
    .slice(2)
    .find((arg) => /^\d{4}-?Q[1-4]$/i.test(arg));
  const target = flagQuarter || cliQuarter;

  if (target) {
    const match = target.match(/^(\d{4})-?Q?([1-4])$/i);
    if (match) {
      return {
        year: parseInt(match[1]!, 10),
        quarter: parseInt(match[2]!, 10),
      };
    }
  }

  if (process.env["CI"] === "true" && availableQuarters[0]) {
    return availableQuarters[0];
  }

  const selectedKey = await select({
    message: "Which quarter do you want to generate UK social media posts for?",
    choices: availableQuarters.map((q) => ({
      name: `${q.key} (${QUARTER_MONTHS[q.quarter]})`,
      value: q.key,
    })),
    default: availableQuarters[0]?.key,
  });

  const parsed = availableQuarters.find((q) => q.key === selectedKey);
  if (!parsed) {
    throw new Error(`Invalid quarter selected: ${selectedKey}`);
  }
  return parsed;
};

const main = async () => {
  const skipImages = process.argv.includes("--no-images");
  const allDonations = await getDonations(TrackedCountry.unitedkingdom);

  const quarterMap = new Map<string, QuarterSummary>();
  for (const d of allDonations) {
    const qInfo = getQuarter(d[DonationField.Date]);
    if (!quarterMap.has(qInfo.key)) {
      quarterMap.set(qInfo.key, qInfo);
    }
  }

  const availableQuarters = Array.from(quarterMap.values()).toSorted((a, b) =>
    b.key.localeCompare(a.key),
  );

  const { year, quarter } = await promptQuarterSelection(availableQuarters);
  log(`Selected quarter: Q${quarter} ${year}`);

  const currentDonations = filterDonationsByQuarter(
    allDonations,
    year,
    quarter,
  );

  if (currentDonations.length === 0) {
    console.log(`\nNo donations found for Q${quarter} ${year}.\n`);
    return;
  }

  const report = buildUkQuarterReport(allDonations, year, quarter);
  const { posts, brief } = buildEditorialThread(report);

  const outDir = path.join(
    PIPELINE_ROOT,
    "out",
    "social",
    `uk-${year}-Q${quarter}`,
  );
  await fs.mkdir(outDir, { recursive: true });

  const markdownParts = [
    `# UK Political Donations Social Thread: Q${quarter} ${year} (${report.monthsLabel})`,
    "",
    `Deep link: ${report.deepLinkUrl}`,
    "",
  ];

  for (const post of posts) {
    markdownParts.push(
      `## ${post.title}`,
      "",
      `**Attachment:** \`${post.imageFile}\` (${post.xCharCount}/280 X chars)`,
      "",
      "```",
      post.text,
      "```",
      "",
      `**Alt text:**`,
      `> ${post.altText}`,
      "",
    );
  }

  const previewHtml = buildPreviewHtml(report, posts, brief, !skipImages);

  await Promise.all([
    fs.writeFile(
      path.join(outDir, "posts.md"),
      markdownParts.join("\n"),
      "utf8",
    ),
    fs.writeFile(
      path.join(outDir, "brief.json"),
      `${JSON.stringify(brief, null, 2)}\n`,
      "utf8",
    ),
    fs.writeFile(path.join(outDir, "preview.html"), previewHtml, "utf8"),
  ]);

  const generatedImages: string[] = [];
  if (!skipImages) {
    const existingFiles = await fs.readdir(outDir);
    await Promise.all(
      existingFiles
        .filter((f) => /^\d{2}[a-z]?-.*\.png$/.test(f))
        .map((f) => fs.unlink(path.join(outDir, f))),
    );

    const cards = getUkChartCards(report);

    await Promise.all(
      cards.map(async ({ file, element }) => {
        const png = await renderChartToPng(element);
        const filePath = path.join(outDir, file);
        await fs.writeFile(filePath, png);
        await optimizePngBestEffort(filePath);
        generatedImages.push(filePath);
      }),
    );
  }

  console.log(`\n========================================`);
  console.log(`  UK Social Thread & Charts: Q${quarter} ${year}`);
  console.log(`========================================\n`);

  for (const post of posts) {
    console.log(`### ${post.title} [${post.xCharCount}/280 X chars]`);
    console.log(`Image: ${post.imageFile}\n`);
    console.log(post.text);
    console.log(`\nAlt text: ${post.altText}`);
    console.log(`\n----------------------------------------\n`);
  }

  console.log(`Output directory: ${outDir}`);
  console.log(`- preview.html`);
  console.log(`- posts.md`);
  console.log(`- brief.json`);
  for (const imgPath of generatedImages) {
    console.log(`- ${path.basename(imgPath)}`);
  }
  console.log("");
};

void main();
