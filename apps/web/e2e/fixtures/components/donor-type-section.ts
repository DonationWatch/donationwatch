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
  public readonly typeList = this.locator.getByRole("list");
}
