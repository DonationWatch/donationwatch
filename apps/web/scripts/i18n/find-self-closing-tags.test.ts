import { describe, expect, it } from "vitest";

import { findSelfClosingTags } from "./find-self-closing-tags.ts";

describe("findSelfClosingTags", () => {
  it("flags self-closing tags with or without a space", () => {
    expect(
      findSelfClosingTags({
        donor: {
          peak: "Donations to <party/>'s campaign<br />totaled {sum}.",
        },
      }),
    ).toEqual([
      { key: "donor.peak", tag: "party" },
      { key: "donor.peak", tag: "br" },
    ]);
  });

  it("accepts paired rich-text tags and plain angle brackets", () => {
    expect(
      findSelfClosingTags({
        donor: {
          peak: "<b>Peak:</b> <party></party> received <1% of donations.",
        },
      }),
    ).toEqual([]);
  });
});
