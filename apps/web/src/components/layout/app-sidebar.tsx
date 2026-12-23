"use client";
import type { CountryConfig } from "@donationwatch/core/types/country-config";

import { PartyField } from "@donationwatch/core/types/party";
import {
  GITHUB_URL,
  SIDENAV_PARTIES_VISIBLE,
  SIDENAV_YEARS_VISIBLE,
} from "@donationwatch/core/utils/config";
import { Features, hasFeature } from "@donationwatch/core/utils/features";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@donationwatch/ui/components/collapsible";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@donationwatch/ui/components/sidebar";
import { useLocale } from "next-intl";
import { usePathname } from "next/navigation";
import React, { useEffect, useMemo, useRef, useState } from "react";

import { AppLink } from "@/components/app-link";
import { Github } from "@/components/icons/Github";
import { createLucideSpriteIcon } from "@/components/icons/lucide-sprite-icon";
import { PartyDot } from "@/components/parties/party-dot";
import {
  useOptionalCountryConfig,
  useParties,
} from "@/components/providers/country-provider";
import { GlobalSearch } from "@/components/search/global-search";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";
import { partyPath } from "@/utils/entity-routes";

import {
  COUNTRY_REGION_LABEL_KEY,
  COUNTRY_REGION_ORDER,
  getSortedCountries,
} from "./country-regions";
import { CountryFlag, CountrySwitch } from "./country-switch";

const CalendarDays = createLucideSpriteIcon("calendar-days");
const ChartBarStacked = createLucideSpriteIcon("chart-bar-stacked");
const ChevronRight = createLucideSpriteIcon("chevron-right");
const FileSpreadsheet = createLucideSpriteIcon("file-spreadsheet");
const Football = createLucideSpriteIcon("football");
const Globe = createLucideSpriteIcon("globe");
const Info = createLucideSpriteIcon("info");
const Scale = createLucideSpriteIcon("scale");
const Server = createLucideSpriteIcon("server");
const Sparkles = createLucideSpriteIcon("sparkles");
const Vote = createLucideSpriteIcon("vote");

export function SidebarActiveMenuButton({
  children,
  activeHref,
  activeClass,
  href,
  render,
  asChild,
  ...props
}: {
  href: string;
  activeHref?: string;
  activeClass?: string;
  asChild?: boolean;
} & React.ComponentProps<typeof SidebarMenuButton>) {
  const pathname = usePathname();
  const isActive = activeHref
    ? pathname.startsWith(activeHref)
    : pathname.startsWith(href);

  let effectiveRender = render;
  let effectiveChildren = children;

  if (asChild && React.isValidElement(children)) {
    effectiveRender = children;
    effectiveChildren = (
      children as React.ReactElement<{ children?: React.ReactNode }>
    ).props.children;
  } else if (!effectiveRender && href) {
    effectiveRender = <AppLink href={href} />;
  }

  return (
    <SidebarMenuButton isActive={isActive} render={effectiveRender} {...props}>
      {effectiveChildren}
    </SidebarMenuButton>
  );
}

export function SidebarActiveMenuSubButton({
  children,
  activeHref,
  activeClass,
  href,
  render,
  asChild,
  ...props
}: {
  href: string;
  activeHref?: string;
  activeClass?: string;
  asChild?: boolean;
} & React.ComponentProps<typeof SidebarMenuSubButton>) {
  const pathname = usePathname();
  const isActive = activeHref
    ? pathname.startsWith(activeHref)
    : pathname.startsWith(href);

  let effectiveRender = render;
  let effectiveChildren = children;

  if (asChild && React.isValidElement(children)) {
    effectiveRender = children;
    effectiveChildren = (
      children as React.ReactElement<{ children?: React.ReactNode }>
    ).props.children;
  } else if (!effectiveRender && href) {
    effectiveRender = <AppLink href={href} />;
  }

  return (
    <SidebarMenuSubButton
      isActive={isActive}
      render={effectiveRender}
      {...props}
    >
      {effectiveChildren}
    </SidebarMenuSubButton>
  );
}

