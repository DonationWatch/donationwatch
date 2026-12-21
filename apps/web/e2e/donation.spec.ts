import type { MetadataLocale } from "@donationwatch/core/utils/locales";
import type { Page } from "@playwright/test";

import { TrackedCountry } from "@donationwatch/core/types/country";
import { makeBrand } from "@donationwatch/core/utils/brand";
import { PROD_URL } from "@donationwatch/core/utils/config";
import {
  generateDonationId,
  generateDonorId,
  generatePartyId,
} from "@donationwatch/core/utils/entity-id";
import {
  formatCountryCurrency,
  formatDonationDate,
} from "@donationwatch/core/utils/formatter";
import { getCountryConfig } from "@donationwatch/data/queries/get-country-config";
import { expect } from "@playwright/test";

import type { DonationRecord } from "@/utils/donation-record";

import { test } from "./util/fixture";

const COUNTRY = TrackedCountry.germany;

/**
 * Opens the first donation the country page links to and returns its id. A
 * donation id is computed from the record's data, so the spec cannot know one.
 */
const openLinkedDonation = async (page: Page, baseURL: string | undefined) => {
  await page.goto(`${baseURL}/${COUNTRY}`);
  await page.locator('a[href*="/donation/txn_"]:visible').first().click();
  await page.waitForURL(/\/donation\/txn_de_[0-9a-z]{16}$/);
  return new URL(page.url()).pathname.split("/").at(-1) ?? "";
};

/** The page formats amounts on the server, with the locale of the URL. */
const pageLocale = (locale: string) => makeBrand<MetadataLocale>(locale);

const fetchRecord = async (page: Page): Promise<DonationRecord> => {
  const response = await page.request.get(`${page.url()}?format=json`);
  expect(response.status()).toBe(200);
  return response.json();
};

