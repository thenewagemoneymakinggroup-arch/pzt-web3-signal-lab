import { useEffect, useState } from "react";

export type SortKey = "status" | "market" | "size" | "created_at" | "pnl";
export type SortDir = "asc" | "desc";
export type StatusFilter = "all" | "open" | "closed";

export type PositionsViewPrefs = {
  sortKey: SortKey;
  sortDir: SortDir;
  statusFilter: StatusFilter;
  search: string;
  selectedId: string | null;
  scrollY: number;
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
};

function parse(raw: string | null): PositionsViewPrefs {
  if (!raw) return DEFAULT_PREFS;
  try {
    const value = JSON.parse(raw) as Partial<PositionsViewPrefs>;
    return {
      sortKey: SORT_KEYS.includes(value.sortKey as SortKey)
        ? (value.sortKey as SortKey)
        : DEFAULT_PREFS.sortKey,
      sortDir: value.sortDir === "asc" ? "asc" : "desc",
      statusFilter: STATUS_FILTERS.includes(value.statusFilter as StatusFilter)
        ? (value.statusFilter as StatusFilter)
        : DEFAULT_PREFS.statusFilter,
      search: typeof value.search === "string" ? value.search.slice(0, 120) : "",
      selectedId: typeof value.selectedId === "string" ? value.selectedId : null,
      scrollY:
        typeof value.scrollY === "number" && Number.isFinite(value.scrollY) && value.scrollY >= 0
          ? value.scrollY
          : 0,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

/**
 * Persists the positions list view (sort column, direction, status filter, search, selected row, scroll offset) to
 * localStorage so it survives reloads and future sessions. Reads happen after
 * hydration to keep SSR markup stable.
 */
export function usePositionsViewPrefs() {
  const [prefs, setPrefs] = useState<PositionsViewPrefs>(DEFAULT_PREFS);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setPrefs(parse(window.localStorage.getItem(STORAGE_KEY)));
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      /* storage unavailable — keep in-memory state */
    }
  }, [hydrated, prefs]);

  return { prefs, setPrefs, hydrated };
}
