import { describe, expect, it } from "vitest";

import { assertBalancedDivs } from "./test-fixtures";
import {
  renderCategoryDonorTooltip,
  renderLabelValueTooltip,
  renderPartyDotHeader,
  renderPartyValueTooltip,
  renderTooltipCard,
} from "./tooltip-html";

describe("tooltip-html", () => {
  it("renders balanced div markup for party dot headers", () => {
    const plain = renderPartyDotHeader("#ff0000", "SPD");
    assertBalancedDivs(plain);
    expect(plain).toContain("background-color: #ff0000");
    expect(plain).toContain("SPD");

    const bordered = renderPartyDotHeader("#000000", "CDU", {
      withBorder: true,
      className: "mb-1",
    });
    assertBalancedDivs(bordered);
    expect(bordered).toContain("dark:border-zinc-600");
    expect(bordered).toContain("mb-1");
  });

  it("renders balanced tooltip cards for party values, label values, and categories", () => {
    const partyHtml = renderPartyValueTooltip("#123456", "FDP", "€50,000");
    assertBalancedDivs(partyHtml);
    expect(partyHtml).toContain("FDP");
    expect(partyHtml).toContain("€50,000");

    const labelHtml = renderLabelValueTooltip("Acme Corp", "€100,000");
    assertBalancedDivs(labelHtml);
    expect(labelHtml).toContain("Acme Corp");

    const categoryHtml = renderCategoryDonorTooltip(
      "#00ff00",
      "Money",
      "Jane Doe",
      "€25,000",
    );
    assertBalancedDivs(categoryHtml);
    expect(categoryHtml).toContain("Money");
    expect(categoryHtml).toContain("Jane Doe");

    assertBalancedDivs(renderTooltipCard("<span>hi</span>"));
  });
});
