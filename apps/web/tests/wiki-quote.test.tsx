import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";

import { WikiQuote } from "@/components/wiki-quote";

describe("WikiQuote", () => {
  test("renders first paragraph of extract with Wikipedia cite and link", () => {
    const html = renderToStaticMarkup(
      <WikiQuote
        pageId={12345}
        wikiCountry="de"
        extract={"Erster Absatz.\nZweiter Absatz."}
      />,
    );

    expect(html).toContain('data-testid="wiki-quote"');
    expect(html).toContain('cite="https://de.wikipedia.org/?curid=12345"');
    expect(html).toContain('href="https://de.wikipedia.org/?curid=12345"');
    expect(html).toContain("Erster Absatz.");
    expect(html).not.toContain("Zweiter Absatz.");
    expect(html).toContain("via wikipedia.org");
  });
});
