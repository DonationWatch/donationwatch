import type { ReactNode } from "react";

import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";

import type { RouteDonationsContextValue } from "@/components/donations/route-donations-context";
import type { RouteDonationsStatus } from "@/hooks/use-route-donations";

import {
  RouteDonationsAlert,
  RouteDonationsContext,
  RouteDonationsGate,
  RouteDonationsReady,
  useRouteDonationsContext,
} from "@/components/donations/route-donations-context";

const TEST_MESSAGES = {
  data: {
    error: "Failed to load donations",
    loading: "Loading donations",
  },
  filter: {
    empty: {
      title: "No matching donations",
      p0: "Try resetting your filters.",
      reset: "Reset filters",
    },
  },
};

const createContextValue = (
  pendingStatus: RouteDonationsStatus,
): RouteDonationsContextValue => ({
  state: {
    donations: [],
    activeYears: ["2023"],
    activeParties: [],
    activeFilters: {
      fromYear: 2023,
      toYear: 2023,
      activePartyIds: new Set(),
      activeDonationTypes: new Set(),
      activeDonorTypes: new Set(),
    },
    isPending: pendingStatus === "loading",
    pendingStatus,
    loadedDonations: pendingStatus === "ready" ? [] : null,
  },
  actions: {
    resetFilters: vi.fn(),
  },
});

const renderWithContext = (
  pendingStatus: RouteDonationsStatus,
  node: ReactNode,
) =>
  renderToStaticMarkup(
    <NextIntlClientProvider locale="en" timeZone="UTC" messages={TEST_MESSAGES}>
      <RouteDonationsContext value={createContextValue(pendingStatus)}>
        {node}
      </RouteDonationsContext>
    </NextIntlClientProvider>,
  );

describe("RouteDonationsContext", () => {
  test("throws when useRouteDonationsContext is called outside a provider", () => {
    const Consumer = () => {
      useRouteDonationsContext();
      return null;
    };

    expect(() => renderToStaticMarkup(<Consumer />)).toThrow(
      "useRouteDonationsContext must be used within a RouteDonationsProvider",
    );
  });

  describe("RouteDonationsGate", () => {
    test.each<RouteDonationsStatus>(["loading", "ready"])(
      "renders children when pendingStatus is %s",
      (status) => {
        const html = renderWithContext(
          status,
          <RouteDonationsGate fallback={<div>Fallback</div>}>
            <div>Main content</div>
          </RouteDonationsGate>,
        );

        expect(html).toContain("Main content");
        expect(html).not.toContain("Fallback");
      },
    );

    test.each<RouteDonationsStatus>(["error", "empty"])(
      "renders fallback when pendingStatus is %s",
      (status) => {
        const html = renderWithContext(
          status,
          <RouteDonationsGate
            fallback={
              <section>
                <h1>Lead</h1>
                <RouteDonationsAlert />
              </section>
            }
          >
            <div>Main content</div>
          </RouteDonationsGate>,
        );

        expect(html).toContain("Lead");
        expect(html).not.toContain("Main content");
        if (status === "error") {
          expect(html).toContain("Failed to load donations");
        } else {
          expect(html).toContain("No matching donations");
        }
      },
    );

    test("defaults fallback to RouteDonationsAlert when omitted", () => {
      const html = renderWithContext(
        "error",
        <RouteDonationsGate>
          <div>Main content</div>
        </RouteDonationsGate>,
      );

      expect(html).toContain("Failed to load donations");
      expect(html).not.toContain("Main content");
    });
  });

  describe("RouteDonationsReady", () => {
    test("renders children when pendingStatus is ready", () => {
      const html = renderWithContext(
        "ready",
        <RouteDonationsReady fallback={<div>Loading slot</div>}>
          <div>Chart content</div>
        </RouteDonationsReady>,
      );

      expect(html).toContain("Chart content");
      expect(html).not.toContain("Loading slot");
    });

    test("renders custom fallback while pending", () => {
      const html = renderWithContext(
        "loading",
        <RouteDonationsReady fallback={<div>Custom loader</div>}>
          <div>Chart content</div>
        </RouteDonationsReady>,
      );

      expect(html).toContain("Custom loader");
      expect(html).not.toContain("Chart content");
    });

    test("renders nothing while pending when fallback is null", () => {
      const html = renderWithContext(
        "loading",
        <RouteDonationsReady fallback={null}>
          <div>Chart content</div>
        </RouteDonationsReady>,
      );

      expect(html).toBe("");
    });

    test("renders default Loading component while pending when fallback is omitted", () => {
      const html = renderWithContext(
        "loading",
        <RouteDonationsReady>
          <div>Chart content</div>
        </RouteDonationsReady>,
      );

      expect(html).toContain("Loading donations");
      expect(html).not.toContain("Chart content");
    });
  });

  describe("RouteDonationsAlert", () => {
    test.each<RouteDonationsStatus>(["loading", "ready"])(
      "renders nothing when pendingStatus is %s",
      (status) => {
        const html = renderWithContext(status, <RouteDonationsAlert />);
        expect(html).toBe("");
      },
    );
  });
});
