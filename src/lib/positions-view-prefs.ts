import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from "react";
import {
  COLUMN_IDS,
  DEFAULT_HIDDEN_COLUMNS,
  isColumnId,
  orderColumns,
  type ColumnId,
} from "@/lib/positions-columns";

export type SortKey = "status" | "market" | "size" | "created_at" | "pnl";
export type SortDir = "asc" | "desc";
export type StatusFilter = "all" | "open" | "closed";
export type Density = "comfortable" | "compact";
/** Ordering applied to the saved views list inside the Views menu. */
export type ViewSort = "manual" | "name" | "recent";

export type ReportTimeframe = "24h" | "7d" | "30d" | "90d";
export type ReportChart = "line" | "area" | "bars";
export type ReportMetric = "pnl" | "exposure" | "volume";

/** Report page settings captured inside a saved view. */
export type ReportSettings = {
  timeframe: ReportTimeframe;
  chart: ReportChart;
  metric: ReportMetric;
};

export const DEFAULT_REPORT: ReportSettings = {
  timeframe: "30d",
  chart: "line",
  metric: "pnl",
};

const TIMEFRAMES: ReportTimeframe[] = ["24h", "7d", "30d", "90d"];
const CHARTS: ReportChart[] = ["line", "area", "bars"];
const METRICS: ReportMetric[] = ["pnl", "exposure", "volume"];

/** Reads report settings out of unknown stored data, falling back to defaults. */
export function parseReportSettings(value: unknown): ReportSettings {
  const raw = (typeof value === "object" && value !== null ? value : {}) as Record<string, unknown>;
  return {
    timeframe: TIMEFRAMES.includes(raw["timeframe"] as ReportTimeframe)
      ? (raw["timeframe"] as ReportTimeframe)
      : DEFAULT_REPORT.timeframe,
    chart: CHARTS.includes(raw["chart"] as ReportChart)
      ? (raw["chart"] as ReportChart)
      : DEFAULT_REPORT.chart,
    metric: METRICS.includes(raw["metric"] as ReportMetric)
      ? (raw["metric"] as ReportMetric)
      : DEFAULT_REPORT.metric,
  };
}

export type DefiNetwork =
  | "all"
  | "Solana"
  | "BNB Smart Chain"
  | "Base"
  | "Arbitrum"
  | "Sui"
  | "Polygon";
export type DefiPoolType = "all" | "AMM" | "CLMM" | "DLMM" | "Stablecoin";
export type DefiSort = "liquidity" | "volume" | "fees" | "age";
export type DefiTimeframe = "24h" | "7d" | "30d";

/** Discover → DeFi settings captured inside a saved view. */
export type DefiSettings = {
  network: DefiNetwork;
  poolType: DefiPoolType;
  sort: DefiSort;
  timeframe: DefiTimeframe;
  search: string;
};

export const DEFAULT_DEFI: DefiSettings = {
  network: "all",
  poolType: "all",
  sort: "liquidity",
  timeframe: "7d",
  search: "",
};

const DEFI_NETWORKS: DefiNetwork[] = [
  "all",
  "Solana",
  "BNB Smart Chain",
  "Base",
  "Arbitrum",
  "Sui",
  "Polygon",
];
const DEFI_POOL_TYPES: DefiPoolType[] = ["all", "AMM", "CLMM", "DLMM", "Stablecoin"];
const DEFI_SORTS: DefiSort[] = ["liquidity", "volume", "fees", "age"];
const DEFI_TIMEFRAMES: DefiTimeframe[] = ["24h", "7d", "30d"];

/** Reads DeFi settings out of unknown stored data, falling back to defaults. */
export function parseDefiSettings(value: unknown): DefiSettings {
  const raw = (typeof value === "object" && value !== null ? value : {}) as Record<string, unknown>;
  return {
    network: DEFI_NETWORKS.includes(raw["network"] as DefiNetwork)
      ? (raw["network"] as DefiNetwork)
      : DEFAULT_DEFI.network,
    poolType: DEFI_POOL_TYPES.includes(raw["poolType"] as DefiPoolType)
      ? (raw["poolType"] as DefiPoolType)
      : DEFAULT_DEFI.poolType,
    sort: DEFI_SORTS.includes(raw["sort"] as DefiSort)
      ? (raw["sort"] as DefiSort)
      : DEFAULT_DEFI.sort,
    timeframe: DEFI_TIMEFRAMES.includes(raw["timeframe"] as DefiTimeframe)
      ? (raw["timeframe"] as DefiTimeframe)
      : DEFAULT_DEFI.timeframe,
    search: typeof raw["search"] === "string" ? (raw["search"] as string).slice(0, 120) : "",
  };
}

