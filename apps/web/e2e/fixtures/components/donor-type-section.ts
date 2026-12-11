import { LocatorObject } from "../../util/locator";
import { Chart } from "./chart";

export class DonorTypeSection extends LocatorObject {
  public readonly perYearBar: Chart = new Chart(
    "bar",
    this.locator.getByTestId("chart"),
    this.props,
  );
  public readonly treemap: Chart = new Chart(
    "treemap",
    this.locator.getByTestId("chart"),
    this.props,
  );
  public readonly treemapTab = this.locator.getByRole("tab", {
    name: this.translations("party.donor_types.tabs.treemap"),
  });
  // Chart card footers are lists too, so skip lists inside a footer
  public readonly typeList = this.locator
    .getByRole("list")
    .and(this.locator.page().locator("xpath=//ul[not(ancestor::footer)]"));
}
