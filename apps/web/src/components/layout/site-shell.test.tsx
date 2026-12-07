import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";

import { SiteShell } from "@/components/layout/site-shell";

vi.mock("@donationwatch/ui/components/sidebar", () => ({
  SidebarInset: ({ children }: React.PropsWithChildren) => (
    <main>{children}</main>
  ),
}));
vi.mock("@/components/layout/dynamic-app-sidebar", () => ({
  DynamicAppSidebar: () => <nav>sidebar</nav>,
}));
vi.mock("@/components/layout/sticky-header", () => ({
  StickyHeader: () => <header>header</header>,
}));
vi.mock("@/components/layout/page-footer", () => ({
  PageFooter: () => <footer>footer</footer>,
}));

const positions = (html: string, markers: string[]) =>
  markers.map((marker) => {
    const index = html.indexOf(marker);
    expect(index, `${marker} is rendered`).toBeGreaterThanOrEqual(0);
    expect(html.indexOf(marker, index + 1), `${marker} once`).toBe(-1);
    return index;
  });

describe("SiteShell", () => {
  test("renders the chrome around the page", () => {
    const html = renderToStaticMarkup(
      <SiteShell locale="en">
        <p>page</p>
      </SiteShell>,
    );

    const [sidebar, header, page, footer] = positions(html, [
      "<nav>sidebar</nav>",
      "<header>header</header>",
      "<p>page</p>",
      "<footer>footer</footer>",
    ]);
    expect(sidebar).toBeLessThan(header);
    expect(header).toBeLessThan(page);
    expect(page).toBeLessThan(footer);
  });

  test("composes extra parts between the shell's own parts", () => {
    const html = renderToStaticMarkup(
      <SiteShell.Frame>
        <SiteShell.Content>
          <SiteShell.Page>
            <p>page</p>
          </SiteShell.Page>
          <aside>country footer</aside>
        </SiteShell.Content>
        <dialog>filters</dialog>
        <SiteShell.Footer locale="en" />
        <div>sticky footer</div>
      </SiteShell.Frame>,
    );

    const [sidebar, header, page, contentFooter, filters, footer, sticky] =
      positions(html, [
        "<nav>sidebar</nav>",
        "<header>header</header>",
        "<p>page</p>",
        "<aside>country footer</aside>",
        "<dialog>filters</dialog>",
        "<footer>footer</footer>",
        "<div>sticky footer</div>",
      ]);
    expect(sidebar).toBeLessThan(header);
    expect(header).toBeLessThan(page);
    expect(page).toBeLessThan(contentFooter);
    expect(contentFooter).toBeLessThan(filters);
    expect(filters).toBeLessThan(footer);
    expect(footer).toBeLessThan(sticky);

    // The content footer sits inside the content area, after the page's grow
    // wrapper; the filter sheet sits outside it.
    expect(html).toContain(
      "<p>page</p></div><aside>country footer</aside></div><dialog>",
    );
  });
});
