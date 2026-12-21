import type { Locator } from "@playwright/test";

import { PageObject } from "../util/page";
import { DropdownMenu } from "./components/dropdown";

/** The page of one donation, `/{locale}/donation/txn_…`. */
export class DonationPage extends PageObject {
  public readonly heading = this.page.getByRole("heading", { level: 1 });
  public readonly actionsMenu = new DropdownMenu(
    this.page.getByRole("button", {
      name: this.translations("common.entity_actions.actions"),
    }),
    this.props,
  );
  public readonly jsonLink = this.page.getByRole("link", {
    name: this.translations("donation.json"),
  });

  /** The value next to a label of the details or citation card. */
  public detail(
    label: "amount" | "date" | "recipient" | "donor" | "reference_url",
  ): Locator {
    return this.page
      .locator("dl > div")
      .filter({
        has: this.page.getByText(this.translations(`donation.${label}`), {
          exact: true,
        }),
      })
      .locator("dd");
  }
}
