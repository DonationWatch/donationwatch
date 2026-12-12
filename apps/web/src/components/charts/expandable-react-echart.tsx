"use client";
import { ZoomOut } from "lucide-react";
import dynamic from "next/dynamic";
import {
  type JSX,
  type PropsWithChildren,
  type RefCallback,
  type RefObject,
  createContext,
  use,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { FilterContext } from "@/components/filter/filter-context";
import {
  ExpandableCard,
  useExpandableCardContext,
} from "@/components/layout/expandable-card";
import Loading from "@/components/loading/loading";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";
import { useNearViewport } from "@/hooks/use-near-viewport";

import type {
  ChartFeature,
  EChartsPublicApi,
  OnClickFn,
  OnZrClickFn,
  ReactEChartsProps,
} from "./echart";

const DynamicEchart = dynamic(
  () => import("./echart").then((mod) => mod.ReactECharts),
  {
    ssr: false,
    loading: () => <Loading />,
  },
);

export type ChartHeightMode = "fixed" | "screen";

export interface ChartCardState {
  isZoomed: boolean;
  isFiltered: boolean;
  /** Latched once the chart came near the viewport; survives expand/collapse. */
  isNearViewport: boolean;
}

export interface ChartCardActions {
  handleZoom: () => void;
  resetZoom: () => void;
}

export interface ChartCardMeta {
  echartsRef: RefObject<EChartsPublicApi | undefined>;
  /** Attach to the canvas container; latches `state.isNearViewport`. */
  nearViewportRef: RefCallback<Element>;
  years: string[];
}

export interface ChartCardContextValue {
  state: ChartCardState;
  actions: ChartCardActions;
  meta: ChartCardMeta;
}

export const ChartCardContext = createContext<ChartCardContextValue | null>(
  null,
);

function useChartCardContext(): ChartCardContextValue {
  const ctx = use(ChartCardContext);
  if (!ctx) {
    throw new Error(
      "ChartCard subcomponents must be used within ChartCard.Provider",
    );
  }
  return ctx;
}

const ChartCardProvider = ({
  years,
  title,
  isFiltered: isFilteredProp,
  children,
}: PropsWithChildren<{
  years: string[];
  title?: string;
  isFiltered?: boolean;
}>) => {
  const [isZoomed, setIsZoomed] = useState(false);
  const [isNearViewport, nearViewportRef] = useNearViewport();
  const echartsRef = useRef<EChartsPublicApi>(undefined);
  const filterContext = use(FilterContext);
  const isFiltered = isFilteredProp ?? filterContext?.state.isFiltered ?? false;

  const handleZoom = useCallback(() => {
    setIsZoomed(true);
  }, []);

  const resetZoom = useCallback(() => {
    echartsRef.current?.resetZoom();
    setIsZoomed(false);
  }, []);

  return (
    <ExpandableCard.Provider title={title}>
      <ChartCardContext
        value={{
          state: { isZoomed, isFiltered, isNearViewport },
          actions: { handleZoom, resetZoom },
          meta: { echartsRef, nearViewportRef, years },
        }}
      >
        {children}
      </ChartCardContext>
    </ExpandableCard.Provider>
  );
};

const ChartCardResetZoomTool = () => {
  const {
    state: { isZoomed },
    actions: { resetZoom },
  } = useChartCardContext();
  const tChart = useTranslations("chart");

  if (!isZoomed) return null;

  return (
    <button
      type="button"
      className="hover:text-primary-800 dark:hover:text-primary-400 cursor-pointer p-2"
      onClick={resetZoom}
      title={tChart("reset_zoom")}
    >
      <ZoomOut size={18} />
    </button>
  );
};

const getChartCanvasHeight = (
  height: number,
  heightMode: ChartHeightMode,
): string => {
  // 200px is approximation of header and footer text height
  return heightMode === "screen"
    ? `min(${height}px, calc(100dvh - 60px - 200px))`
    : `${height}px`;
};

const ChartCardCanvas = ({
  height,
  heightMode = "fixed",
  feature,
  option,
  settings,
  theme,
  onZrClick,
  onClick,
}: ReactEChartsProps & {
  height: number;
  heightMode?: ChartHeightMode;
  feature?: ChartFeature;
  onZrClick?: OnZrClickFn;
  onClick?: OnClickFn;
}) => {
  const {
    state: { isExpanded },
  } = useExpandableCardContext();
  const {
    state: { isNearViewport },
    actions: { handleZoom },
    meta: { echartsRef, nearViewportRef },
  } = useChartCardContext();
  const browserBasedLocale = useBrowserBasedLocale();
  // Mount ECharts only once the chart nears the viewport (or is expanded),
  // so offscreen charts don't load feature chunks or allocate canvases.
  const shouldMount = isNearViewport || isExpanded;

  return (
    <div
      ref={nearViewportRef}
      // Marks the placeholder of a chart that waits to be scrolled near, not
      // for data, so scripts/read-section-texts.ts does not wait on it
      data-chart-deferred={shouldMount ? undefined : ""}
      style={
        isExpanded
          ? undefined
          : {
              height: getChartCanvasHeight(height, heightMode),
            }
      }
      className={
        isExpanded
          ? "flex min-h-0 w-full flex-1 items-center justify-center"
          : "flex w-full grow items-center justify-center"
      }
    >
      {shouldMount ? (
        <DynamicEchart
          ref={echartsRef}
          feature={feature}
          option={option}
          settings={settings}
          theme={theme}
          locale={browserBasedLocale}
          onZrClick={onZrClick}
          onClick={onClick}
          onZoom={handleZoom}
        />
      ) : (
        <Loading />
      )}
    </div>
  );
};

const ChartCardLoadingCanvas = ({
  height,
  heightMode = "fixed",
  feature,
}: {
  height: number;
  heightMode?: ChartHeightMode;
  feature?: ChartFeature;
}) => {
  const {
    state: { isNearViewport },
    meta: { nearViewportRef },
  } = useChartCardContext();

  useEffect(() => {
    if (!isNearViewport) return;
    void import("./echart").then((mod) => {
      if (feature) {
        void mod.preloadChartFeature(feature);
      }
    });
  }, [feature, isNearViewport]);

  return (
    <div
      ref={nearViewportRef}
      style={{
        height: getChartCanvasHeight(height, heightMode),
      }}
      className="flex w-full grow items-center justify-center"
    >
      <Loading />
    </div>
  );
};

const ChartCardFooter = ({
  isFiltered: isFilteredProp,
  children,
}: PropsWithChildren<{
  isFiltered?: boolean;
}>) => {
  const {
    state: { isFiltered: providerIsFiltered },
    meta: { years },
  } = useChartCardContext();

  return (
    <ExpandableCard.Footer
      years={years}
      isFiltered={isFilteredProp ?? providerIsFiltered}
    >
      {children}
    </ExpandableCard.Footer>
  );
};

export const ChartCard = {
  Context: ChartCardContext,
  Provider: ChartCardProvider,
  Frame: ExpandableCard.Frame,
  Header: ExpandableCard.Header,
  ResetZoomTool: ChartCardResetZoomTool,
  ExpandTool: ExpandableCard.ExpandTool,
  Canvas: ChartCardCanvas,
  LoadingCanvas: ChartCardLoadingCanvas,
  Footer: ChartCardFooter,
  FooterNote: ExpandableCard.FooterNote,
};

export const LoadingChartCard = ({
  years = [],
  title,
  subtitle,
  height,
  heightMode = "screen",
  feature,
  footnotes = [],
  isFiltered,
  children,
}: PropsWithChildren<{
  years?: string[];
  title?: string;
  subtitle?: string;
  height: number;
  heightMode?: ChartHeightMode;
  feature?: ChartFeature;
  /** Chart-specific caveats, one footer part each. */
  footnotes?: readonly string[];
  isFiltered?: boolean;
}>): JSX.Element => {
  return (
    <ChartCard.Provider years={years} title={title} isFiltered={isFiltered}>
      <ChartCard.Frame>
        <ChartCard.Header subtitle={subtitle} />
        {children}
        <ChartCard.LoadingCanvas
          height={height}
          heightMode={heightMode}
          feature={feature}
        />
        <ChartCard.Footer>
          {footnotes.map((note) => (
            <ChartCard.FooterNote key={note}>{note}</ChartCard.FooterNote>
          ))}
        </ChartCard.Footer>
      </ChartCard.Frame>
    </ChartCard.Provider>
  );
};

type BaseChartVariantProps = ReactEChartsProps & {
  title?: string;
  height: number;
  subtitle?: string;
  feature?: ChartFeature;
  onZrClick?: OnZrClickFn;
  onClick?: OnClickFn;
  years: string[];
  heightMode?: ChartHeightMode;
  isFiltered?: boolean;
};

export const ExpandableReactEchart = ({
  years,
  title,
  subtitle,
  feature,
  option,
  settings,
  theme,
  height,
  onZrClick,
  onClick,
  heightMode = "screen",
  isFiltered,
}: BaseChartVariantProps): JSX.Element => {
  return (
    <ChartCard.Provider years={years} title={title} isFiltered={isFiltered}>
      <ChartCard.Frame>
        <ChartCard.Header subtitle={subtitle}>
          <ChartCard.ResetZoomTool />
          <ChartCard.ExpandTool />
        </ChartCard.Header>
        <ChartCard.Canvas
          height={height}
          heightMode={heightMode}
          feature={feature}
          option={option}
          settings={settings}
          theme={theme}
          onZrClick={onZrClick}
          onClick={onClick}
        />
        <ChartCard.Footer />
      </ChartCard.Frame>
    </ChartCard.Provider>
  );
};

export const StaticReactEchart = ({
  years,
  title,
  subtitle,
  feature,
  option,
  settings,
  theme,
  height,
  onZrClick,
  onClick,
  heightMode = "fixed",
  isFiltered,
}: BaseChartVariantProps): JSX.Element => {
  return (
    <ChartCard.Provider years={years} title={title} isFiltered={isFiltered}>
      <ChartCard.Frame>
        <ChartCard.Header subtitle={subtitle}>
          <ChartCard.ResetZoomTool />
        </ChartCard.Header>
        <ChartCard.Canvas
          height={height}
          heightMode={heightMode}
          feature={feature}
          option={option}
          settings={settings}
          theme={theme}
          onZrClick={onZrClick}
          onClick={onClick}
        />
        <ChartCard.Footer />
      </ChartCard.Frame>
    </ChartCard.Provider>
  );
};

export const BareReactEchart = ({
  years,
  feature,
  option,
  settings,
  theme,
  height,
  onZrClick,
  onClick,
}: Omit<
  BaseChartVariantProps,
  "title" | "subtitle" | "heightMode" | "isFiltered"
>): JSX.Element => {
  return (
    <ChartCard.Provider years={years}>
      <ChartCard.Frame>
        <ChartCard.Canvas
          height={height}
          heightMode="fixed"
          feature={feature}
          option={option}
          settings={settings}
          theme={theme}
          onZrClick={onZrClick}
          onClick={onClick}
        />
      </ChartCard.Frame>
    </ChartCard.Provider>
  );
};