test.describe("Donation page", () => {
  test("opens from the country page and shows the record of its JSON", async ({
    page,
    baseURL,
    donationPage,
    translations,
    accessibility,
    meta,
    locale,
  }) => {
    const id = await openLinkedDonation(page, baseURL);
    await expect(donationPage.heading).toHaveText(
      translations("donation.heading"),
    );

    const record = await fetchRecord(page);
    const countryConfig = await getCountryConfig(COUNTRY);

    await test.step("the JSON record names the donation by its stable ids", () => {
      expect(record).toMatchObject({
        id,
        url: `${PROD_URL}/${locale}/donation/${id}`,
        country: COUNTRY,
        currency: countryConfig.currency,
        donor: {
          id: expect.stringMatching(/^dnr_de_[0-9a-z]{16}$/),
          url: `${PROD_URL}/${locale}/${COUNTRY}/donor/${record.donor.id}#${id}`,
        },
        party: {
          id: generatePartyId(COUNTRY, record.party.receiverId),
          url: `${PROD_URL}/${locale}/${COUNTRY}/party/${record.party.receiverId}`,
        },
      });
      expect(record.amount).toBeGreaterThanOrEqual(
        countryConfig.minPublicDonationAmount,
      );
    });

    await test.step("the page shows the same donation", async () => {
      await expect(page.getByText(id, { exact: true })).toBeVisible();
      await expect(
        page.getByText(
          translations("donation.lead", {
            amount: formatCountryCurrency(
              pageLocale(locale),
              record.amount,
              countryConfig,
            ),
            donor: record.donor.name,
            party: record.party.name,
            date: formatDonationDate(locale, record.date),
          }),
        ),
      ).toBeVisible();
      await expect(donationPage.detail("date").locator("time")).toHaveAttribute(
        "datetime",
        record.date,
      );
      await expect(
        donationPage.detail("recipient").getByRole("link"),
      ).toHaveAttribute(
        "href",
        `/${locale}/${COUNTRY}/party/${record.party.receiverId}`,
      );
      await expect(donationPage.detail("reference_url")).toHaveText(record.url);
      await expect(donationPage.jsonLink).toHaveAttribute(
        "href",
        `/${locale}/donation/${id}?format=json`,
      );
    });

    await test.step("is a citation target, not an indexed page", async () => {
      await expect(page).toHaveTitle(new RegExp(id));
      await meta.expectNoIndex();
    });

    await test.step("is accessible", async () => {
      await accessibility.check();
    });
  });

  test("donor link shows the donation on top of the donor page", async ({
    page,
    baseURL,
    donationPage,
    donorPage,
    locale,
  }) => {
    const id = await openLinkedDonation(page, baseURL);
    const record = await fetchRecord(page);

    await donationPage.detail("donor").getByRole("link").click();
    await page.waitForURL(
      `**/${locale}/${COUNTRY}/donor/${record.donor.id}#${id}`,
    );

    await expect(donorPage.donorName).toContainText(record.donor.name);
    await expect(donorPage.linkedDonation).toBeInViewport();
    await expect(donorPage.linkedDonation).toContainText(
      formatCountryCurrency(
        pageLocale(locale),
        record.amount,
        await getCountryConfig(COUNTRY),
      ),
    );

    await test.step("only while the URL names the donation", async () => {
      await page.evaluate(() => {
        window.location.hash = "";
      });
      await expect(donorPage.linkedDonation).toHaveCount(0);
    });
  });

  test("page actions copy the id and the link", async ({
    page,
    baseURL,
    donationPage,
    translations,
    clipboardAccess,
    locale,
  }) => {
    const id = await openLinkedDonation(page, baseURL);
    const menu = await donationPage.actionsMenu.open();
    const kind = "txn";

    await test.step("copy the donation id", async () => {
      await menu.selectItemByName(
        translations("common.entity_actions.copy_id", { kind }),
      );
      // the menu stays open and confirms the copy
      await expect(
        menu.items.filter({
          hasText: translations("common.entity_actions.id_copied", { kind }),
        }),
      ).toBeVisible();
      expect(await clipboardAccess.read()).toBe(id);
    });

    await test.step("copy the link", async () => {
      await menu.selectItemByName(
        translations("common.entity_actions.copy_link"),
      );
      await expect(
        menu.items.filter({
          hasText: translations("common.entity_actions.link_copied"),
        }),
      ).toBeVisible();
      expect(await clipboardAccess.read()).toBe(
        `${new URL(page.url()).origin}/${locale}/donation/${id}`,
      );
    });

    await test.step("links to how ids are built", async () => {
      await expect(
        menu.items.filter({
          hasText: translations("common.entity_actions.how_it_works"),
        }),
      ).toHaveAttribute(
        "href",
        `/${locale}/${COUNTRY}/methodology#sec-identifiers`,
      );
    });
  });

  test.describe("ids without a record", () => {
    // well-formed, but no donation has this data
    const unknownId = generateDonationId(COUNTRY, {
      donorId: generateDonorId(COUNTRY, "No Such Donor"),
      partyId: generatePartyId(COUNTRY, "CSU"),
      date: "2020-02-02",
      amount: 12_345,
    });

    test("an unknown id is not found, and gone as JSON", async ({
      page,
      baseURL,
      donationPage,
    }) => {
      const response = await page.goto(`${baseURL}/donation/${unknownId}`);
      expect(response?.status()).toBe(404);
      await expect(donationPage.heading).toHaveText("Donation not found");

      const json = await page.request.get(
        `${baseURL}/donation/${unknownId}?format=json`,
      );
      expect(json.status()).toBe(410);
      expect(await json.json()).toMatchObject({ id: unknownId, error: "gone" });
    });

    test("a malformed id is not found", async ({ page, baseURL }) => {
      const response = await page.goto(`${baseURL}/donation/txn_de_nope`);
      expect(response?.status()).toBe(404);

      const json = await page.request.get(
        `${baseURL}/donation/txn_de_nope?format=json`,
      );
      expect(json.status()).toBe(404);
      expect(await json.json()).toMatchObject({ error: "invalid_id" });
    });
  });

  test("JSON record is not indexed and follows the locale of the URL", async ({
    page,
    baseURL,
  }) => {
    const id = await openLinkedDonation(page, baseURL);
    const origin = new URL(page.url()).origin;

    const english = await page.request.get(`${page.url()}?format=json`);
    expect(english.headers()["content-type"]).toContain("application/json");
    expect(english.headers()["x-robots-tag"]).toBe("noindex");

    const german: DonationRecord = await (
      await page.request.get(`${origin}/de/donation/${id}?format=json`)
    ).json();
    expect(german.url).toBe(`${PROD_URL}/de/donation/${id}`);
    expect(german.party.url).toContain("/de/germany/party/");

    const direct: DonationRecord = await (
      await page.request.get(`${origin}/api/v1/donation/${id}?locale=de`)
    ).json();
    expect(direct.url).toBe(`${PROD_URL}/de/donation/${id}`);
    expect(direct.party.url).toContain("/de/germany/party/");
  });
});
