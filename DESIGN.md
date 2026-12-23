---
version: alpha
name: DonationWatch
description: Visual system of donation.watch, a neutral open-data site for political party donations. Color tokens carry the name of their Tailwind utility (primary-700 is text-primary-700, sidebar is bg-sidebar); dark.* holds the dark-scheme value of the same utility.
colors:
  # Semantic tokens (light). Source of truth: apps/web/src/app/globals.css
  background: "#ffffff"
  foreground: "#09090b"
  sidebar: "#f6f9fc"
  card: "#ffffff"
  primary: "#171717"
  primary-foreground: "#fafafa"
  secondary: "#f4f4f5"
  secondary-foreground: "#171717"
  muted: "#f4f4f5"
  muted-foreground: "#71717b"
  accent: "#f4f4f5"
  accent-foreground: "#171717"
  destructive: "#e7000b"
  border: "#e4e4e7"
  ring: "#9f9fa9"
  # Brand ramp (indigo), the steps this file names. Full ramp: globals.css
  primary-100: "#e0e7ff"
  primary-400: "#818cf8"
  primary-700: "#4338ca"
  primary-800: "#3730a3"
  primary-900: "#312e81"
  dark:
    background: "#171717"
    foreground: "#fafafa"
    sidebar: "#121212"
    card: "#262626"
    primary: "#e5e5e5"
    primary-foreground: "#171717"
    muted: "#18181b"
    muted-foreground: "#a1a1a1"
    accent: "#404040"
    destructive: "#ff6467"
typography:
  page-title:
    fontFamily: ui-sans-serif, system-ui, sans-serif
    fontSize: 30px
    fontWeight: 600
    lineHeight: 36px
    letterSpacing: -0.025em
  section-title:
    fontFamily: ui-sans-serif, system-ui, sans-serif
    fontSize: 24px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: -0.025em
  card-title:
    fontFamily: ui-sans-serif, system-ui, sans-serif
    fontSize: 16px
    fontWeight: 600
    lineHeight: 20px
  body:
    fontFamily: ui-sans-serif, system-ui, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
  body-sm:
    fontFamily: ui-sans-serif, system-ui, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
  label:
    fontFamily: ui-sans-serif, system-ui, sans-serif
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.625
  mono:
    fontFamily: ui-monospace, SFMono-Regular, Menlo, monospace
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
rounded:
  xs: 2px
  sm: 6px
  md: 8px
  lg: 10px
  xl: 14px
  full: 9999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  2xl: 48px
  header-clearance: 56px
  prose-width: 54rem
  page-width: 1280px
motion:
  # Tailwind's default transition: transition-colors, button transition-all (1px press)
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.4, 0, 0.2, 1)
  # transition-transform duration-200: 90° chevron turn on expand
  transform-change:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.4, 0, 0.2, 1)
  # Floating popovers entering and leaving (.detected-country-popover in globals.css)
  surface-enter:
    duration: 180ms
    delay: 0ms
    timingFunction: ease-out
  surface-exit:
    duration: 180ms
    delay: 0ms
    timingFunction: ease-out
components:
  page:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    typography: "{typography.body}"
  button-default:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
  link:
    backgroundColor: "{colors.background}"
    textColor: "{colors.primary-700}"
  meta-text:
    backgroundColor: "{colors.background}"
    textColor: "{colors.muted-foreground}"
    typography: "{typography.body-sm}"
---

# DonationWatch Design

