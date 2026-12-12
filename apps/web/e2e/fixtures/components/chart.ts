import type { Locator } from "@playwright/test";

import { expect } from "@playwright/test";

import type { ChartFeature } from "@/components/charts/echart";

import type { FixtureProps } from "../../util/props";

import { LocatorObject } from "../../util/locator";

/**
 * An ECharts chart inside `container`. Charts mount only once they near the
 * viewport, so assertions first scroll the container into view.
 */
export class Chart extends LocatorObject {
  constructor(
    private feature: ChartFeature,
    private container: Locator,
    props: FixtureProps,
  ) {
    super(container.getByTestId("chart"), props);
  }

  public async expectHasFeature() {
    await this.container.scrollIntoViewIfNeeded();
    await expect(this.locator).toHaveAttribute(
      "data-testid-feature",
      this.feature,
    );
  }
}