/** A named snapshot of filters, sort order, and visible columns. */
export type SavedView = {
  id: string;
  name: string;
  /** Optional free-text note describing what the view is for. */
  description: string;
  sortKey: SortKey;
  sortDir: SortDir;
  statusFilter: StatusFilter;
  search: string;
  hiddenColumns: ColumnId[];
  columnOrder: ColumnId[];
  /** Pinned (favourite) views are always listed first in the Views menu. */
  pinned: boolean;
  /** Epoch ms of the last time this view was applied, used by the "last applied" ordering. */
  lastAppliedAt: number | null;
  /** Report page settings (timeframe, chart type, metric) captured by this view. */
  report: ReportSettings;
  /** Discover → DeFi settings (network, pool type, sort, timeframe, search) captured by this view. */
  defi: DefiSettings;
};

export type PositionsViewPrefs = {
  sortKey: SortKey;
  sortDir: SortDir;
  statusFilter: StatusFilter;
  search: string;
  selectedId: string | null;
  scrollY: number;
  hiddenColumns: ColumnId[];
  columnOrder: ColumnId[];
  density: Density;
  savedViews: SavedView[];
  activeViewId: string | null;
  /** Ordering of the saved views list (pinned views stay on top regardless). */
  viewSort: ViewSort;
  /** Name of the most recently applied saved view, kept so it can be highlighted after a reload. */
  lastAppliedViewName: string | null;
  /** Search query typed into the Views menu; persisted across sessions. */
  viewSearch: string;
  /** Id of the saved view highlighted last time the Views menu was open. */
  viewHighlightId: string | null;
  /** Scroll offset of the Views menu results list. */
  viewScrollTop: number;
};



const STORAGE_KEY = "pzt.positions.view";

const SORT_KEYS: SortKey[] = ["status", "market", "size", "created_at", "pnl"];
const STATUS_FILTERS: StatusFilter[] = ["all", "open", "closed"];

export const DEFAULT_PREFS: PositionsViewPrefs = {
  sortKey: "created_at",
  sortDir: "desc",
  statusFilter: "all",
  search: "",
  selectedId: null,
  scrollY: 0,
  hiddenColumns: DEFAULT_HIDDEN_COLUMNS,
  columnOrder: COLUMN_IDS,
  density: "comfortable",
  savedViews: [],
  activeViewId: null,
  viewSort: "manual",
  lastAppliedViewName: null,
  viewSearch: "",
  viewHighlightId: null,
  viewScrollTop: 0,


};

function sortKeyOf(value: unknown, fallback: SortKey): SortKey {
  return SORT_KEYS.includes(value as SortKey) ? (value as SortKey) : fallback;
}

function statusOf(value: unknown, fallback: StatusFilter): StatusFilter {
  return STATUS_FILTERS.includes(value as StatusFilter) ? (value as StatusFilter) : fallback;
}

function columnsOf(value: unknown, fallback: ColumnId[]): ColumnId[] {
  return Array.isArray(value) ? (value.filter(isColumnId) as ColumnId[]) : fallback;
}

export function parseSavedViews(value: unknown): SavedView[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null)
    .filter((item) => typeof item["id"] === "string" && typeof item["name"] === "string")
    .slice(0, 25)
    .map((item) => ({
      id: item["id"] as string,
      name: (item["name"] as string).slice(0, 60),
      description:
        typeof item["description"] === "string" ? (item["description"] as string).slice(0, 240) : "",
      sortKey: sortKeyOf(item["sortKey"], DEFAULT_PREFS.sortKey),
      sortDir: item["sortDir"] === "asc" ? "asc" : "desc",
      statusFilter: statusOf(item["statusFilter"], "all"),
      search: typeof item["search"] === "string" ? (item["search"] as string).slice(0, 120) : "",
      hiddenColumns: columnsOf(item["hiddenColumns"], DEFAULT_HIDDEN_COLUMNS),
      columnOrder: orderColumns(columnsOf(item["columnOrder"], COLUMN_IDS)),
      pinned: item["pinned"] === true,
      lastAppliedAt:
        typeof item["lastAppliedAt"] === "number" && Number.isFinite(item["lastAppliedAt"])
          ? (item["lastAppliedAt"] as number)
          : null,
      report: parseReportSettings(item["report"]),
      defi: parseDefiSettings(item["defi"]),
    }));

}

