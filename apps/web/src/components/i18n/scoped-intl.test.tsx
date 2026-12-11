import type { ReactElement, ReactNode } from "react";

import { afterAll, describe, expect, test, vi } from "vitest";

import {
  CountryScopedIntl,
  ScopedIntl,
  getLayoutMessages,
} from "@/components/i18n/scoped-intl";

vi.mock("next-intl/server", () => ({
  getMessages: async ({ locale }: { locale: string }) => ({
    common: { locale },
    countries: { germany: "Germany" },
    donor_type: { company: "Company" },
    chart: { zoom: "Zoom" },
    about: { title: "About" },
  }),
}));
vi.mock("@/components/i18n/scoped-provider", () => ({
  ScopedClientIntlProvider: () => null,
}));

afterAll(() => {
  vi.doUnmock("next-intl/server");
  vi.doUnmock("@/components/i18n/scoped-provider");
});

const delivered = (element: ReactNode) =>
  ((element as ReactElement).props as { messages: object }).messages;

describe("ScopedIntl", () => {
  test("adds the requested namespaces without the root layout's namespaces", async () => {
    const element = await ScopedIntl({
      locale: "en",
      namespaces: ["chart", "common", "countries", "donor_type"],
      children: null,
    });

    expect(delivered(element)).toEqual({
      chart: { zoom: "Zoom" },
      donor_type: { company: "Company" },
    });
  });

  test("renders children directly when every requested namespace is inherited", async () => {
    const child = "child-node";
    const element = await ScopedIntl({
      locale: "en",
      namespaces: ["common", "countries"],
      children: child,
    });

    expect(element).toBe(child);
  });
});

describe("CountryScopedIntl", () => {
  test("also leaves out the namespaces of the country scope", async () => {
    const element = await CountryScopedIntl({
      locale: "en",
      namespaces: ["chart", "common", "donor_type"],
      children: null,
    });

    expect(delivered(element)).toEqual({ chart: { zoom: "Zoom" } });
  });
});

describe("getLayoutMessages", () => {
  test("keeps only the root layout's namespaces of the locale", async () => {
    expect(await getLayoutMessages("de")).toEqual({
      common: { locale: "de" },
      countries: { germany: "Germany" },
    });
  });
});
