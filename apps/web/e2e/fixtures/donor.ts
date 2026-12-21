import { PageObject } from "../util/page";
import { Chart } from "./components/chart";
import { Table } from "./components/donation-history-table";

export class DonorPage extends PageObject {
  public readonly wikiQuote = this.page.getByTestId("wiki-quote");
  public readonly donorName = this.page.getByRole("heading", { level: 1 });
  /** The donation named by the `#txn_…` hash. */
  public readonly linkedDonation = this.page.getByTestId("linked-donation");
  public readonly changesTable = new Table(
    this.page.getByRole("table"),
    this.props,
  );
  public readonly pageTitle = this.page.locator("#sec-donor-overview");
  public readonly uboText = this.page.locator(
    'section[aria-labelledby="ubo-heading"] p',
  );
  public readonly partyWeight = this.page.locator(
    'section[aria-labelledby="sec-donor-party-weight"]',
  );
  /** One row per party, one cell per year. */
  public readonly partyWeightRows = this.partyWeight
    .getByRole("region", {
      name: this.translations("donor.party_weight.legend"),
    })
    .locator("tbody tr");
  public readonly donationTypes = this.page.locator(
    'section[aria-labelledby="sec-donor-donation-types"]',
  );
  public readonly donationTypeSankey = new Chart(
    "sankey",
    this.donationTypes,
    this.props,
  );
}