How DonationWatch UIs look and are assembled, for agents adding or restyling pages, sections, cards, and charts in `apps/web` and `packages/ui`. The front matter follows the [DESIGN.md format](https://github.com/google-labs-code/design.md); hex values there are a readable copy of `@apps/web/src/app/globals.css`, which wins on any mismatch.

## Overview

DonationWatch is a **reference work**: a calm, dense, neutral surface where official donation records are the content and the interface stays out of the way.

Three consequences shape every screen:

- **Data is the only color.** Chrome is zinc on white (or near-black in dark mode). Saturated color means something: a party's own color, the indigo brand accent on links and totals, or a status.
- **Every figure is traceable.** A chart or number carries its scope (years, filters, disclosure threshold, build date) and a path to the official source. The chart card footer does this automatically; hand-built figures do it explicitly.
- **Compose, then create.** A new page is an arrangement of the existing shell, article layout, cards, ranking rows, and chart cards listed under Components. A new visual pattern is the exception and gets extracted into `apps/web/src/components/` once it has a second use.

## Colors

Two color systems share the word `primary`, so read the suffix:

- `primary`, `primary-foreground` (no number) is the shadcn **semantic** pair: near-black on light, near-white on dark. It fills default buttons and badges.
- `primary-50` … `primary-950` is the **brand indigo ramp**. `primary-700` (light) and `primary-400` (dark) are the interactive accent: prose links, hover on entity links and card tools, the header action. `primary-800` (`BRAND_COLOR` in `@packages/core/src/utils/config.ts`) is the brand mark and the hero gradient bar.

Choosing a color:

| Need                                                      | Use                                                                                                                                                    |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Body text, lists, static labels                           | Default foreground (inherit; set no color class)                                                                                                       |
| Secondary text: captions, hints, percentages, build notes | `text-muted-foreground`                                                                                                                                |
| Surfaces                                                  | `bg-background` (page panel), `Card` (white / `dark:bg-zinc-900`), `bg-muted` (open filter section, empty-state icon chip)                             |
| Borders and dividers                                      | `border-zinc-200 dark:border-zinc-700`-range, or `border-border`                                                                                       |
| Links and interactive hover                               | `text-primary-700 dark:text-primary-400` (prose links get it from `TextLink`)                                                                          |
| A party                                                   | Its `PartyField.Color`, applied by `PartyDot` (`PartyColorDot` outside a `CountryProvider`), chart series, or the hero gradient bar via inline `style` |
| Non-party chart series (totals, map intensity)            | Brand ramp: `#4338ca` light / `#818cf8` dark for lines, `primary-100`→`primary-800` for sequential scales                                              |
| Status                                                    | `InfoAlert` blue, `SuccessAlert` green, `ErrorAlert` red, `WarnAlert` amber for stale, preliminary, or incomplete data                                 |

**Zinc is the only neutral family** (`baseColor: zinc` in `@packages/ui/components.json`); `gray-*`, `neutral-*`, `slate-*`, and `stone-*` are unused.

**`Card` paints its own surface** (`bg-white dark:bg-zinc-900`), which in dark mode differs from the `bg-card` token (`#262626`). Use `Card` for card surfaces; chart canvases match it through `useChart()`.

**Party colors are data, reserved for identifying that party.** They come from the country's party dataset and vary wildly in lightness, so they appear as small marks (an 8px dot, a bar segment, a 6px page-top bar with a 10% gradient wash), always next to the party's name. Chrome, headings, and buttons stay neutral so no party appears endorsed.

**Dark mode follows the OS** (`prefers-color-scheme`; there is no toggle and no `.dark` class). Semantic tokens flip on their own. Every literal palette class needs its `dark:` partner in the same `className`, e.g. `border-zinc-200 dark:border-zinc-700`, `bg-blue-50 dark:bg-blue-950`.

## Typography

The site uses the **system font stack** (Tailwind's default `font-sans`); it loads no webfont. Hierarchy comes from size and weight alone.

| Role                 | Classes                                                               | Where                                                                  |
| -------------------- | --------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Page title (`h1`)    | `text-3xl font-semibold tracking-tight`                               | `ArticleTitle`, hero                                                   |
| Section title (`h2`) | `text-2xl font-semibold tracking-tight`                               | `ArticleSectionTitle`                                                  |
| Card / chart title   | `text-base/5 font-semibold`                                           | `ExpandableCard.Header`                                                |
| Prose                | `text-base` (inherited)                                               | Article paragraphs                                                     |
| UI and data rows     | `text-sm`                                                             | Ranking rows, tables, cards, filters: the most common size on the site |
| Fine print           | `text-xs`                                                             | Chart footers, badges, buttons, counters                               |
| Stat value           | `text-2xl` (or `text-lg` small) under a `text-muted-foreground` label | `MetaCard`                                                             |

- **Weights:** `font-semibold` for headings and row headers, `font-medium` for entity names and links, regular for prose. `font-bold` is rare.
- **Numbers:** amounts and counts get `tabular-nums` and sit right-aligned in rows so digits line up. Format them with the `Formatted*` components in `@apps/web/src/components/browser-based-formatter.tsx` or the `@donationwatch/core/utils/formatter` functions with `useBrowserBasedLocale()`; compact form (`formatCompactCountryCurrency`) in charts, cards, and tight rows, full form in tables and ranking rows.
- **Mono:** `font-mono` marks machine-readable strings: entity IDs (`pty_`, `dnr_`, `txn_`), source reference numbers, field names, code. Add `select-all` when the reader will copy it and `break-all` for long IDs.
- **Long names:** donor and party names truncate (`truncate` inside a `min-w-0` flex child) in rows and wrap in titles.

## Layout

Every route renders inside `SiteShell` (`@apps/web/src/components/layout/site-shell.tsx`): a collapsible sidebar on the tinted `bg-sidebar` background, and an inset white panel holding the page. The sticky header is a pair of **floating pills** in the top corners, so page content starts 56px down (`mt-14` on `ArticleHeader`, `pt-14` on `PageHeader`); new page heads keep that clearance.

Pick the page skeleton by content type:

| Page type                        | Skeleton                                                                               | Example                                       |
| -------------------------------- | -------------------------------------------------------------------------------------- | --------------------------------------------- |
| Prose, docs, tools               | `ArticleWithToc` → `ArticleHeader` (`ArticleTitle`, `ArticleLead`) → `ArticleSection`s | `app/[locale]/[country]/methodology/page.tsx` |
| Data dashboard without TOC       | `PageHeader` or hero, then `WideArticle` → `ArticleSection`s                           | `app/[locale]/[country]/page.tsx`             |
| Entity page (party, donor, year) | Layout with page head + `NavigationTabs`, subpages per tab, each with a `loading.tsx`  | `app/[locale]/[country]/party/[partyId]/`     |

- **Widths:** prose and TOC pages cap at `max-w-[54rem]`; the `container` caps at 1280px; page padding is `p-4`. Inside a TOC page, chart cards bleed past the prose column on `xl` (built into `ExpandableCard.Frame`).
- **Columns:** `ArticleSectionTwoColumns` puts explanatory text beside its chart or list from `lg`, and collapses to one column on small screens and inside TOC pages. Use `@container` queries (`@4xl:grid-cols-2`) when a block must adapt to its own width.
- **Rhythm:** a 4px grid. `gap-2` / `space-y-2` within a group, `gap-4` / `space-y-4` between blocks in a section, `space-y-6` between sections' children, `gap-8` (`xl:gap-12`) between columns.
- **Breakpoints:** Tailwind defaults plus `xs` (475px). Rows stay one line on phones by hiding secondary values (`hidden lg:block`, as `PercentageHint` does) instead of wrapping. Charts receive `isMobile` (≤550px) from `useChart()` to drop labels and legends.
- **Headings and anchors:** `ArticleSection` supplies the `h2` and the anchor `id` that feed the page TOC; a card joins the TOC when its header gets a `titleId`. For a title with a summary beside it (the homepages), compose `ArticleSectionWrapper` → `ArticleSectionSplitHeader` (`ArticleSectionTitle` + summary) instead of writing the `h2` by hand. Heading, anchor, and control-placement rules are in [CODING_STANDARDS.md](CODING_STANDARDS.md).

## Elevation & Depth

The site is **flat**. Depth comes from hairlines: a card is a white surface with `border-zinc-200/80` and an inset `ring-1 ring-black/5` (dark: `border-black/50`, `ring-white/10`), and the page panel uses the same recipe plus `shadow-sm`.

Shadows and blur belong to things that float above the page: the header pills (`shadow-sm backdrop-blur-md` on `bg-white/80`), popovers, menus, dialogs, sheets, and toasts, all of which get them from their `@donationwatch/ui` primitive. In-flow content gets a border, a `bg-muted` tint, or whitespace.

## Shapes

Corners are **small and quiet**, on a 10px base radius (`--radius`):

- `rounded-sm` (6px): cards, key-value cards, alerts and alert links, code chips, row and link hit areas. It is the smallest radius in use besides `rounded-xs`; bare `rounded` is unused.
- `rounded-md` (8px): buttons, badges, inputs, menu items, rank badges, collapsible filter sections.
- `rounded-lg` (10px): standalone bordered panels outside `Card` (methodology collapsibles, the enterprise code panel).
- `rounded-xl` (14px): dialogs.
- `rounded-full`: party dots, header pills and round icon buttons, icon chips.

Icons are `lucide-react` line icons with `currentColor`: 16px inline with text and in tabs, 18px for card tools, `size-8` inside an empty-state chip. `LucideSpriteIcon` renders the same glyphs from `/icons.svg` in always-loaded chrome (sidebar, search, country switch). Country flags come from `apps/web/public/flags`.

## Motion

Motion **confirms state changes** and stays short, at most 300ms: use the `motion` tokens above for state changes (color and 1px button press), 90° chevron turns, and floating popovers; `@donationwatch/ui` primitives (dialogs, toasts) and the TOC indicator (300ms) keep their own. Loading uses the `Loading` spinner or `Skeleton`.

Charts render with `animation: false` so figures appear at their final values. Tools whose subject is motion (the bar chart race, the soccer fields) may animate longer. Scripted motion that starts without a press (smooth scroll, the 404 eyes, the falling soccer balls) checks `prefers-reduced-motion` first.

## Voice & Content Strategy

Copy rules (US English, neutral and verifiable, scannable) live in [CODING_STANDARDS.md](CODING_STANDARDS.md). All visible strings, including `title` and `aria-label`, come from `apps/web/src/messages/` via translations.

## Components

Reach for these before writing markup. Props live in the files; this table says **when**.

| Need                                                             | Component                                                                                                                                                           | Path                                                                     |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Primitive (button, input, dialog, sheet, tooltip, toast, …)      | `@donationwatch/ui/components/*`                                                                                                                                    | `packages/ui/src/components/` (list the directory)                       |
| Bordered surface; clickable surface                              | `Card` (`variant`: `default` / `action`; `padding`; `render` to make it an `AppLink`, `section`, or `dl`)                                                           | `@packages/ui/src/components/card.tsx`                                   |
| Chart with title, tools, fullscreen, and provenance footer       | `ExpandableReactEchart`, or compose `ChartCard.*` for custom toolbars                                                                                               | `@apps/web/src/components/charts/expandable-react-echart.tsx`            |
| Non-chart content that needs the same card chrome and fullscreen | `ExpandableCard.*`                                                                                                                                                  | `@apps/web/src/components/layout/expandable-card.tsx`                    |
| Ranked list row with amount, share, and expandable detail        | `CurrencyRankingItem`, `UnrankedRankingItem`, or `RankingItem.*` inside `RankingList.Provider`                                                                      | `@apps/web/src/components/donations/ranking-item.tsx`                    |
| Sortable table column header                                     | `SortableHeader`                                                                                                                                                    | `@apps/web/src/components/table/sortable-header.tsx`                     |
| Short facts as label/value pairs                                 | `KeyValueCard`, `KeyValueRow`, `KeyValueWideRow`                                                                                                                    | `@apps/web/src/components/layout/key-value-card.tsx`                     |
| Headline statistic                                               | `MetaCard`                                                                                                                                                          | `@apps/web/src/components/meta-card.tsx`                                 |
| Party mention (dot + short name, linked)                         | `TextPartyLink` in text and rows; `PartyDot` unlinked; `PartyLink` for custom children                                                                              | `apps/web/src/components/parties/`                                       |
| Donor mention                                                    | `DonorLink` (renders `DonorName`)                                                                                                                                   | `@apps/web/src/components/donors/donor-link.tsx`                         |
| Ranked podium (#1 tile, #2–#3 tiles, then rows)                  | `Podium.Root` + `Podium.Entry`; the left bar is `Podium.PartySharesBar`. Server-safe, so it also works on the cross-country root page without a `CountryProvider`   | `apps/web/src/components/podium.tsx`                                     |
| Title with actions on the right (copy ID, share, cite)           | `TitleRow` + `EntityActionsMenu`                                                                                                                                    | `@apps/web/src/components/layout/title-row.tsx`, `components/entity-id/` |
| Subpage tabs                                                     | `NavigationTabs`                                                                                                                                                    | `@apps/web/src/components/tabs.tsx`                                      |
| Filters                                                          | `DonationFilterSheet` with `FilterChecklistSection`; `FilterEmptyState` when nothing matches                                                                        | `apps/web/src/components/donations-filter/`, `components/filter/`        |
| Notice beside the content                                        | `InfoAlert`, `SuccessAlert`, `ErrorAlert`, `WarnAlert` (content as children, optional `icon`); `AlertLink` when the whole notice is a link, as in `DetectedCountry` | `@apps/web/src/components/alert.tsx`                                     |
| Link to a site page                                              | `AppLink` (`next/link` with viewport prefetch off)                                                                                                                  | `@apps/web/src/components/app-link.tsx`                                  |
| Link in running text                                             | `TextLink` (site page), `ExternalTextLink` (other site, new tab), `TextAnchor` (`mailto:` and raw data URLs)                                                        | `@apps/web/src/components/text-link.tsx`                                 |
| Translated sentence with embedded components                     | `Translation`                                                                                                                                                       | `@apps/web/src/components/translation.tsx`                               |
| Download and citation blocks                                     | `DataExport`, `CitationGenerator`                                                                                                                                   | `@apps/web/src/components/data-export.tsx`, `components/citation/`       |

Recurring recipes that have no component yet:

- **Entity link:** `font-medium`, no underline, `hover:text-primary-700 dark:hover:text-primary-400` (what `PartyLink` and `DonorLink` apply).
- **Icon tool button:** `p-2`, `hover:text-primary-800 dark:hover:text-primary-400`, with translated `title` and `aria-label`.
- **Inline code chip:** `rounded-sm bg-zinc-200 px-1 py-0.5 font-mono dark:bg-zinc-900`.

Primitives are built on `@base-ui/react`: polymorphism goes through the `render` prop (`<Card render={<AppLink href=… />}>`, `<CollapsibleTrigger render={<Button … />} />`), where Radix-style shadcn code would use `asChild`.

Compound components (`ChartCard.*`, `ExpandableCard.*`, `RankingItem.*`, `SiteShell.*`) share state through context; extend them by composing parts, and add a new part when a variation needs a new slot.

### Charts

Charts are Apache ECharts on canvas, loaded lazily per chart type.

- **Option builders are pure functions** in `apps/web/src/components/charts/options/` with unit tests beside them; the React component gathers inputs (`useChart()`, `useBrowserBasedLocale()`, `usePartiesMap()`, `useRequiredCountryConfig()`) and passes the option to `ExpandableReactEchart` with its `feature` (`line`, `bar`, `pie`, `treemap`, `sankey`, `scatter`, `map`).
- **Title and subtitle go in the card header** as translated props; the ECharts canvas holds only the plot. To list a chart in the page TOC, compose `ChartCard.*` and pass `titleId` to `ChartCard.Header`.
- **Header strip:** `ChartCard.Header` (shared with `ExpandableCard.Header`) renders a fixed-height strip above the title block, holding the donation.watch mark (keeps screenshots attributable) and the tools passed as its children. Tools are icon buttons in that slot; the title block keeps the full card width, so tools that mount late or appear on zoom cause no layout shift.
- **Colors:** series for a party use that party's color; inflow/outflow cohort charts (e.g. new/returned vs. lost donors) may use emerald/teal for inflow, zinc for baseline, and rose for outflow; multi-cycle comparisons may also use rose for an in-progress series alongside brand indigo (latest) and zinc (older); everything else uses the brand ramp or zinc. Take `backgroundColor`, border colors, and `isDark` from `useChart()` so the canvas matches the card in both schemes. ECharts cannot parse `oklch()` or `var(--…)`: pass hex or `rgb()` strings, and resolve theme variables with `resolveCssVarColor` from `@apps/web/src/hooks/use-chart.ts`.
- **Axes and tooltips** format through the shared builders in `options/shared.ts` and `options/tooltip-html.ts`: compact country currency on value axes, locale dates on time axes.
- **Height:** pass a pixel `height`; the default `heightMode="screen"` keeps the whole card within the viewport.
- **Empty data:** return `null` so the section collapses.
- **Footer:** `ChartCard.Footer` prints build date, disclosure threshold, preliminary-data and filtered notes on one `·`-separated line. Each part is in Sentence case. Pass `years`; a chart-specific caveat goes in a `ChartCard.FooterNote` child of `ChartCard.Footer`, or in `footnotes` on `LoadingChartCard` (`ExpandableReactEchart` has no such prop).

## Do's and Don'ts

A UI change is done when every check passes:

- Do build each element from a Components-table part or a listed recipe; a new shared primitive comes from `pnpm dlx shadcn@latest add <component>`.
- Do view the screen in both OS color schemes and at phone width; every literal palette class has its `dark:` partner.
- Do show each figure's scope and source: years, filters, threshold, link to the official record.
- Do mention parties through `PartyDot` / `TextPartyLink`, so color and short name travel together.
- Do route every string (including `title` and `aria-label`) through translations and every amount, percentage, and date through the shared formatters.
- Do make every click target a native `<button type="button">` or an `AppLink`.
- Do pass `pnpm run check`.
- Don't editorialize with visuals (red/green for "bad/good" donations, alarm icons, rankings framed as accusations). Status colors describe the data's state: stale, preliminary, filtered.
