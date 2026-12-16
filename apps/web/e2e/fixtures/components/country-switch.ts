import { expect } from "@playwright/test";

import { LocatorObject } from "../../util/locator";

class CountrySwitchPopover extends LocatorObject {
  public readonly searchInput = this.locator.getByRole("combobox");
  public readonly options = this.locator.getByRole("option");
  public readonly emptyStatus = this.locator.getByRole("status");
  /* A link that `Button` exposes with the button role. */
  public readonly allCountriesLink = this.locator.getByRole("button", {
    name: this.translations("sidebar.all_countries"),
  });

  public option(name: string) {
    return this.options.filter({ hasText: name });
  }
}

/** The sidebar's country switcher: a trigger button and its popover. */
export class CountrySwitch extends LocatorObject {
  public readonly popover = new CountrySwitchPopover(
    this.page.locator('[data-slot="popover-content"]'),
    this.props,
  );

  public async open() {
    await this.locator.click();
    await expect(this.popover.searchInput).toBeVisible();
    return this.popover;
  }
}
