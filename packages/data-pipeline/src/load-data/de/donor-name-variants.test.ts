import { describe, expect, it } from "vitest";

import {
  DONOR_NAME_VARIANTS,
  buildDonorNameVariants,
} from "./donor-name-variants";

const identity = (name: string) => name;

describe("buildDonorNameVariants", () => {
  it("maps every spelling to its display name", () => {
    const variants = buildDonorNameVariants(
      {
        "Christoph Alexander Kahl": ["Christoph Kahl"],
        "ANH Hausbesitz GmbH & Co KG": [
          "ANH Hausbesitz GmbH & Co. KG",
          "ANH Hausbesitz GmbH & Co. Kommanditgesellschaft",
        ],
      },
      identity,
    );

    expect(variants.get("Christoph Kahl")).toBe("Christoph Alexander Kahl");
    expect(variants.get("ANH Hausbesitz GmbH & Co. KG")).toBe(
      "ANH Hausbesitz GmbH & Co KG",
    );
    expect(variants.has("Christoph Alexander Kahl")).toBe(false);
  });

  it("looks a spelling up in the form the loader sees", () => {
    const variants = buildDonorNameVariants(
      { "Elektro-Industrie e.V.": ["Elektro-\u00adIndustrie  e. V."] },
      (name) => name.replaceAll("\u00ad", "").replace(/\s+/g, " "),
    );

    expect(variants.get("Elektro-Industrie e. V.")).toBe(
      "Elektro-Industrie e.V.",
    );
  });

  it("rejects a spelling of two donors", () => {
    expect(() =>
      buildDonorNameVariants(
        { "Andreas Schwarz": ["A. Schwarz"], "Andrea Schwarz": ["A. Schwarz"] },
        identity,
      ),
    ).toThrow(/"A. Schwarz" is a spelling of/);
  });

  it("rejects a display name that is a spelling of another donor", () => {
    expect(() =>
      buildDonorNameVariants(
        {
          "Hans-Peter Stihl": ["Hans Peter Stihl"],
          "H. P. Stihl": ["Hans-Peter Stihl"],
        },
        identity,
      ),
    ).toThrow(/display name "Hans-Peter Stihl" is also a spelling/);
  });

  it("accepts the generated table", () => {
    const variants = buildDonorNameVariants(DONOR_NAME_VARIANTS, identity);

    expect(variants.size).toBeGreaterThan(400);
  });
});
