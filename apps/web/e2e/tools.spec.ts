import type { Download } from "@playwright/test";

import { PROD_URL, SITE_NAME } from "@donationwatch/core/utils/config";
import { currentYear, toIsoDate } from "@donationwatch/core/utils/date";
import { formatDonationDate } from "@donationwatch/core/utils/formatter";
import { getCountryConfig } from "@donationwatch/data/queries/get-country-config";
import { expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

import { test } from "./util/fixture";

test.describe("Tools", () => {
  test.describe("Data export", () => {
    test.beforeEach(async ({ page, baseURL }) => {
      await page.goto(`${baseURL}/germany/tools/data`);
    });

    test(`has actions`, async ({
      accessibility,
      tools,
      clipboardAccess,
      toasts,
      translations,
      locale,
    }) => {
      await test.step("download action", async () => {
        await expect(tools.dataExport.downloadCSV).toBeEnabled();
        await expect(tools.dataExport.downloadJSON).toBeEnabled();
      });

      await accessibility.check();

      await test.step("copy citation action", async () => {
        const now = new Date();
        const isoDate = toIsoDate(now);
        const year = currentYear(now);
        const country = translations("countries.DE");
        const formattedDate = formatDonationDate(locale, isoDate, "long");
        const title = translations("citation.data", {
          country,
        });

        await test.step("APA style", async () => {
          const menu = await tools.dataExport.copyCitation.open();
          await menu.selectItemByName("APA");
          await expect(toasts.getToast("success")).toHaveText(
            translations("citation.success", { style: "APA" }),
          );

          expect(await clipboardAccess.read()).toBe(
            translations("citation.apa", {
              title,
              year,
              date: formattedDate,
              url: `${PROD_URL}/en/germany`,
            }),
          );
        });

        // wait for toasts to be gone
        await toasts.expectVisible(0);

        await test.step("BibLaTeX style", async () => {
          const menu = await tools.dataExport.copyCitation.open();
          await menu.selectItemByName("BibLaTeX");
          await expect(toasts.getToast("success")).toHaveText(
            translations("citation.success", { style: "BibLaTeX" }),
          );

          expect(await clipboardAccess.read())
            .toBe(`@dataset{DonationWatch${year}Data,
\ttitle = {${title}},
\tauthor = {{${SITE_NAME}}},
\tdate = {${year}},
\turl = {${PROD_URL}/en/germany},
\turldate = {${isoDate}}
}`);
        });
      });
    });

    test("downloads CSV with companion LICENSE.txt and wrapped JSON", async ({
      page,
      tools,
    }) => {
      await expect(tools.dataExport.downloadCSV).toBeEnabled();

      await test.step("CSV triggers dual download with LICENSE.txt", async () => {
        const downloads: Download[] = [];
        const onDownload = (download: Download) => {
          downloads.push(download);
        };
        page.on("download", onDownload);

        try {
          await tools.dataExport.downloadCSV.click();
          await expect.poll(() => downloads.length).toBe(2);
        } finally {
          page.off("download", onDownload);
        }

        const csvDownload = downloads.find((d) =>
          /^DonationWatch-donations-germany-\d{4}-\d{2}-\d{2}\.csv$/.test(
            d.suggestedFilename(),
          ),
        );
        const licenseDownload = downloads.find((d) =>
          /^DonationWatch-donations-germany-\d{4}-\d{2}-\d{2}-LICENSE\.txt$/.test(
            d.suggestedFilename(),
          ),
        );
        expect(csvDownload).toBeDefined();
        expect(licenseDownload).toBeDefined();

        const licensePath = await licenseDownload!.path();
        expect(licensePath).toBeTruthy();
        const licenseText = await readFile(licensePath!, "utf8");
        expect(licenseText).toContain("License: CC BY 4.0");
        expect(licenseText).toContain("Nutzungsbedingungen DIP");
        expect(licenseText).toContain("Credit line:");
      });

      await test.step("JSON download wraps donations with license notice", async () => {
        const downloadPromise = page.waitForEvent("download");
        await tools.dataExport.downloadJSON.click();
        const download = await downloadPromise;

        expect(download.suggestedFilename()).toMatch(
          /^DonationWatch-donations-germany-\d{4}-\d{2}-\d{2}\.json$/,
        );

        const jsonPath = await download.path();
        expect(jsonPath).toBeTruthy();
        const payload = JSON.parse(await readFile(jsonPath!, "utf8")) as {
          license: { name: string; url: string };
          attribution: string;
          source: { name: string; url: string; reuse: string };
          donations: unknown[];
        };
        expect(payload.license.name).toBe("CC BY 4.0");
        expect(payload.source.reuse).toBe("attribution");
        expect(payload.attribution).toContain("Deutscher Bundestag");
        expect(Array.isArray(payload.donations)).toBe(true);
        expect(payload.donations.length).toBeGreaterThan(0);
      });
    });
  });

  test.describe("Bar chart race", () => {
    test.beforeEach(async ({ page, baseURL }) => {
      await page.goto(`${baseURL}/germany/tools/bar-chart-race`);
    });

    test(`persists filters in the url`, async ({
      page,
      accessibility,
      tools,
      country,
    }) => {
      const countryConfig = await getCountryConfig(country);

      const { barChartRaceTool } = tools;

      await expect(tools.barChartRaceTool.downloadVideoButton).toBeVisible();
      await accessibility.check();

      await test.step("Initial URL has default parameters", async () => {
        const url = new URL(page.url());
        expect(url.searchParams).toBeDefined();
      });

      await test.step("Clicking legislative year range updates URL", async (step) => {
        step.skip(
          !countryConfig.legislativeYears,
          "not all countries have legislative sessions",
        );

        await barChartRaceTool.legislativeYearButton("2018-2021").click();

        await expect
          .poll(() => new URL(page.url()).searchParams.get("from"))
          .toBe("2018");
        await expect
          .poll(() => new URL(page.url()).searchParams.get("to"))
          .toBe("2021");
      });

      await test.step("Clicking individual year updates URL", async () => {
        await barChartRaceTool.individualYearButton(2020).click();

        await expect
          .poll(() => new URL(page.url()).searchParams.get("from"))
          .toBe("2020");
        await expect
          .poll(() => new URL(page.url()).searchParams.get("to"))
          .toBe("2020");
      });

      await test.step("Clicking group by receiver updates URL", async () => {
        await barChartRaceTool.receiverButton.click();

        await expect
          .poll(() => new URL(page.url()).searchParams.get("groupBy"))
          .toBe("receiver");
      });

      await test.step("Clicking group by donor updates URL", async () => {
        await barChartRaceTool.donorButton.click();

        await expect
          .poll(() => new URL(page.url()).searchParams.get("groupBy"))
          .toBe(null);
      });

      await test.step("Clicking 30s animation duration updates URL", async () => {
        await barChartRaceTool.animationDurationButton("30s").click();

        await expect
          .poll(() => new URL(page.url()).searchParams.get("duration"))
          .toBe("30000");
      });

      await test.step("Clicking 60s animation duration updates URL", async () => {
        await barChartRaceTool.animationDurationButton("60s").click();

        await expect
          .poll(() => new URL(page.url()).searchParams.get("duration"))
          .toBe("60000");
      });

      await test.step("Clicking 10s animation duration updates URL to default", async () => {
        await barChartRaceTool.animationDurationButton("10s").click();

        await expect
          .poll(() => new URL(page.url()).searchParams.get("duration"))
          .toBe(null);
      });

      await test.step("Clicking different individual year updates URL", async () => {
        await barChartRaceTool.individualYearButton(2023).click();

        await expect
          .poll(() => new URL(page.url()).searchParams.get("from"))
          .toBe("2023");
        await expect
          .poll(() => new URL(page.url()).searchParams.get("to"))
          .toBe("2023");
      });

      await test.step("Opening advanced and selecting range updates URL", async () => {
        await barChartRaceTool.advancedSummary.click();

        await barChartRaceTool.fromYearDropdown.click();
        await barChartRaceTool.fromYearOption(2018).click();

        await barChartRaceTool.toYearDropdown.click();
        await barChartRaceTool.toYearOption(2021).click();

        await expect
          .poll(() => new URL(page.url()).searchParams.get("to"))
          .toBe("2021");
      });
    });
  });

  test.describe("Compare parties", () => {
    test.beforeEach(async ({ page, baseURL }) => {
      await page.goto(`${baseURL}/germany/tools/compare`);
    });

    test(`it works`, async ({ page, accessibility, tools, country }) => {
      const countryConfig = await getCountryConfig(country);
      const { comparePartiesTool } = tools;

      await expect(comparePartiesTool.legislativeYearsFieldset).toBeVisible();
      await accessibility.check();

      await test.step("Clicking legislative year range updates URL", async (step) => {
        step.skip(
          !countryConfig.legislativeYears,
          "not all countries have legislative sessions",
        );

        await comparePartiesTool.legislativeYearButton("2018-2021").click();

        await expect
          .poll(() => new URL(page.url()).searchParams.get("from"))
          .toBe("2018");
        await expect
          .poll(() => new URL(page.url()).searchParams.get("to"))
          .toBe("2021");
      });

      await test.step("Clicking individual year updates URL", async () => {
        await comparePartiesTool.individualYearButton(2020).click();

        await expect
          .poll(() => new URL(page.url()).searchParams.get("from"))
          .toBe("2020");
        await expect
          .poll(() => new URL(page.url()).searchParams.get("to"))
          .toBe("2020");
      });

      await test.step("Clicking different individual year updates URL", async () => {
        await comparePartiesTool.individualYearButton(2023).click();

        await expect
          .poll(() => new URL(page.url()).searchParams.get("from"))
          .toBe("2023");
        await expect
          .poll(() => new URL(page.url()).searchParams.get("to"))
          .toBe("2023");
      });

      await test.step("Opening advanced and selecting range updates URL", async () => {
        await comparePartiesTool.advancedSummary.click();

        await comparePartiesTool.fromYearDropdown.click();
        await comparePartiesTool.fromYearOption(2018).click();

        await comparePartiesTool.toYearDropdown.click();
        await comparePartiesTool.toYearOption(2021).click();

        await expect
          .poll(() => new URL(page.url()).searchParams.get("from"))
          .toBe("2018");
        await expect
          .poll(() => new URL(page.url()).searchParams.get("to"))
          .toBe("2021");
      });

      await test.step("pick parties to compare", async () => {
        await comparePartiesTool.partyButton("Volt").click();
        await expect(comparePartiesTool.overviewSection).toBeHidden();
        await comparePartiesTool.partyButton("SPD").click();
        await expect(comparePartiesTool.overviewSection).toBeVisible();
      });
    });
  });

  test.describe("Soccer fields", () => {
    test.beforeEach(async ({ page, baseURL }) => {
      await page.goto(`${baseURL}/germany/tools/soccer-fields`);
    });

    test(`it works`, async ({ page, accessibility, tools }) => {
      const { soccerFieldsTool } = tools;
      const param = (name: string) =>
        new URL(page.url()).searchParams.get(name);

      await expect(soccerFieldsTool.total).toBeVisible();
      await expect(soccerFieldsTool.allPartiesButton).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await accessibility.check();

      await test.step("Clicking individual year updates URL", async () => {
        await soccerFieldsTool.individualYearButton(2023).click();

        await expect.poll(() => param("from")).toBe("2023");
        await expect.poll(() => param("to")).toBe("2023");
      });

      await test.step("Clicking parties updates URL", async () => {
        await soccerFieldsTool.showAllPartiesButton.click();
        await soccerFieldsTool.partyButton("SPD").click();
        await expect.poll(() => param("parties")).toBe("SPD");

        await soccerFieldsTool.allPartiesButton.click();
        await expect.poll(() => param("parties")).toBeNull();
      });

      await test.step("Sorting by party updates URL", async () => {
        await soccerFieldsTool.viewButton("parties").click();

        await expect.poll(() => param("view")).toBe("parties");
      });
    });
  });
});
