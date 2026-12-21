import type { ConstLocale } from "@donationwatch/core/utils/locales";

import { TrackedCountry } from "@donationwatch/core/types/country";
import { test as base } from "@playwright/test";
import { createTranslator } from "next-intl";

import type { RootTranslator } from "@/utils/translator";

import type { FixtureProps } from "./props";

import { Accessibility } from "../fixtures/accessibility";
import { ClipboardAccess } from "../fixtures/clipboard-access";
import { DonationPage } from "../fixtures/donation";
import { DonorPage } from "../fixtures/donor";
import { DonorsPage } from "../fixtures/donors";
import { EnterprisePage } from "../fixtures/enterprise";
import { FilterSheet } from "../fixtures/filter-sheet";
import { GlobalSearch } from "../fixtures/global-search";
import { HistoryPage } from "../fixtures/history";
import { HomePage } from "../fixtures/home";
import { Meta } from "../fixtures/meta";
import { Navigation } from "../fixtures/navigation";
import { OriginPage } from "../fixtures/origin";
import { PartyPage } from "../fixtures/party";
import { RootPage } from "../fixtures/root";
import { TimelinePage } from "../fixtures/timeline";
import { Toasts } from "../fixtures/toast";
import { Tools } from "../fixtures/tools";
import { YearOverviewPage } from "../fixtures/year-overview";

type SharedFixtures = {
  homePage: HomePage;
  rootPage: RootPage;

  search: GlobalSearch;
  yearOverviewPage: YearOverviewPage;
  historyPage: HistoryPage;
  donorsPage: DonorsPage;
  timelinePage: TimelinePage;
  originPage: OriginPage;

  donorPage: DonorPage;
  donationPage: DonationPage;
  partyPage: PartyPage;
  partyDonorsPage: DonorsPage;
  enterprisePage: EnterprisePage;

  tools: Tools;

  translations: RootTranslator;
  country: TrackedCountry;
  accessibility: Accessibility;
  locale: ConstLocale;
  meta: Meta;
  navigation: Navigation;
  clipboardAccess: ClipboardAccess;
  toasts: Toasts;

  props: FixtureProps;

  filterSheet: FilterSheet;
};

/**
 * React's hydration errors, e.g. "Hydration failed because the server rendered
 * text didn't match the client". Development builds name them; production
 * builds log a minified error code instead (418, 419, 421, 422, 423, 425).
 */
const HYDRATION_ERROR =
  /hydrat(ion|ed|ing)|Minified React error #(418|419|421|422|423|425)\b/i;

/**
 * Why browser output fails the test, or null. Hydration counts only as an
 * error: React mentions hydration in harmless messages at other levels.
 */
const failureReason = (text: string, level: "error" | "other") => {
  if (text.includes("MISSING_MESSAGE")) return "missing translation";
  // E.g. a formatted string passed where a `plural` needs a number.
  if (text.includes("FORMATTING_ERROR")) return "message formatting error";
  if (level === "error" && HYDRATION_ERROR.test(text)) return "hydration error";
  return null;
};

export const test = base.extend<SharedFixtures>({
  page: async ({ page }, use) => {
    const consoleErrors: string[] = [];

    const handleConsole = (msg: { type: () => string; text: () => string }) => {
      const text = msg.text();
      const reason = failureReason(
        text,
        msg.type() === "error" ? "error" : "other",
      );
      if (reason) {
        consoleErrors.push(`Console error (${reason}): ${text}`);
      }
    };

    const handlePageError = (exception: Error) => {
      const text = exception.message;
      const reason = failureReason(text, "error");
      if (reason) {
        consoleErrors.push(`Page exception (${reason}): ${text}`);
      }
    };

    page.on("console", handleConsole);
    page.on("pageerror", handlePageError);

    await use(page);

    page.off("console", handleConsole);
    page.off("pageerror", handlePageError);

    if (consoleErrors.length > 0) {
      throw new Error(
        `Test failed due to missing translations or hydration errors in the browser:\n${consoleErrors.join("\n")}`,
      );
    }
  },
  props: async ({ context, page, translations, locale }, use) =>
    use({
      page,
      translations,
      locale,
      context,
    }),
  translations: async ({ locale }, use) => {
    const currentLocale = locale ?? "en";

    await use(
      createTranslator({
        locale: currentLocale,
        messages: (
          await import(`../../src/messages/${currentLocale}.json`, {
            with: { type: "json" },
          })
        ).default,
      }),
    );
  },
  homePage: async ({ props }, use) => {
    await use(new HomePage(props));
  },
  yearOverviewPage: async ({ props }, use) => {
    await use(new YearOverviewPage(props));
  },
  historyPage: async ({ props }, use) => {
    await use(new HistoryPage(props));
  },
  donorsPage: async ({ props }, use) => {
    await use(new DonorsPage(props));
  },
  timelinePage: async ({ props }, use) => {
    await use(new TimelinePage(props));
  },
  originPage: async ({ props }, use) => {
    await use(new OriginPage(props));
  },
  partyPage: async ({ props }, use) => {
    await use(new PartyPage(props));
  },
  donorPage: async ({ props }, use) => {
    await use(new DonorPage(props));
  },
  donationPage: async ({ props }, use) => {
    await use(new DonationPage(props));
  },
  search: async ({ props }, use) => {
    await use(new GlobalSearch(props));
  },
  accessibility: async ({ props }, use) => {
    await use(new Accessibility(props));
  },
  meta: async ({ props }, use) => {
    await use(new Meta(props));
  },
  navigation: async ({ props }, use) => {
    await use(new Navigation(props));
  },
  clipboardAccess: async ({ props }, use) => {
    const access = new ClipboardAccess(props);
    await access.register();
    await use(access);
  },
  toasts: async ({ props }, use) => {
    await use(new Toasts(props));
  },
  tools: async ({ props }, use) => {
    await use(new Tools(props));
  },
  rootPage: async ({ props }, use) => {
    await use(new RootPage(props));
  },
  filterSheet: async ({ props }, use) => {
    await use(new FilterSheet(props));
  },
  enterprisePage: async ({ props }, use) => {
    await use(new EnterprisePage(props));
  },
  country: [TrackedCountry.germany, { option: true }],
});
