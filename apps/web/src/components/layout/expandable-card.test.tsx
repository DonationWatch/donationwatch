import type { CountryConfig } from "@donationwatch/core/types/country-config";

import { TrackedCountry } from "@donationwatch/core/types/country";
import { COUNTRY_CONFIG } from "@donationwatch/core/utils/country-config";
import { createTranslator } from "next-intl";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";

import { ExpandableCard } from "@/components/layout/expandable-card";
import { CountryProvider } from "@/components/providers/country-provider";
import en from "@/messages/en.json";

vi.mock("@/hooks/use-browser-based-locale", () => ({
  useBrowserBasedLocale: () => "en",
}));
vi.mock("@/hooks/use-client-translations", () => ({
  useClientTranslations: (namespace?: string) =>
    createTranslator({
      locale: "en",
      messages: en,
      namespace: namespace as never,
    }),
}));
vi.mock("@donationwatch/data/loader/build", () => ({
  getBuild: () => ({ t: Date.UTC(2026, 11, 4, 12) }),
}));

const germany: CountryConfig = {
  ...(COUNTRY_CONFIG[TrackedCountry.germany] as CountryConfig),
  minPublicDonationAmount: 35_000,
  knownPartyRequirements: undefined,
  preliminaryDataSince: "2026",
};

const footerSegments = (
  {
    notes = [],
    ...props
  }: React.ComponentProps<typeof ExpandableCard.Footer> & {
    notes?: string[];
  },
  country: CountryConfig = germany,
) => {
  const html = renderToStaticMarkup(
    <CountryProvider countryConfig={country}>
      <ExpandableCard.Footer {...props}>
        {notes.map((note) => (
          <ExpandableCard.FooterNote key={note}>
            {note}
          </ExpandableCard.FooterNote>
        ))}
      </ExpandableCard.Footer>
    </CountryProvider>,
  );
  const items = [...html.matchAll(/<li([^>]*)>(.*?)<\/li>/g)].map(
    ([, attributes = "", content = ""]) => ({
      text: content
        .replaceAll(/<[^>]+>/g, "")
        .replace(/^·/, "")
        .trim(),
      keepsOnOneLine: attributes.includes("whitespace-nowrap"),
    }),
  );
  return { html, items, texts: items.map((item) => item.text) };
};

describe("ExpandableCard.Footer", () => {
  test("names the donation threshold and the single preliminary year", () => {
    const { texts } = footerSegments({ years: ["2025", "2026"] });

    expect(texts).toEqual([
      "As of 12/04/26",
      "Donations over €35K",
      "2026 preliminary",
    ]);
  });

  test("names the range of shown preliminary years", () => {
    const { texts } = footerSegments(
      { years: ["2023", "2024", "2025", "2026"] },
      { ...germany, preliminaryDataSince: "2024" },
    );

    expect(texts.at(-1)).toBe("2024–2026 preliminary");
  });

  test("leaves the preliminary note out when no shown year is preliminary", () => {
    const { texts } = footerSegments({ years: ["2024", "2025"] });

    expect(texts).toEqual(["As of 12/04/26", "Donations over €35K"]);
  });

  test("puts every part on one middle-dot separated line", () => {
    const { html, texts } = footerSegments(
      {
        years: ["2026"],
        isFiltered: true,
        notes: ["AI-assisted categorization"],
      },
      { ...germany, knownPartyRequirements: { count: 5, sum: -1 } },
    );

    expect(html).not.toContain("<br");
    expect(html.match(/·/g)).toHaveLength(texts.length);
    expect(texts).toEqual([
      "As of 12/04/26",
      "Donations over €35K",
      "Only parties ≥ 5 donations",
      "2026 preliminary",
      "Filtered dataset",
      "AI-assisted categorization",
    ]);
  });

  test("gives every note its own part", () => {
    const { texts } = footerSegments({
      years: ["2025"],
      notes: ["First note", "Second note"],
    });

    expect(texts.slice(-2)).toEqual(["First note", "Second note"]);
  });

  test("keeps short parts on one line and lets long notes wrap", () => {
    const { items } = footerSegments(
      { years: ["2026"], isFiltered: true, notes: ["A long note"] },
      { ...germany, knownPartyRequirements: { count: 5, sum: -1 } },
    );

    expect(
      items.filter((item) => item.keepsOnOneLine).map((item) => item.text),
    ).toEqual([
      "As of 12/04/26",
      "Donations over €35K",
      "2026 preliminary",
      "Filtered dataset",
    ]);
  });
});