function CountryConfigSidebarContent({
  countryConfig,
}: {
  countryConfig: CountryConfig;
}) {
  const t = useTranslations();
  const tSidebar = useTranslations("sidebar");
  const tSearch = useTranslations("search");
  const locale = useLocale();
  const parties = useParties();
  const [showAllParties, setShowAllParties] = useState(false);

  return (
    <>
      <SidebarGroup>
        <GlobalSearch.SidebarTrigger />
        <SidebarGroupLabel>{tSidebar("donations")}</SidebarGroupLabel>
        <SidebarGroupContent className="text-sm">
          <SidebarMenu>
            <Collapsible
              defaultOpen={true}
              render={<SidebarMenuItem className="group/collapsible" />}
            >
              <CollapsibleTrigger render={<SidebarMenuButton />}>
                <CalendarDays />
                <span>{tSearch("years")}</span>
                <ChevronRight className="ml-auto transition-transform duration-200 group-data-[open]/collapsible:rotate-90" />
              </CollapsibleTrigger>
              <CollapsibleContent>
                <SidebarMenuSub>
                  {countryConfig.years
                    .toReversed()
                    .slice(0, SIDENAV_YEARS_VISIBLE)
                    .map((year) => (
                      <SidebarMenuSubItem key={year}>
                        <SidebarActiveMenuSubButton
                          activeHref={`/${locale}/${countryConfig.id}/${year}`}
                          href={`/${locale}/${countryConfig.id}/${year}/overview`}
                        >
                          {year}
                        </SidebarActiveMenuSubButton>
                      </SidebarMenuSubItem>
                    ))}
                </SidebarMenuSub>
              </CollapsibleContent>
            </Collapsible>
            <Collapsible
              defaultOpen={true}
              render={<SidebarMenuItem className="group/collapsible" />}
            >
              <CollapsibleTrigger render={<SidebarMenuButton />}>
                <Vote />
                <span>{tSearch("parties")}</span>
                <ChevronRight className="ml-auto transition-transform duration-200 group-data-[open]/collapsible:rotate-90" />
              </CollapsibleTrigger>
              <CollapsibleContent>
                <SidebarMenuSub>
                  {parties
                    .slice(
                      0,
                      showAllParties ? undefined : SIDENAV_PARTIES_VISIBLE,
                    )
                    .map((party) => (
                      <SidebarMenuSubItem key={party[PartyField.Id]}>
                        <SidebarActiveMenuSubButton
                          activeHref={`${partyPath(locale, countryConfig.id, party[PartyField.Id])}/`}
                          href={partyPath(
                            locale,
                            countryConfig.id,
                            party[PartyField.Id],
                            "donors",
                          )}
                        >
                          <PartyDot
                            party={party[PartyField.Id]}
                            nameClassName={"truncate"}
                          />
                        </SidebarActiveMenuSubButton>
                      </SidebarMenuSubItem>
                    ))}
                  {!showAllParties &&
                    parties.length > SIDENAV_PARTIES_VISIBLE && (
                      <SidebarMenuSubItem>
                        <SidebarMenuButton
                          onClick={() => setShowAllParties(true)}
                          className="hover:text-foreground cursor-pointer dark:text-zinc-200"
                        >
                          <span className="text-xs">
                            {tSidebar("show_all", {
                              num: parties.length,
                            })}
                          </span>
                        </SidebarMenuButton>
                      </SidebarMenuSubItem>
                    )}
                  {showAllParties &&
                    parties.length > SIDENAV_PARTIES_VISIBLE && (
                      <SidebarMenuSubItem>
                        <SidebarMenuButton
                          onClick={() => setShowAllParties(false)}
                          className="hover:text-foreground cursor-pointer dark:text-zinc-200"
                        >
                          <span className="text-xs">
                            {tSidebar("show_less")}
                          </span>
                        </SidebarMenuButton>
                      </SidebarMenuSubItem>
                    )}
                </SidebarMenuSub>
              </CollapsibleContent>
            </Collapsible>
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
      <SidebarGroup>
        <SidebarGroupLabel>{tSidebar("tools")}</SidebarGroupLabel>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarActiveMenuButton
              activeHref={`/${locale}/${countryConfig.id}/tools/data`}
              href={`/${locale}/${countryConfig.id}/tools/data`}
            >
              <FileSpreadsheet />
              <span>{t("navigation.export")}</span>
            </SidebarActiveMenuButton>
          </SidebarMenuItem>
          {hasFeature(countryConfig, Features.Date) ? (
            <SidebarMenuItem>
              <SidebarActiveMenuButton
                activeHref={`/${locale}/${countryConfig.id}/tools/bar-chart-race`}
                href={`/${locale}/${countryConfig.id}/tools/bar-chart-race`}
              >
                <ChartBarStacked />
                <span>{t("navigation.bar_chart_race")}</span>
              </SidebarActiveMenuButton>
            </SidebarMenuItem>
          ) : null}
          <SidebarMenuItem>
            <SidebarActiveMenuButton
              activeHref={`/${locale}/${countryConfig.id}/tools/compare`}
              href={`/${locale}/${countryConfig.id}/tools/compare`}
            >
              <Scale />
              <span>{t("navigation.compare_parties")}</span>
            </SidebarActiveMenuButton>
          </SidebarMenuItem>
          {hasFeature(countryConfig, Features.Donors) ? (
            <SidebarMenuItem>
              <SidebarActiveMenuButton
                activeHref={`/${locale}/${countryConfig.id}/tools/soccer-fields`}
                href={`/${locale}/${countryConfig.id}/tools/soccer-fields`}
              >
                <Football />
                <span>{t("navigation.soccer_fields")}</span>
              </SidebarActiveMenuButton>
            </SidebarMenuItem>
          ) : null}
        </SidebarMenu>
      </SidebarGroup>
    </>
  );
}

