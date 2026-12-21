import { PageObject } from "../util/page";
import { Chart } from "./components/chart";
import { DonorTypeSection } from "./components/donor-type-section";
import { YearsHeader } from "./components/years-header";

export class PartyPage extends PageObject {
  public readonly yearsHeader = new YearsHeader(
    this.page.locator('section[aria-labelledby="hero-label"]'),
    this.props,
  );
  public readonly partyName = this.yearsHeader.locator.locator("#hero-label");
  public readonly wikiQuote = this.yearsHeader.locator.locator("blockquote p");
  public readonly pageTitle = this.page.getByRole("heading", { level: 1 });
  public readonly donorTypeSection = new DonorTypeSection(
    this.page.getByRole("region", {
      name: this.translations("party.donor_types.title"),
    }),
    this.props,
  );
  public readonly electionCycles = this.page.locator(
    'section[aria-labelledby="sec-party-election-cycles"]',
  );
  public readonly electionCyclesChart = new Chart(
    "line",
    this.electionCycles,
    this.props,
  );
  public readonly donorConcentration = this.page.locator(
    'section[aria-labelledby="sec-party-donor-concentration"]',
  );
  public readonly donorConcentrationChart = new Chart(
    "bar",
    this.donorConcentration,
    this.props,
  );
  public readonly donorChurn = this.page.locator(
    'section[aria-labelledby="sec-party-donor-churn"]',
  );
  public readonly donorChurnChart = new Chart(
    "bar",
    this.donorChurn,
    this.props,
  );
  public readonly donationTypeSection = new DonorTypeSection(
    this.page.getByRole("region", {
      name: this.translations("party.donation_types.title"),
    }),
    this.props,
  );
}
