import { TrackedCountry } from "@donationwatch/core/types/country";
import { PartyField } from "@donationwatch/core/types/party";
import { Features } from "@donationwatch/core/utils/features";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";

import {
  BreadcrumbSchema,
  DatasetSchema,
  PartySchema,
  PartyStructuredData,
} from "@/components/schema";

const extractJsonLd = (html: string) => {
  const match = html.match(
    /<script type="application\/ld\+json">([\s\S]*?)<\/script>/,
  );
  expect(match).not.toBeNull();
  return JSON.parse(match![1]) as Record<string, unknown>;
};

const extractAllJsonLd = (html: string) => {
  return Array.from(
    html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g),
  ).map((m) => JSON.parse(m[1]) as Record<string, unknown>);
};

describe("DatasetSchema", () => {
  test("includes dateModified when provided and omits it when absent", () => {
    const withDate = renderToStaticMarkup(
      <DatasetSchema
        name="Data Export - Germany"
        description="Political donations in Germany"
        url="https://donation.watch/en/germany/tools/data"
        temporalCoverage="2000/2026"
        spatialCoverage="Germany"
        sourceUrl="https://www.bundestag.de/"
        license="https://creativecommons.org/licenses/by/4.0/"
        dateModified="2026-12-12"
      />,
    );

    expect(extractJsonLd(withDate)).toMatchObject({
      "@type": "Dataset",
      dateModified: "2026-12-12",
    });

    const withoutDate = renderToStaticMarkup(
      <DatasetSchema
        name="Data Export - Germany"
        description="Political donations in Germany"
        url="https://donation.watch/en/germany/tools/data"
        temporalCoverage="2000/2026"
        spatialCoverage="Germany"
        sourceUrl="https://www.bundestag.de/"
        license="https://creativecommons.org/licenses/by/4.0/"
      />,
    );

    expect(extractJsonLd(withoutDate)).not.toHaveProperty("dateModified");
  });
});

describe("PartySchema", () => {
  test("serializes PoliticalParty JSON-LD with alternateName and sameAs", () => {
    const html = renderToStaticMarkup(
      <PartySchema
        name="The Reclaim Party"
        alternateName={["Reclaim Party", "Reclaim"]}
        url="https://donation.watch/en/unitedkingdom/party/RECLAIM/donors"
        sameAs={[
          "https://en.wikipedia.org/wiki/Special:Redirect/page/65440101",
        ]}
      />,
    );

    expect(extractJsonLd(html)).toEqual({
      "@context": "https://schema.org",
      "@type": "PoliticalParty",
      name: "The Reclaim Party",
      url: "https://donation.watch/en/unitedkingdom/party/RECLAIM/donors",
      alternateName: ["Reclaim Party", "Reclaim"],
      sameAs: ["https://en.wikipedia.org/wiki/Special:Redirect/page/65440101"],
    });
  });

  test("omits empty alternateName/sameAs and escapes <", () => {
    const html = renderToStaticMarkup(
      <PartySchema
        name="Party <script>"
        alternateName={[]}
        url="https://donation.watch/en/germany/party/TEST/donors"
        sameAs={[]}
      />,
    );

    expect(html).not.toContain('<script>"');
    expect(html).toContain("\\u003cscript>");
    expect(extractJsonLd(html)).toEqual({
      "@context": "https://schema.org",
      "@type": "PoliticalParty",
      name: "Party <script>",
      url: "https://donation.watch/en/germany/party/TEST/donors",
    });
  });
});

describe("BreadcrumbSchema", () => {
  test("serializes BreadcrumbList JSON-LD with 1-based positions", () => {
    const html = renderToStaticMarkup(
      <BreadcrumbSchema
        items={[
          { name: "DonationWatch", url: "https://donation.watch/en" },
          {
            name: "United Kingdom",
            url: "https://donation.watch/en/unitedkingdom",
          },
          {
            name: "The Reclaim Party",
            url: "https://donation.watch/en/unitedkingdom/party/RECLAIM/donors",
          },
        ]}
      />,
    );

    expect(extractJsonLd(html)).toEqual({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "DonationWatch",
          item: "https://donation.watch/en",
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "United Kingdom",
          item: "https://donation.watch/en/unitedkingdom",
        },
        {
          "@type": "ListItem",
          position: 3,
          name: "The Reclaim Party",
          item: "https://donation.watch/en/unitedkingdom/party/RECLAIM/donors",
        },
      ],
    });
  });
});

describe("PartyStructuredData", () => {
  test("targets /donors for countries with Features.Donors", () => {
    const html = renderToStaticMarkup(
      <PartyStructuredData
        party={{
          [PartyField.Id]: "RECLAIM" as never,
          [PartyField.Name]: "The Reclaim Party",
          [PartyField.Short]: "Reclaim Party",
          [PartyField.Abbr]: "Reclaim",
          [PartyField.Sum]: 4311453,
          [PartyField.Color]: "#101010",
          [PartyField.Years]: ["2019", "2026"],
          [PartyField.Wiki]: 65440101,
        }}
        countryConfig={{
          id: TrackedCountry.unitedkingdom,
          features: Features.Donors,
          wikiCountry: "en",
        }}
        locale="en"
        countryName="United Kingdom"
      />,
    );

    expect(extractAllJsonLd(html)).toEqual([
      {
        "@context": "https://schema.org",
        "@type": "PoliticalParty",
        name: "The Reclaim Party",
        url: "https://donation.watch/en/unitedkingdom/party/RECLAIM/donors",
        alternateName: ["Reclaim Party", "Reclaim"],
        sameAs: [
          "https://en.wikipedia.org/wiki/Special:Redirect/page/65440101",
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "DonationWatch",
            item: "https://donation.watch/en",
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "United Kingdom",
            item: "https://donation.watch/en/unitedkingdom",
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "The Reclaim Party",
            item: "https://donation.watch/en/unitedkingdom/party/RECLAIM/donors",
          },
        ],
      },
    ]);
  });

  test("targets /timeline for countries without Features.Donors", () => {
    const html = renderToStaticMarkup(
      <PartyStructuredData
        party={{
          [PartyField.Id]: "2" as never,
          [PartyField.Name]: "Socialdemokraterna",
          [PartyField.Short]: "Socialdemokraterna",
          [PartyField.Abbr]: "S",
          [PartyField.Sum]: 100000,
          [PartyField.Color]: "#ec1f36",
          [PartyField.Years]: ["2018", "2024"],
        }}
        countryConfig={{
          id: TrackedCountry.sweden,
          features: Features.None,
          wikiCountry: "en",
        }}
        locale="en"
        countryName="Sweden"
      />,
    );

    expect(extractAllJsonLd(html)).toEqual([
      {
        "@context": "https://schema.org",
        "@type": "PoliticalParty",
        name: "Socialdemokraterna",
        url: "https://donation.watch/en/sweden/party/2/timeline",
        alternateName: ["S"],
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "DonationWatch",
            item: "https://donation.watch/en",
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Sweden",
            item: "https://donation.watch/en/sweden",
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Socialdemokraterna",
            item: "https://donation.watch/en/sweden/party/2/timeline",
          },
        ],
      },
    ]);
  });
});
