import type { DonorId } from "@donationwatch/core/utils/entity-id";

import { TrackedCountry } from "@donationwatch/core/types/country";
import { describe, expect, test } from "vitest";

import { classifyDonorIdParam, donorPath, withQuery } from "./entity-routes";

const SHA1 = "3b2c6e3b3c3e1f7a0d7c8b6a5f4e3d2c1b0a9f8e";
const DNR = "dnr_de_b653ekt4vp4ekqzq" as DonorId;

describe("classifyDonorIdParam", () => {
  test("canonical id of the route's country renders the page", () => {
    expect(classifyDonorIdParam(TrackedCountry.germany, DNR)).toEqual({
      kind: "ok",
      donorId: DNR,
    });
  });

  test("non-canonical spelling redirects to the canonical id", () => {
    expect(
      classifyDonorIdParam(
        TrackedCountry.germany,
        "DNR-DE-B653-EKT4-VP4E-KQZQ",
      ),
    ).toEqual({ kind: "redirect", donorId: DNR });
  });

  test("a legacy sha1 id must be resolved through the legacy table", () => {
    expect(classifyDonorIdParam(TrackedCountry.germany, SHA1)).toEqual({
      kind: "legacy",
      sha1: SHA1,
    });
    // uppercase hex from old hand-typed links still counts
    expect(
      classifyDonorIdParam(TrackedCountry.germany, SHA1.toUpperCase()),
    ).toEqual({ kind: "legacy", sha1: SHA1 });
  });

  test("an id of another country is not found", () => {
    expect(classifyDonorIdParam(TrackedCountry.austria, DNR)).toEqual({
      kind: "notFound",
    });
  });

  test.each(["", "foo", "txn_de_b4w3ytejee3y14pc", "pty_de_fngsrhz377scz2d0"])(
    "%j is not found",
    (input) => {
      expect(classifyDonorIdParam(TrackedCountry.germany, input)).toEqual({
        kind: "notFound",
      });
    },
  );
});

describe("donorPath", () => {
  test("keeps locale and query string", () => {
    expect(
      withQuery(donorPath("de", TrackedCountry.germany, DNR), {
        tab: "donations",
        y: ["2023", "2024"],
        empty: undefined,
      }),
    ).toBe(`/de/germany/donor/${DNR}?tab=donations&y=2023&y=2024`);
  });

  test("no query string adds nothing", () => {
    expect(withQuery(donorPath("en", TrackedCountry.germany, DNR), {})).toBe(
      `/en/germany/donor/${DNR}`,
    );
  });
});
