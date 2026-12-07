import type { ConstLocale } from "@donationwatch/core/utils/locales";
import type { PropsWithChildren } from "react";

import { SidebarInset } from "@donationwatch/ui/components/sidebar";

import { DynamicAppSidebar as AppSidebar } from "@/components/layout/dynamic-app-sidebar";
import { PageFooter } from "@/components/layout/page-footer";
import { StickyHeader } from "@/components/layout/sticky-header";

/** Sidebar, inset panel and sticky header; everything else goes inside. */
const SiteShellFrame = ({ children }: PropsWithChildren) => (
  <>
    <AppSidebar />
    <SidebarInset className="min-w-0 flex-1 md:peer-data-[variant=inset]:border md:peer-data-[variant=inset]:border-zinc-200/80 md:peer-data-[variant=inset]:shadow-sm md:peer-data-[variant=inset]:ring-1 md:peer-data-[variant=inset]:ring-black/5 md:peer-data-[variant=inset]:ring-inset md:peer-data-[variant=inset]:dark:border-black/50 md:peer-data-[variant=inset]:dark:shadow-lg md:peer-data-[variant=inset]:dark:ring-white/10">
      <div className="flex min-h-screen flex-col lg:px-16">
        <StickyHeader />
        {children}
      </div>
    </SidebarInset>
  </>
);

/** The content area between header and footer. Holds `SiteShell.Page`. */
const SiteShellContent = ({ children }: PropsWithChildren) => (
  <div className="relative flex grow flex-col dark:text-white">{children}</div>
);

/** The growing column the page itself renders in. */
const SiteShellPage = ({ children }: PropsWithChildren) => (
  <div className="flex grow flex-col">{children}</div>
);

/**
 * The site chrome around a page: sidebar, sticky header and footer. Wrap it
 * in `CountryScope` to scope the sidebar and header to one country.
 *
 * Layouts that add their own parts compose `SiteShell.Frame`,
 * `SiteShell.Content`, `SiteShell.Page` and `SiteShell.Footer` instead.
 */
const SiteShellRoot = ({
  locale,
  children,
}: PropsWithChildren<{
  locale: ConstLocale;
}>) => (
  <SiteShellFrame>
    <SiteShellContent>
      <SiteShellPage>{children}</SiteShellPage>
    </SiteShellContent>
    <PageFooter locale={locale} />
  </SiteShellFrame>
);

export const SiteShell = Object.assign(SiteShellRoot, {
  Frame: SiteShellFrame,
  Content: SiteShellContent,
  Page: SiteShellPage,
  Footer: PageFooter,
});
