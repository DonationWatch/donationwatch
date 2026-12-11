import { describe, expect, it } from "vitest";

import { inspectServerHtml } from "./inspect-server-html.ts";

const page = (head: string, body: string) =>
  `<!DOCTYPE html><html><head>${head}</head><body>${body}</body></html>`;

describe("inspectServerHtml", () => {
  it("reads the headings, meta tags and lead", () => {
    const report = inspectServerHtml(
      page(
        `<title>Donors 2023</title>
         <meta name="description" content="Who gave the most in 2023.">
         <meta name="robots" content="index, follow">`,
        `<nav><p>Skip</p></nav>
         <main><article>
           <h1>Germany <span>2023</span></h1>
           <p class="lead">Parties received <b>€1.2M</b> from 34 donations.</p>
           <h2>Donor types</h2><h2>Largest donors</h2>
         </article></main>`,
      ),
    );

    expect(report).toEqual({
      title: "Donors 2023",
      h1: ["Germany 2023"],
      h2: ["Donor types", "Largest donors"],
      metaDescription: "Who gave the most in 2023.",
      robots: "index, follow",
      lead: "Parties received €1.2M from 34 donations.",
    });
  });

  it("reports every h1, so a duplicate shows up", () => {
    const report = inspectServerHtml(
      page("", "<main><h1>One</h1><h1>Two</h1></main>"),
    );

    expect(report.h1).toEqual(["One", "Two"]);
  });

  it("takes the first non-empty paragraph after the h1 as the lead", () => {
    const report = inspectServerHtml(
      page(
        "",
        "<nav><p>Menu</p></nav><main><h1>Title</h1><div><p> </p><p>Lead</p><p>More</p></div></main>",
      ),
    );

    expect(report.lead).toBe("Lead");
  });

  it("returns null for lead when an h2 comes before any paragraph", () => {
    const report = inspectServerHtml(
      page(
        "",
        "<main><h1>Title</h1><p> </p><h2>Section</h2><p>Section body</p></main>",
      ),
    );

    expect(report.lead).toBeNull();
  });

  it("finds content that streamed into a hidden boundary outside main", () => {
    // `next dev` streams a page body into `<div hidden id="S:0">` and moves it
    // into place with a script; without JavaScript it stays there.
    const report = inspectServerHtml(
      page(
        "",
        '<main><p>Content is loading...</p></main><div hidden id="S:0"><h1>Title</h1><p>Lead</p></div>',
      ),
    );

    expect(report.h1).toEqual(["Title"]);
    expect(report.lead).toBe("Lead");
  });

  it("collapses whitespace and decodes entities", () => {
    const report = inspectServerHtml(
      page(
        `<meta name="description" content="Tom &amp; Jerry">`,
        "<main><h1>\n  A\n  &amp;\n  B </h1></main>",
      ),
    );

    expect(report.h1).toEqual(["A & B"]);
    expect(report.metaDescription).toBe("Tom & Jerry");
  });

  it("returns null for what the page lacks", () => {
    expect(inspectServerHtml(page("", "<div>Loading</div>"))).toEqual({
      title: null,
      h1: [],
      h2: [],
      metaDescription: null,
      robots: null,
      lead: null,
    });
  });
});
