import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { DonationHistoryDate } from "@/components/donations/donation-history-date";

vi.mock("@/hooks/use-browser-based-locale", () => ({
  useBrowserBasedLocale: () => "en",
}));

describe("DonationHistoryDate server render", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-07-16T12:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test("renders the calendar date without the clock-dependent relative days", () => {
    const html = renderToStaticMarkup(
      <DonationHistoryDate date="2026-05-09" />,
    );

    expect(html).toContain("May 9, 2026");
    expect(html).not.toContain("ago");
  });
});