function parse(raw: string | null): PositionsViewPrefs {
  if (!raw) return DEFAULT_PREFS;
  try {
    const value = JSON.parse(raw) as Partial<PositionsViewPrefs>;
    return {
      sortKey: sortKeyOf(value.sortKey, DEFAULT_PREFS.sortKey),
      sortDir: value.sortDir === "asc" ? "asc" : "desc",
      statusFilter: statusOf(value.statusFilter, DEFAULT_PREFS.statusFilter),
      search: typeof value.search === "string" ? value.search.slice(0, 120) : "",
      selectedId: typeof value.selectedId === "string" ? value.selectedId : null,
      scrollY:
        typeof value.scrollY === "number" && Number.isFinite(value.scrollY) && value.scrollY >= 0
          ? value.scrollY
          : 0,
      hiddenColumns: columnsOf(value.hiddenColumns, DEFAULT_HIDDEN_COLUMNS),
      columnOrder: orderColumns(columnsOf(value.columnOrder, COLUMN_IDS)),
      density: value.density === "compact" ? "compact" : "comfortable",
      savedViews: parseSavedViews(value.savedViews),
      activeViewId: typeof value.activeViewId === "string" ? value.activeViewId : null,
      viewSort:
        value.viewSort === "name" || value.viewSort === "recent" ? value.viewSort : "manual",

      lastAppliedViewName:
        typeof value.lastAppliedViewName === "string"
          ? value.lastAppliedViewName.slice(0, 60)
          : null,
      viewSearch: typeof value.viewSearch === "string" ? value.viewSearch.slice(0, 120) : "",
      viewHighlightId: typeof value.viewHighlightId === "string" ? value.viewHighlightId : null,
      viewScrollTop:
        typeof value.viewScrollTop === "number" &&
        Number.isFinite(value.viewScrollTop) &&
        value.viewScrollTop >= 0
          ? value.viewScrollTop
          : 0,
    };

  } catch {
    return DEFAULT_PREFS;
  }
}

/**
 * One shared copy of the view settings for the whole app. Every screen and the
 * Views menu read and write the same store, so saving a view on Reports (or any
 * other page) is immediately visible everywhere instead of being overwritten by
 * another component's older copy.
 */
let store: PositionsViewPrefs = DEFAULT_PREFS;
let storeHydrated = false;
const listeners = new Set<() => void>();

function writeStore(next: PositionsViewPrefs) {
  store = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable — keep in-memory state */
  }
  listeners.forEach((listener) => listener());
}

/**
 * Persists the positions list view (sort column, direction, status filter, search, selected row,
 * scroll offset, visible columns, column order, row density, and named saved views) to
 * localStorage so it survives reloads and future sessions. Reads happen after
 * hydration to keep SSR markup stable.
 */
export function usePositionsViewPrefs() {
  const [snapshot, setSnapshot] = useState<PositionsViewPrefs>(store);
  const [hydrated, setHydrated] = useState(storeHydrated);

  useEffect(() => {
    const listener = () => setSnapshot(store);
    listeners.add(listener);
    if (!storeHydrated) {
      store = parse(window.localStorage.getItem(STORAGE_KEY));
      storeHydrated = true;
    }
    setSnapshot(store);
    setHydrated(true);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  const setPrefs = useCallback<Dispatch<SetStateAction<PositionsViewPrefs>>>(
    (update) => {
      writeStore(typeof update === "function" ? update(store) : update);
    },
    [],
  );

  return { prefs: snapshot, setPrefs, hydrated };
}

/** UUID check used when syncing views to the account (the backend id column is a uuid). */
export const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

/** Generates a backend-compatible saved view id. */
export function newViewId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function")
    return crypto.randomUUID();
  // Fallback for environments without crypto.randomUUID (older test runners).
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