function RootCountryDirectory() {
  const tCountries = useTranslations("countries");
  const tSidebar = useTranslations("sidebar");
  const locale = useLocale();
  const listRef = useRef<HTMLDivElement>(null);

  const groupedCountries = useMemo(() => {
    const sorted = getSortedCountries(locale, tCountries);
    return COUNTRY_REGION_ORDER.map((region) => ({
      region,
      label: tSidebar(COUNTRY_REGION_LABEL_KEY[region]),
      countries: sorted.filter((c) => c.region === region),
    })).filter((g) => g.countries.length > 0);
  }, [locale, tCountries, tSidebar]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (
      event.defaultPrevented ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey
    ) {
      return;
    }
    if (
      event.key !== "ArrowDown" &&
      event.key !== "ArrowUp" &&
      event.key !== "Home" &&
      event.key !== "End"
    ) {
      return;
    }

    const items = [
      ...(listRef.current?.querySelectorAll<HTMLElement>(
        "[data-sidebar-country-item]",
      ) ?? []),
    ];
    const origin = event.nativeEvent.composedPath()[0];
    if (!(origin instanceof HTMLElement)) return;
    const currentIndex = items.indexOf(origin);
    if (currentIndex === -1) return;

    let nextIndex = currentIndex;
    if (event.key === "ArrowDown") {
      nextIndex = currentIndex + 1;
    } else if (event.key === "ArrowUp") {
      nextIndex = currentIndex - 1;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = items.length - 1;
    }

    const nextItem = items[nextIndex];
    if (!nextItem || nextIndex === currentIndex) return;

    event.preventDefault();
    nextItem.focus();
    nextItem.scrollIntoView({ block: "nearest", inline: "nearest" });
  };

  return (
    <SidebarGroup className="min-h-40 flex-1 overflow-hidden pb-0">
      <SidebarGroupContent className="relative min-h-0 flex-1 overflow-hidden">
        <div
          ref={listRef}
          onKeyDown={handleKeyDown}
          className="h-full space-y-2 overflow-y-auto px-1 pb-6"
        >
          {groupedCountries.map((group) => (
            <div key={group.region}>
              <div className="bg-sidebar/95 text-sidebar-foreground/70 sticky top-0 z-10 px-2 py-1 text-xs font-medium backdrop-blur-xs">
                {group.label}
              </div>
              <SidebarMenu className="gap-0.5">
                {group.countries.map((country) => (
                  <SidebarMenuItem key={country.id}>
                    <SidebarActiveMenuButton
                      data-sidebar-country-item=""
                      activeHref={`/${locale}/${country.id}`}
                      href={`/${locale}/${country.id}`}
                      className="flex items-center gap-2"
                    >
                      <CountryFlag country={country.id} />
                      <span className="truncate">{country.name}</span>
                    </SidebarActiveMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </div>
          ))}
        </div>
        <div className="from-sidebar pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t to-transparent" />
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

export function AppSidebar() {
  const countryConfig = useOptionalCountryConfig();
  const t = useTranslations();
  const tSidebar = useTranslations("sidebar");
  const locale = useLocale();

  useEffect(() => {
    document.documentElement.classList.remove("sidebar-collapsed");
  }, []);

  return (
    <Sidebar
      variant="inset"
      className="border-r-0"
      role="complementary"
      aria-label={tSidebar("sidebar")}
    >
      <SidebarHeader className="border-sidebar-border h-15 flex-row items-center border-b px-4">
        <CountrySwitch />
      </SidebarHeader>
      <SidebarContent>
        {countryConfig ? (
          <CountryConfigSidebarContent countryConfig={countryConfig} />
        ) : (
          <RootCountryDirectory />
        )}
        <NavSecondary
          label={tSidebar("more")}
          className="mt-auto shrink-0"
          items={[
            {
              href: `/${locale}/other-countries`,
              label: t("navigation.other_countries"),
              icon: Globe,
            },
            {
              href: `/${locale}/fun`,
              label: t("navigation.fun"),
              icon: Sparkles,
            },
            {
              href: `/${locale}/about`,
              label: t("navigation.about"),
              icon: Info,
            },
            {
              href: `/${locale}/enterprise`,
              label: t("navigation.enterprise"),
              icon: Server,
            },
            {
              href: GITHUB_URL,
              label: "GitHub",
              target: "_blank",
              icon: Github,
            },
          ]}
        />
        <SidebarGroup className="mt-2 pt-0 lg:hidden">
          <SidebarGroupContent className="px-2">
            <AppLink
              href={`/${locale}/enterprise`}
              className="block rounded-none border border-zinc-300 bg-white px-3 py-1.5 text-center font-mono text-[10px] font-bold tracking-widest text-zinc-900 uppercase transition-colors hover:bg-black hover:text-white md:text-xs dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:hover:bg-white dark:hover:text-black"
            >
              Enterprise API
            </AppLink>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}

export function NavSecondary({
  items,
  label,
  ...props
}: {
  label?: string;
  items: {
    label: string;
    href: string;
    target?: string;
    icon?: React.ComponentType;
  }[];
} & React.ComponentPropsWithoutRef<typeof SidebarGroup>) {
  return (
    <SidebarGroup {...props}>
      {label ? <SidebarGroupLabel>{label}</SidebarGroupLabel> : null}
      <SidebarMenu>
        {items.map(({ href, label, target, icon: Icon }) => (
          <SidebarMenuItem key={href}>
            <SidebarActiveMenuButton
              activeHref={href}
              href={href}
              render={<AppLink target={target} href={href} />}
            >
              {Icon && <Icon />}
              <span>{label}</span>
            </SidebarActiveMenuButton>
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
    </SidebarGroup>
  );
}
