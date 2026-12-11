import { describe, expect, test } from "vitest";

import {
  COUNTRY_SCOPE_NAMESPACES,
  LAYOUT_NAMESPACES,
  SERVER_ONLY_NAMESPACES,
  scopeMessages,
} from "@/i18n/scoped-messages";

const messages = {
  common: { yes: "Yes" },
  donor_type: { company: "Company" },
  chart: { zoom: "Zoom" },
  donor: { title: "Donor" },
  about: { title: "About" },
};

describe("scopeMessages", () => {
  test("delivers only the requested namespaces", () => {
    expect(scopeMessages(messages, ["chart", "donor"])).toEqual({
      chart: { zoom: "Zoom" },
      donor: { title: "Donor" },
    });
  });

  test("subtracts namespaces that an outer provider already delivers", () => {
    expect(
      scopeMessages(messages, ["common", "chart", "donor_type"], {
        inherited: ["common", "donor_type"],
      }),
    ).toEqual({ chart: { zoom: "Zoom" } });
  });

  test("skips a requested namespace that the locale does not have", () => {
    expect(scopeMessages(messages, ["chart", "years"])).toEqual({
      chart: { zoom: "Zoom" },
    });
  });

  test("delivers nothing when every requested namespace is inherited", () => {
    expect(
      scopeMessages(messages, ["common"], { inherited: ["common"] }),
    ).toEqual({});
  });
});

describe("namespace registry", () => {
  test("a server-only namespace is never delivered by a layout", () => {
    const delivered = new Set<string>([
      ...LAYOUT_NAMESPACES,
      ...COUNTRY_SCOPE_NAMESPACES,
    ]);

    expect(SERVER_ONLY_NAMESPACES.filter((ns) => delivered.has(ns))).toEqual(
      [],
    );
  });

  test("the country scope delivers nothing the root layout already delivers", () => {
    const layout = new Set<string>(LAYOUT_NAMESPACES);

    expect(COUNTRY_SCOPE_NAMESPACES.filter((ns) => layout.has(ns))).toEqual([]);
  });
});
