import { load } from "cheerio";

/** What a crawler without JavaScript reads from a page's server HTML. */
export interface ServerHtmlReport {
  title: string | null;
  h1: string[];
  h2: string[];
  metaDescription: string | null;
  robots: string | null;
  /**
   * First non-empty paragraph after the first h1 and before any h2, in
   * document order. Found wherever the h1 is: `next dev` streams a page body
   * into a hidden `<div id="S:0">` outside `main`, and only a script moves it
   * into place.
   */
  lead: string | null;
}

const clean = (text: string) => text.replace(/\s+/g, " ").trim();
const nonEmptyOrNull = (text: string | undefined) => {
  const cleaned = clean(text ?? "");
  return cleaned === "" ? null : cleaned;
};

export function inspectServerHtml(html: string): ServerHtmlReport {
  const $ = load(html);
  const texts = (selector: string) =>
    $(selector)
      .toArray()
      .map((element) => clean($(element).text()));
  // `h1, h2, p` matches in document order, so the lead is the first non-empty
  // paragraph after the first h1 before any h2.
  const headingsAndParagraphs = $("h1, h2, p").toArray();
  const firstH1 = headingsAndParagraphs.findIndex(
    (element) => element.tagName === "h1",
  );
  let lead: string | null = null;
  if (firstH1 !== -1) {
    for (const element of headingsAndParagraphs.slice(firstH1 + 1)) {
      if (element.tagName === "h2") break;
      if (element.tagName !== "p") continue;
      const text = clean($(element).text());
      if (text !== "") {
        lead = text;
        break;
      }
    }
  }

  return {
    title: nonEmptyOrNull($("head > title").first().text()),
    h1: texts("h1"),
    h2: texts("h2"),
    metaDescription: nonEmptyOrNull(
      $('meta[name="description"]').attr("content"),
    ),
    robots: nonEmptyOrNull($('meta[name="robots"]').attr("content")),
    lead,
  };
}
