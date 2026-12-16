import { COUNTRIES } from "@donationwatch/core/utils/countries";
import { expect } from "@playwright/test";

import { test } from "./util/fixture";

const tests: [name: string, viewport: { width: number; height: number }][] = [
  ["IPhone SE portrait", { width: 375, height: 667 }],
  ["IPhone SE landscape", { width: 667, height: 375 }],
];

tests.forEach(([name, viewport]) => {
  test.describe(`Mobile sidebar ${name}`, () => {
    test.use({ viewport });

    test.beforeEach(async ({ page, baseURL }) => {
      await page.goto(`${baseURL}/germany`);
    });

    test(`has working sidenav`, async ({ navigation, search }) => {
      await navigation.sidebar.expectOpen(false);

      await test.step("open sidebar", async () => {
        await navigation.sidebarTrigger.click();
        await navigation.sidebar.expectOpen(true);
      });

      await test.step("open search from sidebar", async () => {
        await navigation.sidebar.searchButton.click();
        await expect(search.searchDialog.locator).toBeVisible();
      });
    });
  });
});

test.describe(`Desktop sidebar`, () => {
  test.beforeEach(async ({ page, baseURL }) => {
    await page.goto(`${baseURL}/germany`);
  });

  test(`has working sidenav`, async ({
    navigation,
    page,
    baseURL,
    translations,
  }) => {
    await navigation.sidebar.expectOpen(true);

    await test.step("close sidebar", async () => {
      await navigation.sidebarTrigger.click();
      await navigation.sidebar.expectOpen(false);
    });

    await test.step("sidebar state is persisted", async () => {
      await page.reload();
      await navigation.sidebar.expectOpen(false);
    });

    await test.step("open sidebar again", async () => {
      await navigation.sidebarTrigger.click();
      await navigation.sidebar.expectOpen(true);
    });

    await test.step("changing country", async () => {
      const popover = await navigation.sidebar.countrySwitch.open();
      await popover.option(translations("countries.AT")).click();
      await expect(page).toHaveURL(`${baseURL}/austria`);
    });
  });
});

test.describe(`Country switch`, () => {
  test.beforeEach(async ({ page, baseURL }) => {
    await page.goto(`${baseURL}/germany`);
  });

  test(`is accessible when open`, async ({ navigation, accessibility }) => {
    const popover = await navigation.sidebar.countrySwitch.open();
    await expect(popover.options).toHaveCount(COUNTRIES.size);
    await accessibility.check();
  });

  test(`filters and selects with the keyboard`, async ({
    navigation,
    page,
    baseURL,
    translations,
  }) => {
    const { countrySwitch } = navigation.sidebar;

    await test.step("ArrowDown on the trigger opens the popover", async () => {
      await countrySwitch.locator.focus();
      await page.keyboard.press("ArrowDown");
      await expect(countrySwitch.popover.searchInput).toBeFocused();
    });

    await test.step("typing filters the options", async () => {
      await page.keyboard.type("austri");
      await expect(countrySwitch.popover.options).toHaveCount(1);
      await expect(
        countrySwitch.popover.option(translations("countries.AT")),
      ).toHaveAttribute("aria-selected", "true");
    });

    await test.step("Enter opens the highlighted country", async () => {
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(`${baseURL}/austria`);
    });
  });

  test(`reports a filter without matches`, async ({ navigation }) => {
    const popover = await navigation.sidebar.countrySwitch.open();
    await popover.searchInput.fill("zzzz");

    await expect(popover.options).toHaveCount(0);
    await expect(popover.emptyStatus).toHaveText(/\S/);
    await expect(popover.searchInput).toHaveAttribute("aria-expanded", "false");
  });

  test(`Enter ignores an option the pointer only hovered`, async ({
    navigation,
    page,
    baseURL,
    translations,
  }) => {
    const popover = await navigation.sidebar.countrySwitch.open();
    await popover.option(translations("countries.AT")).hover();
    await popover.searchInput.press("Enter");

    await expect(popover.searchInput).toBeVisible();
    expect(page.url()).toBe(`${baseURL}/germany`);
  });

  test(`links to all countries`, async ({ navigation, page, baseURL }) => {
    const popover = await navigation.sidebar.countrySwitch.open();
    await popover.allCountriesLink.click();
    await expect(page).toHaveURL(`${baseURL}`);
  });
});
