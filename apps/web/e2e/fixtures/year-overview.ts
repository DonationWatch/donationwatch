import { PageObject } from "../util/page";
import { Chart } from "./components/chart";
import { RankingItem } from "./components/ranking-item";
import { YearsHeader } from "./components/years-header";

export class YearOverviewPage extends PageObject {
  public readonly yearsHeader = new YearsHeader(
    this.page.locator('header, [data-slot="card"]', {
      has: this.page.getByRole("heading", {
        name: this.translations("years.title"),
        exact: true,
      }),
    }),
    this.props,
  );
  public readonly rankingItems = this.page.getByTestId("ranking-item");

  /** Donation share against vote share, for years with an election. */
  public readonly electionResults = this.page.locator(
    'section[aria-labelledby="sec-election-results"]',
  );
  public readonly electionResultsChart = new Chart(
    "scatter",
    this.electionResults,
    this.props,
  );
  public readonly electionResultsRows = this.electionResults
    .getByRole("region", {
      name: this.translations("overview.election_results.chart.table_title"),
    })
    .locator("tbody tr");

  public getRankingItemByIndex(index: number) {
    return new RankingItem(this.rankingItems.nth(index), this.props);
  }
}
