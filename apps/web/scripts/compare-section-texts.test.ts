import { describe, expect, it } from "vitest";

import { compareSectionTexts } from "./compare-section-texts.ts";

describe("compareSectionTexts", () => {
  it("passes a section whose server text stays after hydration", () => {
    const [result] = compareSectionTexts(
      [{ id: "sec-a", items: ["Parties received €1.2M.", "#1 ACME €10"] }],
      [{ id: "sec-a", items: ["Parties  received\n€1.2M.", "#1 ACME €10"] }],
    );

    expect(result).toEqual({ id: "sec-a", status: "same", addedItems: 0 });
  });

  it("counts rows that only appear after the donations load, without failing", () => {
    const [result] = compareSectionTexts(
      [{ id: "sec-list", items: ["Top donors"] }],
      [{ id: "sec-list", items: ["Top donors", "#1 ACME", "#2 Beta"] }],
    );

    expect(result).toEqual({ id: "sec-list", status: "same", addedItems: 2 });
  });

  it("fails a section whose server text changes after hydration", () => {
    const [result] = compareSectionTexts(
      [{ id: "sec-a", items: ["Parties received €0.", "Intro"] }],
      [{ id: "sec-a", items: ["Parties received €1.2M.", "Intro"] }],
    );

    expect(result).toEqual({
      id: "sec-a",
      status: "changed",
      server: "Parties received €0.",
      hydrated: "Parties received €1.2M.",
    });
  });

  it("fails a section that only one side renders, in page order", () => {
    const results = compareSectionTexts(
      [
        { id: "sec-a", items: ["A"] },
        { id: "sec-gone", items: ["Gone"] },
      ],
      [
        { id: "sec-a", items: ["A"] },
        { id: "sec-late", items: ["Late"] },
      ],
    );

    expect(results.map(({ id, status }) => [id, status])).toEqual([
      ["sec-a", "same"],
      ["sec-gone", "server-only"],
      ["sec-late", "hydrated-only"],
    ]);
  });
});
