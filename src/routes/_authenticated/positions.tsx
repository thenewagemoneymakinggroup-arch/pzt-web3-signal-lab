import { cn } from "@/lib/utils";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Bookmark,
  ChevronDown,
  ChevronUp,
  Columns3,
  Check,
  Copy,
  Square,
  CheckSquare,
  Download,
  FileDown,
  History,
  Loader2,
  Pencil,
  Pin,
  PinOff,

  RotateCcw,
  Rows3,
  HelpCircle,
  Search,

  Trash2,
  Upload,
  X,


} from "lucide-react";

import { toast } from "sonner";
import { useSavedViewsSync } from "@/lib/saved-views-sync";
import { SavedViewEditDialog } from "@/components/views/SavedViewEditDialog";
import {
  ViewHistoryDialog,
  type HistoryEntry,
} from "@/components/views/ViewHistoryDialog";
import { recordViewApplied } from "@/lib/saved-view-history.functions";
import { DEFAULT_REPORT
  DEFAULT_DEFI,
} from "@/lib/positions-view-prefs";
import { PageContainer } from "@/components/layout/AppShell";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  Panel,
  SectionHeader,
  StatCard,
} from "@/components/common/panels";
import { PositionFormDialog } from "@/components/positions/PositionFormDialog";
import { PositionDetailsPanel } from "@/components/positions/PositionDetailsPanel";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuItem,

  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu";
import {
  DEFAULT_HIDDEN_COLUMNS,
  moveColumn,
  orderColumns,
  POSITION_COLUMNS,
  type ColumnId,
} from "@/lib/positions-columns";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  createPosition,
  deletePosition,
  listPositions,
  setPositionStatus,
  type PositionRow,
} from "@/lib/positions.functions";
import { buildPositionsCsv, downloadCsv } from "@/lib/positions-csv";
import {
  applyImport,
  buildViewsFile,
  downloadJson,
  planImport,
  parseViewsFileStrict,
  summarizeImportConflicts,
  viewsExportFilename,
  VIEWS_FILE_VERSION,
  type ImportProblem,
  type ImportRekey,
} from "@/lib/positions-views-io";
import {
  describeSavedView,
  edgeAnnouncement,
  emptyStateAnnouncement,
  focusTrapNext,
  clampHighlight,
  highlightAnnouncement,
  nextHighlight,
  shouldAnnounce,
  sortSavedViews,
  validateViewName,
  VIEW_SORT_LABELS,
} from "@/lib/positions-views-helpers";
import {
  DEFAULT_PREFS,
  newViewId,
  usePositionsViewPrefs,

  type Density,
  type PositionsViewPrefs,
  type SavedView,
  type SortDir,
  type SortKey,
  type StatusFilter,
  type ViewSort,

} from "@/lib/positions-view-prefs";


export const Route = createFileRoute("/_authenticated/positions")({
  head: () => ({
    meta: [
      { title: "Positions — PZT Web3 Signal Lab" },
      {
        name: "description",
        content:
          "Track your own open and closed positions across chains, with exposure and unrealised P/L totals.",
      },
      { property: "og:title", content: "Positions — PZT Web3 Signal Lab" },
      {
        property: "og:description",
        content: "Your private multi-chain position ledger in the PZT Web3 Signal Lab.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PositionsPage,
});

const money = (value: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 })
    .format(value);

const shortDate = (value: string) =>
  new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(
    new Date(value),
  );

function pnl(row: PositionRow) {
  if (row.current_price == null) return null;
  const delta = (row.current_price - row.entry_price) * row.size;
  return row.side === "short" ? -delta : delta;
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? `${fallback}: ${error.message}` : `${fallback}.`;
}

const SORT_COLUMNS: { key: SortKey; label: string; numeric?: boolean }[] = [
  { key: "market", label: "Symbol" },
  { key: "size", label: "Size", numeric: true },
  { key: "pnl", label: "P/L", numeric: true },
  { key: "created_at", label: "Opened" },
  { key: "status", label: "Status" },
];

const DIR_LABEL: Record<SortKey, { asc: string; desc: string }> = {
  market: { asc: "A → Z", desc: "Z → A" },
  status: { asc: "Closed first", desc: "Open first" },
  size: { asc: "Smallest first", desc: "Largest first" },
  created_at: { asc: "Oldest first", desc: "Newest first" },
  pnl: { asc: "Lowest first", desc: "Highest first" },
};

function compareRows(a: PositionRow, b: PositionRow, key: SortKey) {
  switch (key) {
    case "market":
      return a.market.localeCompare(b.market);
    case "status":
      return a.status.localeCompare(b.status);
    case "size":
      return a.size - b.size;
    case "created_at":
      return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
    case "pnl": {
      const av = pnl(a);
      const bv = pnl(b);
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      return av - bv;
    }
  }
}

type ConfirmKind = "close" | "reopen" | "delete";

type ConfirmRequest = { kind: ConfirmKind; id: string; market: string };

const CONFIRM_COPY: Record<
  ConfirmKind,
  { title: string; body: (market: string) => string; action: string; destructive?: boolean }
> = {
  close: {
    title: "Close this position?",
    body: (market) => `${market} will be marked as closed. You can reopen it later.`,
    action: "Close position",
  },
  reopen: {
    title: "Reopen this position?",
    body: (market) => `${market} will move back to your open positions and count towards exposure.`,
    action: "Reopen position",
  },
  delete: {
    title: "Delete this position?",
    body: (market) => `${market} will be permanently removed from your ledger. This cannot be undone.`,
    action: "Delete position",
    destructive: true,
  },
};

function PositionsPage() {
  const fetchPositions = useServerFn(listPositions);
  const queryClient = useQueryClient();

  const { prefs, setPrefs, hydrated } = usePositionsViewPrefs();
  // Mirror saved views (and which one is applied) to the signed-in account so
  // they come back when the app is closed and reopened, on any device.
  useSavedViewsSync(prefs, setPrefs, hydrated);
  const recordApplied = useServerFn(recordViewApplied);
  // View history side panel.
  const [historyOpen, setHistoryOpen] = useState(false);
  // Saved view opened in the edit modal (name, description and filters).
  const [editingViewDetails, setEditingViewDetails] = useState<SavedView | null>(null);
  const { sortKey, sortDir, statusFilter } = prefs;
  const search = prefs.search;
  const setSearch = (value: string) =>
    setPrefs((prev) => ({ ...prev, search: value, activeViewId: null }));

  const selectedId = prefs.selectedId;
  const setSelectedId = (value: string | null) =>
    setPrefs((prev) => ({ ...prev, selectedId: value }));
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [sortAnnouncement, setSortAnnouncement] = useState("");
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [exporting, setExporting] = useState(false);
  const [undoHint, setUndoHint] = useState("");
  const undoRef = useRef<(() => void) | null>(null);
  const exportCsvRef = useRef<(() => Promise<void>) | null>(null);
  const restoredScrollRef = useRef(false);
  const exportButtonRef = useRef<HTMLButtonElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [statusMessage, setStatusMessageRaw] = useState("");
  const lastStatusRef = useRef<{ text: string; at: number }>({ text: "", at: 0 });
  /**
   * Announces a message in the aria-live region, de-duplicating identical
   * messages fired within the same user action (e.g. an apply handler that also
   * runs a highlight/undo announcement) so screen readers never repeat them.
   */
  const setStatusMessage = useCallback((text: string) => {
    const now = Date.now();
    if (!shouldAnnounce(text, lastStatusRef.current, now)) return;
    lastStatusRef.current = { text, at: now };
    setStatusMessageRaw(text);
  }, []);
  const renameReturnIdRef = useRef<string | null>(null);
  const [isDesktop, setIsDesktop] = useState(false);
  const detailsRef = useRef<HTMLDivElement>(null);
  const userSelectedRef = useRef(false);
  const [savingView, setSavingView] = useState(false);
  const [viewName, setViewName] = useState("");
  const [renamingViewId, setRenamingViewId] = useState<string | null>(null);
  const [viewNameError, setViewNameError] = useState("");
  const columnFocusRef = useRef<string | null>(null);
  const [viewsOpen, setViewsOpen] = useState(false);
  const viewsTriggerRef = useRef<HTMLButtonElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);
  const applyViewRef = useRef<((id: string) => void) | null>(null);
  const savedViewsRef = useRef<SavedView[]>([]);
  const viewSearchRef = useRef<HTMLInputElement>(null);
  const viewsListRef = useRef<HTMLUListElement>(null);
  /** Clear-filter button rendered in the "no matches" empty state (Alt + C). */
  const viewsEmptyClearRef = useRef<HTMLButtonElement>(null);
  /** True while a reopened Views menu is restoring its persisted scroll offset. */
  const restoringViewsScrollRef = useRef(false);
  /**
   * Set when the highlight moved via Ctrl/Cmd+Home or Ctrl/Cmd+End. It forces the
   * scroll-into-view effect to win over scroll restoration (so the jump survives a
   * re-render caused by the search filter) and makes reopening the menu return DOM
   * focus to that saved view row instead of the search box.
   */
  const viewJumpRef = useRef<"first" | "last" | null>(null);
  const focusRowOnOpenRef = useRef(false);

  const focusViewSearchRef = useRef<(() => void) | null>(null);
  const restoredViewsMenuRef = useRef(false);
  const viewsContentRef = useRef<HTMLDivElement>(null);
  const [viewHighlight, setViewHighlight] = useState(0);
  const [viewHighlightActive, setViewHighlightActive] = useState(false);
  const [viewHelpOpen, setViewHelpOpen] = useState(false);
  const [pendingDeleteViewId, setPendingDeleteViewId] = useState<string | null>(null);
  const [viewsError, setViewsError] = useState("");
  const [cycleIndex, setCycleIndex] = useState<number | null>(null);
  const cycleRef = useRef<number | null>(null);

  const [pendingImport, setPendingImport] = useState<{
    fileName: string;
    views: SavedView[];
    added: number;
    replaced: number;
    problems: ImportProblem[];
    warnings: string[];
    rekeyed: ImportRekey[];
    schemaVersion: number;
  } | null>(null);
  const [viewsDropActive, setViewsDropActive] = useState(false);
  /** Inline rename state for a saved view row inside the Views menu. */
  const [inlineRenameId, setInlineRenameId] = useState<string | null>(null);
  const [inlineRenameValue, setInlineRenameValue] = useState("");
  const inlineRenameRef = useRef<HTMLInputElement>(null);
  /** Inline validation error shown under the inline rename field. */
  const [inlineRenameError, setInlineRenameError] = useState<string | null>(null);
  /** Ids of saved views ticked for bulk actions. */
  const [selectedViewIds, setSelectedViewIds] = useState<string[]>([]);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  /** Live scroll offset of the saved views list, used to window (virtualize) rows. */
  const [viewsScrollY, setViewsScrollY] = useState(0);


  const setStatusFilter = (value: StatusFilter) =>
    setPrefs((prev) => ({ ...prev, statusFilter: value, activeViewId: null }));

  const hiddenColumns = prefs.hiddenColumns;
  const shows = (id: ColumnId) => !hiddenColumns.includes(id);
  const toggleColumn = (id: ColumnId, visible: boolean) =>
    setPrefs((prev) => ({
      ...prev,
      activeViewId: null,
      hiddenColumns: visible
        ? prev.hiddenColumns.filter((c) => c !== id)
        : [...prev.hiddenColumns.filter((c) => c !== id), id],
    }));
  const resetColumns = () => {
    setPrefs((prev) => ({
      ...prev,
      hiddenColumns: DEFAULT_HIDDEN_COLUMNS,
      columnOrder: orderColumns([]),
      activeViewId: null,
    }));
    setStatusMessage("Columns reset to defaults. Visible fields and order changed.");
  };

  /** Restores every layout preference: filters, search, sort, columns, order, and density. */
  const resetLayout = () => {
    const snapshot = {
      sortKey: prefs.sortKey,
      sortDir: prefs.sortDir,
      statusFilter: prefs.statusFilter,
      search: prefs.search,
      hiddenColumns: prefs.hiddenColumns,
      columnOrder: orderColumns(prefs.columnOrder),
      density: prefs.density,
      activeViewId: prefs.activeViewId,
    };
    setPrefs((prev) => ({
      ...prev,
      sortKey: DEFAULT_PREFS.sortKey,
      sortDir: DEFAULT_PREFS.sortDir,
      statusFilter: DEFAULT_PREFS.statusFilter,
      search: DEFAULT_PREFS.search,
      hiddenColumns: DEFAULT_HIDDEN_COLUMNS,
      columnOrder: orderColumns([]),
      density: DEFAULT_PREFS.density,
      activeViewId: null,
    }));
    const restore = () => {
      setPrefs((prev) => ({ ...prev, ...snapshot }));
      setStatusMessage("Layout reset undone. Your previous filters, columns, and density are back.");
      toast.success("Layout reset undone");
    };
    setStatusMessage(
      "Table reset to defaults. Filters, sort order, visible columns, column order, and row density restored. Undo is available.",
    );
    registerUndo("Table layout reset to defaults.", restore);
    toast.success("Table layout reset to defaults", {
      description: "Press Control or Command plus Z to undo.",
      action: {
        label: "Undo",
        onClick: () => {
          undoRef.current = null;
          restore();
        },
      },
    });
  };


  const columnOrder = orderColumns(prefs.columnOrder);
  const nudgeColumn = (id: ColumnId, delta: -1 | 1) => {
    const order = orderColumns(prefs.columnOrder);
    const index = order.indexOf(id);
    if ((delta === -1 && index <= 0) || (delta === 1 && index === order.length - 1)) return;
    columnFocusRef.current = `${id}:${delta}`;

    setPrefs((prev) => ({
      ...prev,
      columnOrder: moveColumn(orderColumns(prev.columnOrder), id, delta),
      activeViewId: null,
    }));
    const next = moveColumn(columnOrder, id, delta);
    setStatusMessage(
      `${labelOf(id)} column moved to position ${next.indexOf(id) + 1} of ${next.length}.`,
    );
  };

  // Keeps keyboard focus on the reorder control the user just activated, even after the
  // column row changes position inside the menu.
  useEffect(() => {
    const token = columnFocusRef.current;
    if (!token) return;
    columnFocusRef.current = null;
    const frame = requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>(`[data-col-move="${token}"]`);
      if (el && !el.hasAttribute("data-disabled") && !(el as HTMLButtonElement).disabled) el.focus();
      else document.querySelector<HTMLElement>(`[data-col-move="${token.split(":")[0]}:${token.endsWith("-1") ? 1 : -1}"]`)?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [prefs.columnOrder]);



  const density = prefs.density;
  const setDensity = (value: Density) => {
    setPrefs((prev) => ({ ...prev, density: value }));
    setStatusMessage(`Row density set to ${value === "compact" ? "compact" : "comfortable"}.`);
  };
  const cellPad = density === "compact" ? "py-1.5" : "py-3";

  const savedViews = prefs.savedViews;
  const activeViewId = prefs.activeViewId;
  const lastAppliedViewName = prefs.lastAppliedViewName;
  // Name announced on the Views trigger (and by its aria-label) for the saved
  // view that is currently applied.
  const appliedViewLabel =
    savedViews.find((v) => v.id === activeViewId)?.name ?? lastAppliedViewName ?? null;
  const viewSort = prefs.viewSort;
  const viewSearch = prefs.viewSearch;
  /** Views menu search query, persisted across reloads and sessions. */
  const setViewSearch = (value: string) =>
    setPrefs((prev) => ({ ...prev, viewSearch: value.slice(0, 120) }));
  const visibleViews = sortSavedViews(
    savedViews.filter((view) =>
      view.name.toLowerCase().includes(viewSearch.trim().toLowerCase()),
    ),
    viewSort,
  );
  const highlightedView = viewHighlightActive ? visibleViews[viewHighlight] : undefined;

  // Virtualized window for the saved-views list: large libraries only render the
  // rows near the viewport, plus the highlighted row so roving focus, Alt+1–9
  // shortcuts, and focus restoration always find a live DOM node.
  const VIEW_ROW_HEIGHT = 44;
  const VIEW_VIRTUAL_THRESHOLD = 24;
  const viewsVirtualized = visibleViews.length > VIEW_VIRTUAL_THRESHOLD;
  const viewWindow = (() => {
    if (!viewsVirtualized) return { start: 0, end: visibleViews.length };
    const perScreen = Math.ceil(256 / VIEW_ROW_HEIGHT) + 6;
    let start = Math.max(0, Math.floor(viewsScrollY / VIEW_ROW_HEIGHT) - 3);
    let end = Math.min(visibleViews.length, start + perScreen);
    const keep = [
      viewHighlightActive ? viewHighlight : -1,
      cycleIndex ?? -1,
      inlineRenameId ? visibleViews.findIndex((v) => v.id === inlineRenameId) : -1,
    ].filter((i) => i >= 0);
    keep.forEach((index) => {
      if (index < start) start = index;
      if (index >= end) end = index + 1;
    });
    return { start, end };
  })();
  const windowedViews = visibleViews.slice(viewWindow.start, viewWindow.end);

  // Keep the highlighted saved view scrolled into view while navigating with
  // Up/Down/PageUp/PageDown/Home/End, including when its row is outside the
  // virtualized window. A Ctrl+Home / Ctrl+End jump is sticky: it re-applies after
  // the list re-renders (for example when the search filter changes the matches).
  useEffect(() => {
    if (!viewsOpen || !viewHighlightActive) return;
    const list = viewsListRef.current;
    if (!list) return;
    const jump = viewJumpRef.current;
    if (jump) {
      // A jump always wins over scroll restoration.
      restoringViewsScrollRef.current = false;
      list.scrollTop = jump === "first" ? 0 : Math.max(0, list.scrollHeight - list.clientHeight);
      const jumped = document.getElementById(
        `view-option-${visibleViews[viewHighlight]?.id ?? ""}`,
      );
      jumped?.scrollIntoView({ block: "nearest" });
      viewJumpRef.current = null;
      return;
    }
    // While restoring a reopened menu the persisted scroll offset wins.
    if (restoringViewsScrollRef.current) return;
    const option = document.getElementById(
      `view-option-${visibleViews[viewHighlight]?.id ?? ""}`,
    );
    if (option) {
      option.scrollIntoView({ block: "nearest" });
      return;
    }
    // Row not rendered yet (virtualized): scroll by measured row height.
    const top = viewHighlight * VIEW_ROW_HEIGHT;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (top + VIEW_ROW_HEIGHT > list.scrollTop + list.clientHeight)
      list.scrollTop = top + VIEW_ROW_HEIGHT - list.clientHeight;
  }, [viewsOpen, viewHighlight, viewHighlightActive, visibleViews, VIEW_ROW_HEIGHT]);

  // Keep the highlighted index inside range when the search filter shrinks the
  // matches, and re-assert a pending Ctrl+Home / Ctrl+End jump against the new list.
  useEffect(() => {
    if (!viewsOpen || !viewHighlightActive) return;
    if (visibleViews.length === 0) return;
    const clamped = clampHighlight(viewHighlight, visibleViews.length);
    const target = viewJumpRef.current
      ? viewJumpRef.current === "first"
        ? 0
        : visibleViews.length - 1
      : clamped;
    if (target !== viewHighlight) setViewHighlight(target);
  }, [viewsOpen, viewHighlightActive, viewHighlight, visibleViews.length]);

  // Announce when the filtered list empties out and when matches come back, so the
  // screen reader hears the state change once (window shifts stay silent).
  const lastEmptyRef = useRef<boolean | null>(null);
  useEffect(() => {
    if (!viewsOpen || savedViews.length === 0) {
      lastEmptyRef.current = null;
      return;
    }
    const empty = visibleViews.length === 0;
    if (lastEmptyRef.current === empty) return;
    const first = lastEmptyRef.current === null;
    lastEmptyRef.current = empty;
    if (first) return;
    highlightMovedRef.current = true;
    setStatusMessage(
      emptyStateAnnouncement(empty, visibleViews.length, savedViews.length, viewSearch),
    );
  }, [viewsOpen, visibleViews.length, savedViews.length, viewSearch, setStatusMessage]);


  // Announce the highlighted saved view whenever the highlighted index actually
  // changes (Up/Down/Home/End, Alt+1–9), debounced so fast key repeats only
  // speak the row you land on.
  const lastHighlightRef = useRef(-1);
  const highlightMovedRef = useRef(false);
  // Set when the highlight moved because of a mouse hover: pointer users see the
  // row under the cursor, so we must not fire a "Saved view X of Y" message that
  // would duplicate what keyboard navigation already announces.
  const hoverHighlightRef = useRef(false);
  useEffect(() => {
    if (!viewsOpen || !viewHighlightActive) {
      lastHighlightRef.current = -1;
      return;
    }
    if (lastHighlightRef.current === viewHighlight) return;
    lastHighlightRef.current = viewHighlight;
    highlightMovedRef.current = true;
    if (hoverHighlightRef.current) {
      // Hover-driven highlight: stay silent (and keep the window-shift
      // announcement suppressed) so hovering never doubles up announcements.
      hoverHighlightRef.current = false;
      return;
    }
    const view = visibleViews[viewHighlight];
    if (!view) return;
    const timer = window.setTimeout(() => {
      setStatusMessage(
        highlightAnnouncement(viewHighlight, visibleViews.length, view.name),
      );
      highlightMovedRef.current = false;
    }, 120);
    return () => window.clearTimeout(timer);
  }, [viewsOpen, viewHighlightActive, viewHighlight, visibleViews, setStatusMessage]);

  // Announce the visible window of the virtualized list so screen readers keep
  // context ("showing 12 to 24 of 60") — but stay silent when the window shifted
  // only because the highlight moved; that announcement wins.
  const lastWindowRef = useRef("");
  useEffect(() => {
    if (!viewsOpen || !viewsVirtualized) return;
    const key = `${viewWindow.start}-${viewWindow.end}-${visibleViews.length}`;
    if (lastWindowRef.current === key) return;
    lastWindowRef.current = key;
    if (highlightMovedRef.current) return;
    setStatusMessage(
      `Showing saved views ${viewWindow.start + 1} to ${viewWindow.end} of ${visibleViews.length} in the list.`,
    );
  }, [
    viewsOpen,
    viewsVirtualized,
    viewWindow.start,
    viewWindow.end,
    visibleViews.length,
    setStatusMessage,
  ]);

  /** Changes the saved-views ordering and announces the choice. */
  const changeViewSort = (value: ViewSort) => {
    setPrefs((prev) => ({ ...prev, viewSort: value }));
    setViewHighlight(0);
    setViewHighlightActive(false);
    setStatusMessage(
      `Saved views sorted by ${VIEW_SORT_LABELS[value]}. Pinned views stay at the top of the list.`,
    );
  };

  /** Pins or unpins a saved view; pinned views are listed first and the state persists. */
  const toggleViewPin = (id: string) => {
    const view = savedViews.find((v) => v.id === id);
    if (!view) return;
    setPrefs((prev) => ({
      ...prev,
      savedViews: prev.savedViews.map((v) => (v.id === id ? { ...v, pinned: !v.pinned } : v)),
    }));
    setStatusMessage(
      view.pinned
        ? `Saved view “${view.name}” unpinned. It returns to the ${VIEW_SORT_LABELS[viewSort]} ordering.`
        : `Saved view “${view.name}” pinned. It now appears at the top of the Views menu.`,
    );
  };


  const snapshotOfCurrent = () => ({
    sortKey: prefs.sortKey,
    sortDir: prefs.sortDir,
    statusFilter: prefs.statusFilter,
    search: prefs.search,
    hiddenColumns: prefs.hiddenColumns,
    columnOrder: orderColumns(prefs.columnOrder),
  });

  const uniqueName = (name: string, views: SavedView[]) => {
    let candidate = name;
    let n = 2;
    while (views.some((v) => v.name === candidate)) candidate = `${name} (${n++})`.slice(0, 60);
    return candidate;
  };

  const saveCurrentView = () => {
    const target = renamingViewId ? savedViews.find((v) => v.id === renamingViewId) : undefined;
    const check = validateViewName(viewName, savedViews, renamingViewId);
    if (!check.ok) {
      setViewNameError(check.error);
      setStatusMessage(check.error);
      return;
    }
    const name = check.name;

    if (renamingViewId) {
      const before = savedViews;
      setPrefs((prev) => ({
        ...prev,
        savedViews: prev.savedViews.map((v) => (v.id === renamingViewId ? { ...v, name } : v)),
        lastAppliedViewName:
          prev.lastAppliedViewName === target?.name ? name : prev.lastAppliedViewName,
      }));
      setSavingView(false);
      setRenamingViewId(null);
      setViewName("");
      setViewNameError("");
      // Keep the renamed view highlighted under its new name.
      setViewSearch("");
      setViewHighlight(Math.max(0, savedViews.findIndex((v) => v.id === renamingViewId)));
      setViewHighlightActive(true);
      setStatusMessage(
        `View “${target?.name ?? name}” renamed to “${name}”. It stays highlighted in the Views menu. Undo is available.`,
      );
      offerViewUndo(
        `Renamed view to “${name}”`,
        `View rename undone. “${name}” is called “${target?.name ?? name}” again.`,
        {
          savedViews: before,
          lastAppliedViewName: prefs.lastAppliedViewName,
        },
      );
      return;
    }
    setViewNameError("");


    const id = newViewId();
    const view: SavedView = {
      id,
      name,
      description: "",
      report: prefs.savedViews.find((v) => v.id === prefs.activeViewId)?.report ?? DEFAULT_REPORT,
      defi: prefs.savedViews.find((v) => v.id === prefs.activeViewId)?.defi ?? DEFAULT_DEFI,
      ...snapshotOfCurrent(),
      pinned: false,
      lastAppliedAt: null,
    };
    setPrefs((prev) => ({
      ...prev,
      savedViews: [...prev.savedViews.filter((v) => v.name !== name), view].slice(-25),
      activeViewId: id,
    }));
    setSavingView(false);
    setViewName("");
    setStatusMessage(`View “${name}” saved.`);
    toast.success(`Saved view “${name}”`);
  };

  const startRenameView = (id: string) => {
    const view = savedViews.find((v) => v.id === id);
    if (!view) return;
    renameReturnIdRef.current = id;
    setRenamingViewId(id);
    setViewName(view.name);
    setViewNameError("");
    setSavingView(true);
    setStatusMessage(
      `Rename dialog open for saved view “${view.name}”. Type a new name, then confirm with Rename view or cancel to keep the current name. Focus stays inside the dialog until you confirm or cancel.`,
    );
  };

  /**
   * Returns focus after the rename dialog closes: to the saved view row it was
   * opened from when the Views menu is still open, otherwise to the Views button.
   */
  const restoreRenameFocus = () => {
    const id = renameReturnIdRef.current;
    renameReturnIdRef.current = null;
    requestAnimationFrame(() => {
      const option = id
        ? document.getElementById(`view-option-${id}`)
        : null;
      if (option) option.focus();
      else viewsTriggerRef.current?.focus();
    });
  };

  /**
   * Registers an undo for a saved-view action: restores the captured slice of preferences,
   * announces the reversal, and returns focus to the Views button.
   */
  const offerViewUndo = (
    toastTitle: string,
    undoneMessage: string,
    snapshot: Partial<PositionsViewPrefs>,
    afterRestore?: () => void,
    actionLabel = "Undo",
    /** When the caller handles its own focus + announcement (e.g. bulk restore). */
    ownsFocus = false,
  ) => {
    const restore = () => {
      setPrefs((prev) => ({ ...prev, ...snapshot }));
      toast.success("Change undone");
      if (ownsFocus) {
        afterRestore?.();
        return;
      }
      afterRestore?.();
      setStatusMessage(`${undoneMessage} Focus returned to the Views button.`);
      requestAnimationFrame(() => viewsTriggerRef.current?.focus());
    };
    registerUndo(`${toastTitle}.`, restore);
    toast.success(toastTitle, {
      description: "Press Control or Command plus Z to undo.",
      duration: 10_000,
      action: {
        label: actionLabel,
        onClick: () => {
          undoRef.current = null;
          restore();
        },
      },
    });
  };

  const duplicateView = (id: string) => {
    const view = savedViews.find((v) => v.id === id);
    if (!view) return;
    const name = uniqueName(`${view.name} copy`.slice(0, 60), savedViews);
    const copy: SavedView = { ...view, id: newViewId(), name };
    const before = savedViews;
    setPrefs((prev) => ({ ...prev, savedViews: [...prev.savedViews, copy].slice(-25) }));
    setStatusMessage(
      `View “${view.name}” duplicated as “${name}”. Undo is available.`,
    );
    offerViewUndo(`Duplicated as “${name}”`, `Duplicate “${name}” removed.`, {
      savedViews: before,
    });
  };

  /** Last saved view activated with Enter/Space, so repeats stay silent. */
  const lastActivatedViewRef = useRef<string | null>(null);

  /**
   * Single message used for every keyboard action in the filtered empty state so
   * repeated Up/Down/Enter/Space presses dedupe into one announcement.
   */
  const EMPTY_VIEWS_MESSAGE = `No saved views match “${viewSearch}”. Nothing to highlight or apply — press Escape or Alt plus C to clear the filter.`;

  /**
   * Applies a saved view from a keyboard activation. The aria-live confirmation
   * only fires when the activated view actually changes, so rapid repeated
   * Enter/Space presses on the same highlighted row announce once.
   */
  const activateView = (id: string, name: string, via: "Enter" | "Space") => {
    setViewsOpen(false);
    const changed = lastActivatedViewRef.current !== id;
    lastActivatedViewRef.current = id;
    applyView(id);
    if (!changed) return;
    setStatusMessage(
      `Saved view “${name}” applied with ${via}. Filters, sort order, and visible columns updated. Undo is available.`,
    );
  };

  const applyView = (id: string) => {
    const view = savedViews.find((v) => v.id === id);
    if (!view) return;
    const before: Partial<PositionsViewPrefs> = {
      sortKey: prefs.sortKey,
      sortDir: prefs.sortDir,
      statusFilter: prefs.statusFilter,
      search: prefs.search,
      hiddenColumns: prefs.hiddenColumns,
      columnOrder: orderColumns(prefs.columnOrder),
      activeViewId: prefs.activeViewId,
      lastAppliedViewName: prefs.lastAppliedViewName,
      savedViews: prefs.savedViews,
    };
    setPrefs((prev) => ({
      ...prev,
      sortKey: view.sortKey,
      sortDir: view.sortDir,
      statusFilter: view.statusFilter,
      search: view.search,
      hiddenColumns: view.hiddenColumns,
      columnOrder: orderColumns(view.columnOrder),
      activeViewId: view.id,
      lastAppliedViewName: view.name,
      savedViews: prev.savedViews.map((v) =>
        v.id === view.id ? { ...v, lastAppliedAt: Date.now() } : v,
      ),
    }));
    const visible = orderColumns(view.columnOrder).filter(
      (c) => !view.hiddenColumns.includes(c),
    ).length;
    setStatusMessage(
      `View “${view.name}” applied. Filters, sort order, and visible columns changed — ${visible} columns shown. Undo is available.`,
    );
    offerViewUndo(
      `Applied view “${view.name}”`,
      "View change undone. Your previous filters and visible columns are back.",
      before,
    );
    rememberApplied(view);
  };

  /** Appends the applied view to the account's history so it can be reopened later. */
  const rememberApplied = (view: SavedView) => {
    recordApplied({
      data: {
        viewId: view.id,
        name: view.name,
        description: view.description,
        config: {
          description: view.description,
          sortKey: view.sortKey,
          sortDir: view.sortDir,
          statusFilter: view.statusFilter,
          search: view.search,
          hiddenColumns: view.hiddenColumns,
          columnOrder: view.columnOrder,
          report: view.report,
        },
      },
    }).catch(() => {
      /* history is best-effort */
    });
  };

  /** Reopens a view from the history panel with exactly the settings it had. */
  const reopenFromHistory = (entry: HistoryEntry) => {
    const existing = savedViews.find((v) => v.id === entry.view.id);
    const view: SavedView = existing
      ? { ...existing, ...entry.view, id: existing.id }
      : entry.view;
    setPrefs((prev) => ({
      ...prev,
      sortKey: view.sortKey,
      sortDir: view.sortDir,
      statusFilter: view.statusFilter,
      search: view.search,
      hiddenColumns: view.hiddenColumns,
      columnOrder: orderColumns(view.columnOrder),
      activeViewId: view.id,
      lastAppliedViewName: view.name,
      savedViews: existing
        ? prev.savedViews.map((v) =>
            v.id === view.id ? { ...view, lastAppliedAt: Date.now() } : v,
          )
        : [...prev.savedViews, { ...view, lastAppliedAt: Date.now() }],
    }));
    rememberApplied(view);
    setStatusMessage(`Reopened “${view.name}” from history. It is applied again.`);
    toast.success(`Reopened “${view.name}”`);
  };

  const deleteView = (id: string) => {
    const view = savedViews.find((v) => v.id === id);
    if (!view) return;
    const wasActive = activeViewId === id;
    const before = savedViews;
    setPrefs((prev) => ({
      ...prev,
      savedViews: prev.savedViews.filter((v) => v.id !== id),
      activeViewId: prev.activeViewId === id ? null : prev.activeViewId,
      lastAppliedViewName:
        prev.lastAppliedViewName === view.name ? null : prev.lastAppliedViewName,
    }));
    setStatusMessage(
      `View “${view.name}” deleted.${wasActive ? " Filters and visible columns are no longer bound to a saved view." : ""} An undo snackbar is showing — activate Restore, or press Control or Command plus Z, to bring it back.`,
    );
    // The deleted row is gone, so drop any stale highlight in the results list.
    setViewHighlight(0);
    setViewHighlightActive(false);
    setSelectedViewIds((prev) => prev.filter((v) => v !== id));
    requestAnimationFrame(() => viewsTriggerRef.current?.focus());

    offerViewUndo(
      `Deleted view “${view.name}”`,
      `Restored from the undo snackbar — saved view “${view.name}” is back and highlighted in the Views menu.`,
      {
        savedViews: before,
        activeViewId: wasActive ? id : activeViewId,
        lastAppliedViewName: prefs.lastAppliedViewName,
      },
      () => {
        setViewSearch("");
        setViewHighlight(Math.max(0, before.findIndex((v) => v.id === id)));
        setViewHighlightActive(true);
      },
      "Restore",
    );
  };

  /** Bulk-deletes every ticked saved view, with a restore snackbar. */
  const bulkDeleteViews = () => {
    const targets = savedViews.filter((v) => selectedViewIds.includes(v.id));
    if (targets.length === 0) {
      setStatusMessage("No saved views are selected, so there is nothing to delete.");
      return;
    }
    const before = savedViews;
    const names = targets.map((v) => `“${v.name}”`).join(", ");
    const ids = new Set(targets.map((v) => v.id));
    setPrefs((prev) => ({
      ...prev,
      savedViews: prev.savedViews.filter((v) => !ids.has(v.id)),
      activeViewId: prev.activeViewId && ids.has(prev.activeViewId) ? null : prev.activeViewId,
      lastAppliedViewName: targets.some((v) => v.name === prev.lastAppliedViewName)
        ? null
        : prev.lastAppliedViewName,
    }));
    setSelectedViewIds([]);
    setViewHighlight(0);
    setViewHighlightActive(false);
    setStatusMessage(
      `${targets.length} saved view${targets.length === 1 ? "" : "s"} deleted: ${names}. An undo snackbar is showing — activate Restore to bring them all back.`,
    );
    requestAnimationFrame(() => viewsTriggerRef.current?.focus());
    offerViewUndo(
      `Deleted ${targets.length} saved view${targets.length === 1 ? "" : "s"}`,
      `Bulk deletion undone — ${targets.length} saved view${targets.length === 1 ? "" : "s"} restored: ${names}.`,
      {
        savedViews: before,
        activeViewId: prefs.activeViewId,
        lastAppliedViewName: prefs.lastAppliedViewName,
      },
      () => {
        // Reopen the menu, re-tick the restored views, highlight the first one,
        // and move focus onto its row once it is rendered.
        setSelectedViewIds(targets.map((v) => v.id));
        setViewSearch("");
        setViewsOpen(true);
        const first = targets[0];
        const index = Math.max(0, before.findIndex((v) => v.id === first?.id));
        setViewHighlight(index);
        setViewHighlightActive(true);
        setStatusMessage(
          `${targets.length} saved view${targets.length === 1 ? "" : "s"} restored: ${names}. Focus moved to “${first?.name ?? ""}” in the Views menu.`,
        );
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            const row = first ? document.getElementById(`view-option-${first.id}`) : null;
            if (row) row.focus();
            else viewsTriggerRef.current?.focus();
          }),
        );
      },
      "Restore",
      true,
    );
  };

  /** Starts inline renaming of a saved view row without leaving the Views menu. */
  const startInlineRename = (id: string) => {
    const view = savedViews.find((v) => v.id === id);
    if (!view) return;
    setInlineRenameId(id);
    setInlineRenameValue(view.name);
    setInlineRenameError(null);
    setStatusMessage(
      `Editing the name of saved view “${view.name}” inline. Type a new name, then press Control or Command plus Enter (or Enter) to save it, or Escape to cancel.`,
    );
  };

  /** Cancels inline renaming and returns focus to the saved view row. */
  const cancelInlineRename = (announce = true) => {
    const id = inlineRenameId;
    const view = savedViews.find((v) => v.id === id);
    setInlineRenameId(null);
    setInlineRenameValue("");
    setInlineRenameError(null);
    if (announce) {
      setStatusMessage(
        view
          ? `Inline rename cancelled. Saved view “${view.name}” keeps its name.`
          : "Inline rename cancelled.",
      );
    }
    if (id) requestAnimationFrame(() => document.getElementById(`view-option-${id}`)?.focus());
  };

  /** Commits an inline rename, announcing the new name or the validation error. */
  const commitInlineRename = () => {
    const id = inlineRenameId;
    if (!id) return;
    const target = savedViews.find((v) => v.id === id);
    const check = validateViewName(inlineRenameValue, savedViews, id);
    if (!check.ok) {
      // Name is empty, unchanged, or clashes with another saved view: keep the
      // field open, show the reason inline, and announce it.
      setInlineRenameError(check.error);
      setStatusMessage(`Rename not saved. ${check.error}`);
      requestAnimationFrame(() => inlineRenameRef.current?.focus());
      return;
    }
    const name = check.name;
    const before = savedViews;
    setPrefs((prev) => ({
      ...prev,
      savedViews: prev.savedViews.map((v) => (v.id === id ? { ...v, name } : v)),
      lastAppliedViewName:
        prev.lastAppliedViewName === target?.name ? name : prev.lastAppliedViewName,
    }));
    setInlineRenameId(null);
    setInlineRenameValue("");
    setInlineRenameError(null);
    setStatusMessage(
      `Saved view renamed from “${target?.name ?? name}” to “${name}”. It stays highlighted in the Views menu. Undo is available.`,
    );
    requestAnimationFrame(() => document.getElementById(`view-option-${id}`)?.focus());
    offerViewUndo(
      `Renamed view to “${name}”`,
      `Rename undone. The view is called “${target?.name ?? name}” again.`,
      { savedViews: before, lastAppliedViewName: prefs.lastAppliedViewName },
    );
  };

  /** Ticks or unticks a saved view for bulk actions. */
  const toggleViewSelection = (id: string) => {
    const view = savedViews.find((v) => v.id === id);
    if (!view) return;
    const wasSelected = selectedViewIds.includes(id);
    const next = wasSelected
      ? selectedViewIds.filter((v) => v !== id)
      : [...selectedViewIds, id];
    setSelectedViewIds(next);
    setStatusMessage(
      `Saved view “${view.name}” ${wasSelected ? "removed from" : "added to"} the selection. ${next.length} view${next.length === 1 ? "" : "s"} selected.`,
    );
  };

  /** Selects every saved view currently matching the search filter. */
  const selectAllVisibleViews = () => {
    if (visibleViews.length === 0) {
      setStatusMessage("No saved views match the current search, so nothing was selected.");
      return;
    }
    const ids = visibleViews.map((v) => v.id);
    const allSelected = ids.every((id) => selectedViewIds.includes(id));
    setSelectedViewIds(allSelected ? [] : ids);
    setStatusMessage(
      allSelected
        ? "Selection cleared. No saved views are selected."
        : `${ids.length} filtered saved view${ids.length === 1 ? "" : "s"} selected. Press Alt plus D to delete the selection.`,
    );
  };

  const clearViewSelection = () => {
    setSelectedViewIds([]);
    setStatusMessage("Selection cleared. No saved views are selected.");
  };

  /** Opens the bulk delete confirmation dialog for the current selection. */
  const requestBulkDelete = () => {
    if (selectedViewIds.length === 0) {
      setStatusMessage(
        "Bulk delete is unavailable — select saved views first with Alt plus S, or Alt plus A to select every match.",
      );
      return;
    }
    setViewsOpen(false);
    setBulkDeleteOpen(true);
    setStatusMessage(
      `Confirm deletion of ${selectedViewIds.length} selected saved view${selectedViewIds.length === 1 ? "" : "s"}, or cancel to keep them.`,
    );
  };


  /** Downloads every saved view as a portable JSON file. */
  const exportViews = () => {
    if (savedViews.length === 0) {
      toast.error("No saved views to export");
      setStatusMessage("Export cancelled — there are no saved views yet.");
      return;
    }
    try {
      const filename = viewsExportFilename(savedViews.length);
      downloadJson(filename, buildViewsFile(savedViews));
      setStatusMessage(
        `Exported ${savedViews.length} saved view${savedViews.length === 1 ? "" : "s"} as ${filename}, schema version ${VIEWS_FILE_VERSION}. Check your downloads folder.`,
      );
      toast.success(`Exported ${savedViews.length} saved view${savedViews.length === 1 ? "" : "s"}`, {
        description: filename,
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Unknown error";
      setStatusMessage(`Saved views export failed. ${reason}`);
      toast.error("Could not export saved views", { description: reason });
    }
  };

  /**
   * Validates a chosen file and stages a confirmation step before anything changes.
   * Corrupted, empty, oversized, or non-JSON files only produce an aria-live error —
   * stored saved views are never touched until the confirmation step runs.
   */
  const stageImport = async (file: File) => {
    setViewsError("");
    const failImport = (reason: string) => {
      setPendingImport(null);
      setViewsError(
        `Saved views import failed. ${reason} Your existing saved views were not changed.`,
      );
      toast.error("Could not import saved views", { description: reason });
    };
    try {
      if (file.size === 0) {
        failImport("The file is empty.");
        return;
      }
      if (file.size > 1_000_000) {
        failImport("The file is larger than 1 MB, which is not a saved views export.");
        return;
      }
      const isJsonName = file.name.toLowerCase().endsWith(".json");
      if (!isJsonName && file.type && !file.type.includes("json")) {
        failImport(`“${file.name}” is not a JSON file. Export your views again and retry.`);
        return;
      }
      let text: string;
      try {
        text = await file.text();
      } catch {
        failImport("The file could not be read. It may be corrupted or unavailable.");
        return;
      }
      const { views, problems, warnings, rekeyed, schemaVersion } = parseViewsFileStrict(text);
      const plan = planImport(savedViews, views);
      setPendingImport({
        fileName: file.name,
        views,
        added: plan.added.length,
        replaced: plan.replaced.length,
        problems,
        warnings,
        rekeyed,
        schemaVersion,
      });
      setStatusMessage(
        `Import ready for review: ${plan.added.length} new views, ${plan.replaced.length} existing views would be replaced. ${summarizeImportConflicts(problems, rekeyed)}${warnings.length > 0 ? ` Warning: ${warnings.join(" ")}` : ""} Confirm to continue.`,
      );
    } catch (error) {
      failImport(error instanceof Error ? error.message : "Unknown error");
    }
  };

  /** Commits the staged import after the user confirms. */
  const confirmImport = () => {
    const staged = pendingImport;
    if (!staged) return;
    const before = savedViews;
    setPendingImport(null);
    setPrefs((prev) => ({ ...prev, savedViews: applyImport(prev.savedViews, staged.views) }));
    setStatusMessage(
      `Imported ${staged.added} new and replaced ${staged.replaced} saved view${staged.replaced === 1 ? "" : "s"}.${staged.warnings.length > 0 ? ` ${staged.warnings.join(" ")}` : ""} Undo is available.`,
    );
    offerViewUndo(
      `Imported ${staged.views.length} saved view${staged.views.length === 1 ? "" : "s"}`,
      "Saved views import undone.",
      { savedViews: before },
    );
  };

  /** Cancels a pending Alt+number view apply, closes the Views menu, and restores focus. */
  const cancelPendingView = (announce = true) => {
    const hadPending = cycleRef.current !== null;
    cycleRef.current = null;
    setCycleIndex(null);
    setViewsOpen(false);
    requestAnimationFrame(() => viewsTriggerRef.current?.focus());
    if (announce) {
      setStatusMessage(
        hadPending
          ? "Pending saved view cancelled. Views menu closed and focus returned to the Views button."
          : "Views menu closed. Focus returned to the Views button.",
      );
    }
  };

  applyViewRef.current = applyView;
  savedViewsRef.current = savedViews;

  // Keyboard shortcuts: Ctrl/Cmd + Shift + V opens the Views menu; Alt + 1…9 applies a saved view.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      if ((event.metaKey || event.ctrlKey) && event.shiftKey && event.key.toLowerCase() === "v") {
        event.preventDefault();
        setViewsOpen(true);
        requestAnimationFrame(() => viewsTriggerRef.current?.focus());
        // The menu's own effect moves focus into the search box once it renders.
        return;
      }
      // Alt + Shift + R resets the Views menu preferences.
      if (event.altKey && event.shiftKey && event.key.toLowerCase() === "r") {
        event.preventDefault();
        resetViewPrefsRef.current?.();
        return;
      }
      // Alt + F opens the Views menu with the search field focused.
      if (event.altKey && !event.metaKey && !event.ctrlKey && event.key.toLowerCase() === "f") {
        event.preventDefault();
        focusViewSearchRef.current?.();
        return;
      }
      if (event.altKey && !event.metaKey && !event.ctrlKey && /^[1-9]$/.test(event.key)) {
        const index = Number(event.key) - 1;
        const view = savedViewsRef.current[index];
        if (!view) return;
        event.preventDefault();
        // First press announces the focused view; a second press (or Alt + Enter) applies it.
        if (cycleRef.current === index) {
          cycleRef.current = null;
          setCycleIndex(null);
          applyViewRef.current?.(view.id);
        } else {
          cycleRef.current = index;
          setCycleIndex(index);
          setStatusMessage(
            `Saved view ${index + 1} of ${savedViewsRef.current.length}: “${view.name}”. Press Alt plus ${event.key} again, or Alt plus Enter, to apply it.`,
          );
        }
        return;
      }
      if (event.altKey && event.key === "Enter" && cycleRef.current !== null) {
        const view = savedViewsRef.current[cycleRef.current];
        cycleRef.current = null;
        setCycleIndex(null);
        if (view) {
          event.preventDefault();
          applyViewRef.current?.(view.id);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);


  /** Toggles the in-menu shortcuts help panel and announces the new state. */
  const toggleViewHelp = () => {
    setViewHelpOpen((open) => {
      setStatusMessage(
        open
          ? "Keyboard shortcuts help hidden. Press Alt plus H to show it again."
          : "Keyboard shortcuts help shown. Press Alt plus H to hide it.",
      );
      return !open;
    });
  };

  /** Resets the Views menu search and re-announces the matching count. */
  const clearViewSearch = () => {
    setViewSearch("");
    setViewHighlight(0);
    setViewHighlightActive(false);
    setStatusMessage(
      `Views search cleared. ${savedViews.length} saved view${savedViews.length === 1 ? "" : "s"} shown.`,
    );
    requestAnimationFrame(() => viewSearchRef.current?.focus());
  };

  /**
   * Clears the persisted Views menu preferences: search query, list ordering,
   * pinned views (and their ordering), last highlighted view, last applied name,
   * and the menu scroll offset. Saved views themselves are kept, and undo is offered.
   */
  const resetViewPrefs = () => {
    const snapshot = {
      viewSearch: prefs.viewSearch,
      viewSort: prefs.viewSort,
      viewHighlightId: prefs.viewHighlightId,
      viewScrollTop: prefs.viewScrollTop,
      lastAppliedViewName: prefs.lastAppliedViewName,
      savedViews: prefs.savedViews,
    };
    const pinned = prefs.savedViews.filter((v) => v.pinned).length;
    setPrefs((prev) => ({
      ...prev,
      viewSearch: "",
      viewSort: "manual",
      viewHighlightId: null,
      viewScrollTop: 0,
      lastAppliedViewName: null,
      savedViews: prev.savedViews.map((v) => ({ ...v, pinned: false })),
    }));
    setViewHighlight(0);
    setViewHighlightActive(false);
    if (viewsListRef.current) viewsListRef.current.scrollTop = 0;
    const message = `Views preferences reset: search cleared, ordering set to ${VIEW_SORT_LABELS.manual}, ${pinned} pinned view${pinned === 1 ? "" : "s"} unpinned, and the last highlighted view forgotten. ${prefs.savedViews.length} saved view${prefs.savedViews.length === 1 ? "" : "s"} kept.`;
    setStatusMessage(message);
    undoRef.current = () => {
      setPrefs((prev) => ({ ...prev, ...snapshot }));
      setStatusMessage("Views preferences restored: search, ordering, pins, and highlight are back.");
    };
    setUndoHint("Undo reset of Views preferences");
    toast.success("Views preferences reset", {
      description: "Search, ordering, pins, and highlight cleared.",
      action: { label: "Undo", onClick: () => undoRef.current?.() },
    });
    requestAnimationFrame(() => viewSearchRef.current?.focus());
  };
  const resetViewPrefsRef = useRef<(() => void) | null>(null);
  resetViewPrefsRef.current = resetViewPrefs;

  /** Focuses the Views menu search field and announces the current match count. */
  const focusViewSearch = () => {
    setViewsOpen(true);
    requestAnimationFrame(() => {
      viewSearchRef.current?.focus();
      viewSearchRef.current?.select();
      const matching = savedViewsRef.current.filter((view) =>
        view.name.toLowerCase().includes(prefs.viewSearch.trim().toLowerCase()),
      ).length;
      setStatusMessage(
        `Saved views search focused. ${matching} of ${savedViewsRef.current.length} view${savedViewsRef.current.length === 1 ? "" : "s"} match${matching === 1 ? "es" : ""}${prefs.viewSearch ? ` “${prefs.viewSearch}”` : ""}.`,
      );
    });
  };
  focusViewSearchRef.current = focusViewSearch;

  // Opening the Views menu restores the last highlighted view, its scroll offset, the
  // persisted search and ordering, and puts the caret straight in the search box.
  useEffect(() => {
    if (!viewsOpen) {
      restoredViewsMenuRef.current = false;
      return;
    }
    if (restoredViewsMenuRef.current) return;
    restoredViewsMenuRef.current = true;
    setViewHelpOpen(false);
    const persistedIndex = prefs.viewHighlightId
      ? visibleViews.findIndex((v) => v.id === prefs.viewHighlightId)
      : -1;
    // With no remembered highlight, open on the saved view that is currently
    // applied (or last applied) so screen readers get "Saved view X of Y".
    const appliedIndex =
      persistedIndex >= 0
        ? persistedIndex
        : visibleViews.findIndex(
            (v) =>
              (activeViewId && v.id === activeViewId) ||
              (!activeViewId &&
                prefs.lastAppliedViewName &&
                v.name === prefs.lastAppliedViewName),
          );
    const index = appliedIndex;
    setViewHighlight(index >= 0 ? index : 0);
    setViewHighlightActive(index >= 0);
    // The restore announcement below names the highlighted view, so the
    // debounced highlight announcer must not repeat it.
    lastHighlightRef.current = index >= 0 ? index : -1;
    restoringViewsScrollRef.current = true;
    const frame = requestAnimationFrame(() => {
      viewSearchRef.current?.focus();
      if (viewsListRef.current) {
        viewsListRef.current.scrollTop = prefs.viewScrollTop;
        setViewsScrollY(prefs.viewScrollTop);
      }
      // After a Ctrl+Home / Ctrl+End jump, reopening the menu puts the roving
      // highlight (and aria-activedescendant, which keeps focus in the search box)
      // back on that exact saved view row and scrolls it into view.
      if (index >= 0 && focusRowOnOpenRef.current) {
        const row = document.getElementById(`view-option-${visibleViews[index]!.id}`);
        if (row) row.scrollIntoView({ block: "nearest" });
        else if (viewsListRef.current)
          viewsListRef.current.scrollTop = Math.max(0, index * VIEW_ROW_HEIGHT);
        restoringViewsScrollRef.current = false;
        focusRowOnOpenRef.current = false;
      }
      const restored: string[] = [];
      if (prefs.viewSearch) restored.push(`search “${prefs.viewSearch}”`);
      restored.push(`ordering ${VIEW_SORT_LABELS[prefs.viewSort]}`);
      if (prefs.viewScrollTop > 0) restored.push("previous scroll position");
      const position =
        index >= 0
          ? ` ${highlightAnnouncement(index, visibleViews.length, visibleViews[index]!.name)}`
          : "";
      setStatusMessage(`Views menu restored: ${restored.join(", ")}.${position}`);
      // Re-apply once more after the virtualized rows mount, then hand scroll
      // control back to the roving highlight.
      requestAnimationFrame(() => {
        if (viewsListRef.current) viewsListRef.current.scrollTop = prefs.viewScrollTop;
        restoringViewsScrollRef.current = false;
      });
    });
    return () => {
      cancelAnimationFrame(frame);
      restoringViewsScrollRef.current = false;
    };
  }, [viewsOpen]);

  // Remember which view was highlighted so reopening the menu returns to it.
  useEffect(() => {
    if (!viewsOpen) return;
    const id = viewHighlightActive ? visibleViews[viewHighlight]?.id ?? null : null;
    if (id === prefs.viewHighlightId) return;
    setPrefs((prev) => ({ ...prev, viewHighlightId: id }));
  }, [viewsOpen, viewHighlight, viewHighlightActive]);


  // If the remembered "last applied" view has disappeared, say so and forget it.
  useEffect(() => {
    if (!viewsOpen || !prefs.lastAppliedViewName) return;
    if (savedViews.some((v) => v.name === prefs.lastAppliedViewName)) return;
    setStatusMessage(
      `The last applied view “${prefs.lastAppliedViewName}” no longer exists and has been cleared.`,
    );
    setPrefs((prev) => ({ ...prev, lastAppliedViewName: null }));
  }, [viewsOpen, prefs.lastAppliedViewName, savedViews, setPrefs]);

  const applySort = (key: SortKey, dir: SortDir) => {
    setPrefs((prev) => ({ ...prev, sortKey: key, sortDir: dir, activeViewId: null }));
    const column = SORT_COLUMNS.find((c) => c.key === key)!;
    setSortAnnouncement(
      `Sorted by ${column.label}, ${dir === "asc" ? "ascending" : "descending"}.`,
    );
  };

  const defaultDirFor = (key: SortKey): SortDir =>
    key === "market" || key === "status" ? "asc" : "desc";

  const toggleSort = (key: SortKey) => {
    if (key === sortKey) applySort(key, sortDir === "asc" ? "desc" : "asc");
    else applySort(key, defaultDirFor(key));
  };

  const query = useQuery({
    queryKey: ["positions"],
    queryFn: () => fetchPositions(),
  });

  const toggle = useServerFn(setPositionStatus);
  const remove = useServerFn(deletePosition);
  const create = useServerFn(createPosition);

  const restoreMutation = useMutation({
    mutationFn: async (row: PositionRow) => {
      const created = await create({
        data: {
          market: row.market,
          chain: row.chain,
          side: row.side === "short" ? "short" : "long",
          size: row.size,
          entry_price: row.entry_price,
          current_price: row.current_price,
          notes: row.notes,
        },
      });
      if (row.status === "closed") {
        await toggle({ data: { id: created.id, status: "closed" } });
      }
      return created;
    },
    onSuccess: async () => {
      toast.success("Position restored");
      await queryClient.invalidateQueries({ queryKey: ["positions"] });
    },
    onError: (error: unknown, row) => {
      toast.error(errorMessage(error, "Could not restore the position"), {
        action: { label: "Retry", onClick: () => restoreMutation.mutate(row) },
      });
    },
  });

  const statusMutation = useMutation({
    mutationFn: (input: { id: string; status: "open" | "closed" }) => toggle({ data: input }),
    onMutate: (input) => setPendingId(input.id),
    onSuccess: async (_data, input) => {
      const previous = input.status === "closed" ? "open" : "closed";
      const revert = () => statusMutation.mutate({ id: input.id, status: previous });
      const title = input.status === "closed" ? "Position closed" : "Position reopened";
      toast.success(title, {
        description: "Undo with Ctrl/Cmd + Z",
        action: { label: "Undo", onClick: revert },
      });
      registerUndo(`${title}.`, revert);
      await queryClient.invalidateQueries({ queryKey: ["positions"] });
    },
    onError: (error: unknown, input) => {
      toast.error(errorMessage(error, "Could not update the position"), {
        action: {
          label: "Retry",
          onClick: () => statusMutation.mutate(input),
        },
      });
    },
    onSettled: () => setPendingId(null),
  });

  const deleteMutation = useMutation({
    mutationFn: (input: { id: string; snapshot: PositionRow }) =>
      remove({ data: { id: input.id } }),
    onMutate: (input) => setPendingId(input.id),
    onSuccess: async (_data, input) => {
      const snapshot = input.snapshot;
      const revert = () => restoreMutation.mutate(snapshot);
      toast.success("Position removed", {
        description: "Undo with Ctrl/Cmd + Z",
        action: { label: "Undo", onClick: revert },
      });
      registerUndo("Position removed.", revert);
      if (selectedId === input.id) setSelectedId(null);
      await queryClient.invalidateQueries({ queryKey: ["positions"] });
    },
    onError: (error: unknown, input) => {
      toast.error(errorMessage(error, "Could not remove the position"), {
        action: {
          label: "Retry",
          onClick: () => deleteMutation.mutate(input),
        },
      });
    },
    onSettled: () => setPendingId(null),
  });

  const rows = query.data ?? [];
  const open = rows.filter((row) => row.status === "open");
  const exposure = open.reduce((total, row) => {
    const price = row.current_price ?? row.entry_price;
    return total + price * row.size * (row.side === "short" ? -1 : 1);
  }, 0);
  const unrealised = open.reduce((total, row) => total + (pnl(row) ?? 0), 0);

  const term = search.trim().toLowerCase();
  const visible = useMemo(() => {
    const filtered = rows.filter((row) => {
      if (statusFilter !== "all" && row.status !== statusFilter) return false;
      if (term === "") return true;
      return (
        row.market.toLowerCase().includes(term) ||
        row.chain.toLowerCase().includes(term) ||
        row.side.toLowerCase().includes(term) ||
        (row.notes ?? "").toLowerCase().includes(term)
      );
    });
    const factor = sortDir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => compareRows(a, b, sortKey) * factor);
  }, [rows, statusFilter, term, sortKey, sortDir]);

  const selected = rows.find((row) => row.id === selectedId) ?? null;
  const mutating = statusMutation.isPending || deleteMutation.isPending;

  // Focus the panel only after a user selects a row, not on a restored selection.
  useEffect(() => {
    if (selected && userSelectedRef.current) detailsRef.current?.focus();
  }, [selected?.id]);

  // Clear a persisted selection whose row no longer exists.
  useEffect(() => {
    if (!query.isSuccess || !selectedId) return;
    if (!rows.some((row) => row.id === selectedId)) setSelectedId(null);
  }, [query.isSuccess, rows, selectedId]);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const apply = () => setIsDesktop(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  // Save the scroll offset (throttled to one frame) so a reload returns here.
  useEffect(() => {
    if (!hydrated) return;
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        setPrefs((prev) => ({ ...prev, scrollY: Math.round(window.scrollY) }));
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [hydrated, setPrefs]);

  // Restore the previous view once rows are on screen: prefer the selected row.
  useEffect(() => {
    if (!hydrated || restoredScrollRef.current || !query.isSuccess) return;
    restoredScrollRef.current = true;
    const targetY = prefs.scrollY;
    const id = prefs.selectedId;
    requestAnimationFrame(() => {
      const row = id
        ? Array.from(document.querySelectorAll<HTMLElement>(`[data-row-trigger="${id}"]`)).find(
            (el) => el.offsetParent !== null,
          )
        : undefined;
      if (row) row.scrollIntoView({ block: "center" });
      else if (targetY > 0) window.scrollTo({ top: targetY });
    });
  }, [hydrated, query.isSuccess, prefs.scrollY, prefs.selectedId]);

  // Keyboard shortcut for the most recent Undo action (Cmd/Ctrl + Z).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey)) return;
      const target = event.target as HTMLElement | null;
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      if (event.key.toLowerCase() === "e") {
        event.preventDefault();
        exportButtonRef.current?.focus();
        void exportCsvRef.current?.();
        return;
      }
      if (event.key.toLowerCase() !== "z") return;
      const undo = undoRef.current;
      if (!undo) return;
      event.preventDefault();
      undoRef.current = null;
      setUndoHint("Undoing the last change.");
      undo();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const registerUndo = (label: string, action: () => void) => {
    undoRef.current = action;
    setUndoHint(`${label} Undo is available. Press Control or Command plus Z to undo.`);
    window.setTimeout(() => {
      if (undoRef.current === action) undoRef.current = null;
    }, 15000);
  };

  const focusRowTrigger = (id: string) => {
    const candidates = Array.from(
      document.querySelectorAll<HTMLButtonElement>(`[data-row-trigger="${id}"]`),
    );
    const visible = candidates.find((el) => el.offsetParent !== null) ?? candidates[0];
    visible?.focus();
  };

  const closeDetails = () => {
    const id = selectedId;
    setSelectedId(null);
    if (id) requestAnimationFrame(() => focusRowTrigger(id));
  };

  const selectRow = (id: string) => {
    if (selectedId === id) {
      closeDetails();
      return;
    }
    userSelectedRef.current = true;
    setSelectedId(id);
  };

  /** Enter/Space always opens the panel and moves focus into it (never closes). */
  const openRowDetails = (id: string) => {
    userSelectedRef.current = true;
    if (selectedId === id) {
      detailsRef.current?.focus();
      return;
    }
    setSelectedId(id);
  };


  const confirmCopy = confirm ? CONFIRM_COPY[confirm.kind] : null;

  const runConfirmed = () => {
    if (!confirm) return;
    if (confirm.kind === "delete") {
      const snapshot = rows.find((row) => row.id === confirm.id);
      if (!snapshot) {
        toast.error("That position is no longer available.");
        setConfirm(null);
        return;
      }
      deleteMutation.mutate({ id: confirm.id, snapshot });
    }
    else
      statusMutation.mutate({
        id: confirm.id,
        status: confirm.kind === "close" ? "closed" : "open",
      });
    setConfirm(null);
  };

  const exportCsv = async () => {
    if (exporting) return;
    if (visible.length === 0) {
      toast.error("Nothing to export with the current filters.");
      setStatusMessage("Nothing to export with the current filters.");
      return;
    }
    setExporting(true);
    setStatusMessage(`Preparing CSV export of ${visible.length} positions.`);
    const pending = toast.loading(`Preparing CSV for ${visible.length} positions…`);
    try {
      // Yield a frame so the pending toast paints before the blob work.
      await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
      downloadCsv(
        `pzt-positions-${statusFilter}-${sortKey}-${sortDir}.csv`,
        buildPositionsCsv(visible),
      );
      toast.success(
        `Exported ${visible.length} position${visible.length === 1 ? "" : "s"} to CSV`,
        { id: pending },
      );
      setStatusMessage(
        `Export complete. ${visible.length} position${visible.length === 1 ? "" : "s"} downloaded as CSV.`,
      );
    } catch (error) {
      toast.error(errorMessage(error, "Export failed"), {
        id: pending,
        description: `Filters kept: ${statusFilter} status, sorted by ${
          SORT_COLUMNS.find((c) => c.key === sortKey)!.label
        } (${sortDir === "asc" ? "ascending" : "descending"})${
          term ? `, search “${search.trim()}”` : ""
        }.`,
        duration: 10000,
        action: { label: "Retry", onClick: () => void exportCsv() },
      });
      setStatusMessage(
        `${errorMessage(error, "Export failed")} Retry is available on the Export CSV button.`,
      );
      // Return focus to Export CSV so retry is one keystroke away.
      requestAnimationFrame(() => exportButtonRef.current?.focus());
    } finally {
      setExporting(false);
    }
  };

  exportCsvRef.current = exportCsv;


  // Virtualize only long lists so short lists keep native scrolling/anchoring.
  const virtualized = visible.length > 40;
  const rowVirtualizer = useVirtualizer({
    count: visible.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => (isDesktop ? 53 : 212),
    overscan: 12,
    enabled: virtualized,
  });
  const virtualItems = rowVirtualizer.getVirtualItems();
  const padTop = virtualized && virtualItems.length > 0 ? virtualItems[0]!.start : 0;
  const padBottom =
    virtualized && virtualItems.length > 0
      ? rowVirtualizer.getTotalSize() - virtualItems[virtualItems.length - 1]!.end
      : 0;
  const renderRows = virtualized
    ? virtualItems.map((item) => visible[item.index]!).filter(Boolean)
    : visible;

  // Bring a restored/selected row into view inside the virtualized window.
  useEffect(() => {
    if (!virtualized || !selectedId) return;
    const index = visible.findIndex((row) => row.id === selectedId);
    if (index >= 0) rowVirtualizer.scrollToIndex(index, { align: "center" });
  }, [virtualized, selectedId, visible.length]);

  const shownColumns = columnOrder.filter((id) => shows(id));
  const columnCount = shownColumns.length + 2;
  const labelOf = (id: ColumnId) => POSITION_COLUMNS.find((c) => c.id === id)!.label;

  const rowActions = (row: PositionRow, rowBusy: boolean) => {
    const statusAction = row.status === "open" ? "Close" : "Reopen";
    return (
      <>
        <Button
          size="sm"
          variant="outline"
          disabled={rowBusy}
          aria-label={`${statusAction} position ${row.market} on ${row.chain}`}
          onClick={() =>
            setConfirm({
              kind: row.status === "open" ? "close" : "reopen",
              id: row.id,
              market: row.market,
            })
          }
        >
          {rowBusy && statusMutation.isPending ? "Saving…" : statusAction}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={rowBusy}
          aria-label={`Delete position ${row.market} on ${row.chain}`}
          onClick={() => setConfirm({ kind: "delete", id: row.id, market: row.market })}
        >
          {rowBusy && deleteMutation.isPending ? "Removing…" : "Delete"}
        </Button>
      </>
    );
  };

  const rowTrigger = (row: PositionRow, isSelected: boolean, className: string) => (
    <button
      type="button"
      data-row-trigger={row.id}
      aria-expanded={isSelected}
      aria-current={isSelected ? "true" : undefined}
      aria-controls={isSelected ? "position-details" : undefined}
      aria-label={`${row.market} on ${row.chain}${
        isSelected ? " — selected. Press Enter to move focus into the details panel." : " — open details panel"
      }`}
      className={className}
      onClick={() => selectRow(row.id)}
      onKeyDown={(event) => {
        if (event.key !== "Enter" && event.key !== " " && event.key !== "Spacebar") return;
        // Enter/Space opens the panel and moves focus into it rather than toggling it shut.
        event.preventDefault();
        openRowDetails(row.id);
        if (selectedId === row.id) return;
        requestAnimationFrame(() => detailsRef.current?.focus());
      }}
    >
      {row.market}
    </button>
  );

  const cellContent = (row: PositionRow, id: ColumnId) => {
    const value = pnl(row);
    switch (id) {
      case "chain":
        return row.chain;
      case "side":
        return <span className="capitalize">{row.side}</span>;
      case "size":
        return row.size;
      case "entry_price":
        return money(row.entry_price);
      case "current_price":
        return row.current_price == null ? "—" : money(row.current_price);
      case "pnl":
        return value == null ? "—" : money(value);
      case "created_at":
        return shortDate(row.created_at);
      case "status":
        return (
          <Badge variant={row.status === "open" ? "default" : "secondary"}>{row.status}</Badge>
        );
      case "notes":
        return row.notes ?? "—";
    }
  };

  const NUMERIC_COLUMNS: ColumnId[] = ["size", "entry_price", "current_price", "pnl"];

  const renderCard = (row: PositionRow) => {
    const rowBusy = mutating && pendingId === row.id;
    const isSelected = selectedId === row.id;
    return (
      <li
        key={row.id}
        aria-current={isSelected ? "true" : undefined}
        className={`${density === "compact" ? "p-3" : "p-4"} ${rowBusy ? "opacity-60" : ""} ${
          isSelected ? "border-l-2 border-gold bg-gold/10" : "border-l-2 border-transparent"
        }`}
      >
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
          <div className="min-w-0">
            {rowTrigger(
              row,
              isSelected,
              `max-w-full truncate rounded-sm text-card-title underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold ${
                isSelected ? "text-gold" : ""
              }`,
            )}
          </div>
          {shows("status") ? (
            <Badge variant={row.status === "open" ? "default" : "secondary"} className="shrink-0">
              {row.status}
            </Badge>
          ) : null}
        </div>

        <dl
          className={`grid grid-cols-2 gap-x-4 min-[420px]:grid-cols-4 ${
            density === "compact" ? "mt-2 gap-y-1" : "mt-3 gap-y-2"
          }`}
        >
          {shownColumns
            .filter((id) => id !== "status" && (id !== "notes" || row.notes))
            .map((id) => (
              <div key={id} className="min-w-0">
                <dt className="text-support text-muted-foreground">{labelOf(id)}</dt>
                <dd
                  className={`truncate ${NUMERIC_COLUMNS.includes(id) ? "tabular-nums" : ""}`}
                >
                  {cellContent(row, id)}
                </dd>
              </div>
            ))}
        </dl>

        <div
          className={`flex flex-wrap gap-2 ${density === "compact" ? "mt-2" : "mt-3"}`}
        >
          {rowActions(row, rowBusy)}
        </div>
      </li>
    );
  };


  const renderTableRow = (row: PositionRow) => {
    const rowBusy = mutating && pendingId === row.id;
    const isSelected = selectedId === row.id;
    return (
      <TableRow
        key={row.id}
        data-state={isSelected ? "selected" : undefined}
        aria-current={isSelected ? "true" : undefined}
        className={`${rowBusy ? "opacity-60" : ""} ${isSelected ? "bg-gold/10" : ""}`}
      >
        <TableCell className={`font-medium ${cellPad}`}>
          {rowTrigger(
            row,
            isSelected,
            `rounded-sm underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold ${
              isSelected ? "text-gold" : ""
            }`,
          )}
        </TableCell>
        {shownColumns.map((id) => (
          <TableCell
            key={id}
            className={`${cellPad} ${
              NUMERIC_COLUMNS.includes(id) ? "text-right tabular-nums" : ""
            } ${id === "created_at" ? "whitespace-nowrap" : ""} ${
              id === "notes" ? "max-w-[16rem] truncate text-muted-foreground" : ""
            }`}
          >
            {cellContent(row, id)}
          </TableCell>
        ))}
        <TableCell className={`text-right ${cellPad}`}>
          <div className="flex justify-end gap-2">{rowActions(row, rowBusy)}</div>
        </TableCell>
      </TableRow>
    );
  };


  const sortHead = (key: SortKey) => {
    const column = SORT_COLUMNS.find((c) => c.key === key)!;
    const active = sortKey === key;
    return (
      <TableHead
        key={key}
        aria-sort={active ? (sortDir === "asc" ? "ascending" : "descending") : "none"}
        className={column.numeric ? "text-right" : undefined}
      >
        <button
          type="button"
          onClick={() => toggleSort(key)}
          className={`inline-flex items-center gap-1 rounded-sm underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold ${
            active ? "text-gold" : ""
          }`}
        >
          {column.label}
          {active ? (
            sortDir === "asc" ? (
              <ArrowUp aria-hidden className="size-3.5" />
            ) : (
              <ArrowDown aria-hidden className="size-3.5" />
            )
          ) : (
            <ArrowUpDown aria-hidden className="size-3.5 opacity-50" />
          )}
          <span className="sr-only">
            {active
              ? `, sorted ${sortDir === "asc" ? "ascending" : "descending"}. Activate to reverse.`
              : ", not sorted. Activate to sort by this column."}
          </span>
        </button>
      </TableHead>
    );
  };

  return (
    <PageContainer
      eyebrow="Positions"
      title="Exposure monitoring"
      description="Positions you record are stored to your account. Prices are entered manually — live market feeds and execution remain placeholders."
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Open positions" value={String(open.length)} hint="Your records" />
        <StatCard label="Net exposure" value={money(exposure)} hint="Long minus short" />
        <StatCard label="Unrealised P/L" value={money(unrealised)} hint="Needs a current price" />
      </div>

      <p aria-live="polite" className="sr-only">
        {sortAnnouncement}
      </p>
      <p aria-live="polite" className="sr-only">
        {undoHint}
      </p>
      <p aria-live="assertive" role="status" className="sr-only">
        {statusMessage}
      </p>
      {viewsError ? (
        <p
          role="alert"
          aria-live="assertive"
          className="text-support rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-destructive-foreground"
        >
          {viewsError}
        </p>
      ) : null}

      {selected ? (
        <div
          id="position-details"
          ref={detailsRef}
          tabIndex={-1}
          className="min-w-0 focus:outline-none"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.stopPropagation();
              closeDetails();
              return;
            }
            if (event.key !== "Tab") return;
            const container = detailsRef.current;
            if (!container) return;
            const focusable = Array.from(
              container.querySelectorAll<HTMLElement>(
                'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
              ),
            ).filter((el) => el.offsetParent !== null);
            if (focusable.length === 0) {
              event.preventDefault();
              container.focus();
              return;
            }
            const first = focusable[0]!;
            const last = focusable[focusable.length - 1]!;
            const active = document.activeElement as HTMLElement | null;
            if (event.shiftKey && (active === first || active === container)) {
              event.preventDefault();
              last.focus();
            } else if (!event.shiftKey && active === last) {
              event.preventDefault();
              first.focus();
            }
          }}
        >
          <PositionDetailsPanel position={selected} onClose={closeDetails} />
        </div>
      ) : null}

      <section aria-labelledby="positions-table" className="min-w-0">
        <div className="grid grid-cols-1 gap-3 sm:flex sm:flex-wrap sm:items-end sm:justify-between">
          <SectionHeader
            id="positions-table"
            title="Position ledger"
            description="Filter, sort, search your records, and select a row for a full breakdown."
          />
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {query.isFetching && !query.isLoading ? (
              <Loader2 aria-hidden className="size-4 shrink-0 animate-spin text-gold" />
            ) : null}
            <Button
              ref={exportButtonRef}
              size="sm"
              variant="outline"
              title="Export CSV (Ctrl/Cmd + E)"
              disabled={exporting}
              aria-busy={exporting}
              onClick={() => void exportCsv()}
            >
              {exporting ? (
                <Loader2 aria-hidden className="size-4 animate-spin" />
              ) : (
                <Download aria-hidden className="size-4" />
              )}
              {exporting ? "Exporting…" : "Export CSV"}
            </Button>
            {/* Captures the table's current filters, sort order and columns as a new saved view. */}
            <Button
              size="sm"
              variant="outline"
              title="Save the current view to the Views menu"
              aria-label="Save the current view — filters, sort order and visible columns — to the Views menu"
              onClick={() => {
                setRenamingViewId(null);
                setViewName("");
                setSavingView(true);
              }}
            >
              <Bookmark aria-hidden className="size-4" />
              Save view
            </Button>
            {/* Opens the side panel of previously applied views. */}
            <Button
              size="sm"
              variant="outline"
              title="Browse views you applied before"
              aria-label="Open the view history panel to browse and reopen views you applied before"
              onClick={() => setHistoryOpen(true)}
            >
              <History aria-hidden className="size-4" />
              History
            </Button>
            <DropdownMenu
              open={viewsOpen}
              onOpenChange={(open) => {
                setViewsOpen(open);
                // Closing by outside click, Escape, or selection always cancels a pending
                // Alt+number apply and hands focus back to the Views button.
                if (!open) {
                  cycleRef.current = null;
                  setCycleIndex(null);
                  const kept = prefs.viewHighlightId
                    ? savedViews.find((v) => v.id === prefs.viewHighlightId)
                    : undefined;
                  setStatusMessage(
                    kept
                      ? `Views menu closed. Focus returned to the Views button; “${kept.name}” stays highlighted for next time.`
                      : "Views menu closed. Focus returned to the Views button.",
                  );
                  requestAnimationFrame(() => viewsTriggerRef.current?.focus());
                }
              }}
            >
              <DropdownMenuTrigger asChild>
                <Button
                  ref={viewsTriggerRef}
                  size="sm"
                  variant="outline"
                  className="focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
                  title="Saved views (Ctrl/Cmd + Shift + V)"
                  aria-expanded={viewsOpen}
                  aria-label={`Saved views. ${
                    appliedViewLabel
                      ? `Currently applied: “${appliedViewLabel}”.`
                      : "No saved view applied."
                  } ${viewsOpen ? "Menu open." : "Menu closed."} Shortcut: Control or Command plus Shift plus V. Alt plus a number applies that saved view.`}
                >
                  <Bookmark aria-hidden className="size-4" />
                  {appliedViewLabel ?? "Views"}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                ref={viewsContentRef}
                align="end"
                className={`max-h-[min(80vh,32rem)] w-[min(18rem,calc(100vw-2rem))] overflow-y-auto sm:w-72 ${
                  viewsDropActive ? "ring-2 ring-gold" : ""
                }`}
                onDragOver={(event) => {
                  event.preventDefault();
                  if (!viewsDropActive) {
                    setViewsDropActive(true);
                    setStatusMessage(
                      "Drop a saved views JSON file here to import it. Nothing changes until you confirm.",
                    );
                  }
                }}
                onDragLeave={(event) => {
                  if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
                  setViewsDropActive(false);
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  setViewsDropActive(false);
                  const files = Array.from(event.dataTransfer?.files ?? []);
                  if (files.length === 0) {
                    setViewsError(
                      "Nothing was dropped. Drag a saved views JSON file, or use Import views… instead.",
                    );
                    return;
                  }
                  if (files.length > 1) {
                    setViewsError(
                      `${files.length} files were dropped. Drop a single saved views JSON file at a time.`,
                    );
                    return;
                  }
                  void stageImport(files[0]!);
                }}

                onEscapeKeyDown={(event) => {
                  event.preventDefault();
                  // In the filtered empty state Escape clears the filter and keeps the
                  // menu open; otherwise it closes the menu and returns focus to the
                  // Views trigger button.
                  if (savedViews.length > 0 && visibleViews.length === 0) {
                    if (viewsEmptyClearRef.current) viewsEmptyClearRef.current.click();
                    else clearViewSearch();
                    setStatusMessage(
                      `Filter cleared with Escape. ${savedViews.length} saved view${savedViews.length === 1 ? "" : "s"} shown.`,
                    );
                    return;
                  }
                  cancelPendingView();
                }}
                onKeyDown={(event) => {
                  // Alt + H toggles the shortcuts help panel without leaving the menu.
                  if (event.altKey && (event.key === "h" || event.key === "H")) {
                    event.preventDefault();
                    toggleViewHelp();
                    return;
                  }
                  // Alt + R opens the rename dialog for the highlighted view.
                  if (event.altKey && (event.key === "p" || event.key === "P")) {
                    event.preventDefault();
                    const target = viewHighlightActive ? visibleViews[viewHighlight] : undefined;
                    if (!target) {
                      setStatusMessage(
                        "Highlight a saved view with the arrow keys before pinning it with Alt plus P.",
                      );
                      return;
                    }
                    toggleViewPin(target.id);
                    return;
                  }
                  if (event.altKey && (event.key === "r" || event.key === "R")) {
                    event.preventDefault();
                    const highlighted = viewHighlightActive ? visibleViews[viewHighlight] : undefined;
                    if (!highlighted) {
                      setStatusMessage(
                        "Highlight a saved view with the arrow keys before pressing Alt plus R to rename it.",
                      );
                      return;
                    }
                    startRenameView(highlighted.id);
                    return;
                  }
                  // Alt + N starts inline renaming of the highlighted saved view.
                  if (event.altKey && (event.key === "n" || event.key === "N")) {
                    event.preventDefault();
                    const target = viewHighlightActive ? visibleViews[viewHighlight] : undefined;
                    if (!target) {
                      setStatusMessage(
                        "Highlight a saved view with the arrow keys before pressing Alt plus N to edit its name inline.",
                      );
                      return;
                    }
                    startInlineRename(target.id);
                    return;
                  }
                  // Alt + S ticks or unticks the highlighted saved view.
                  if (event.altKey && (event.key === "s" || event.key === "S")) {
                    event.preventDefault();
                    const target = viewHighlightActive ? visibleViews[viewHighlight] : undefined;
                    if (!target) {
                      setStatusMessage(
                        "Highlight a saved view with the arrow keys before pressing Alt plus S to select it.",
                      );
                      return;
                    }
                    toggleViewSelection(target.id);
                    return;
                  }
                  // Alt + A selects (or clears) every filtered saved view.
                  if (event.altKey && (event.key === "a" || event.key === "A")) {
                    event.preventDefault();
                    selectAllVisibleViews();
                    return;
                  }
                  // Alt + D opens the bulk delete dialog for the selection.
                  if (event.altKey && (event.key === "d" || event.key === "D")) {
                    event.preventDefault();
                    requestBulkDelete();
                    return;
                  }
                  // Alt + E exports saved views without leaving the menu.
                  if (event.altKey && (event.key === "e" || event.key === "E")) {
                    event.preventDefault();
                    exportViews();
                    return;
                  }
                  // Alt + I opens the file picker to import saved views.
                  if (event.altKey && (event.key === "i" || event.key === "I")) {
                    event.preventDefault();
                    setStatusMessage(
                      "Choose a saved views JSON file to import. Nothing changes until you confirm the import.",
                    );
                    requestAnimationFrame(() => importInputRef.current?.click());
                    return;
                  }
                  // Alt + Shift + R resets the Views menu preferences from inside the menu.
                  if (event.altKey && event.shiftKey && (event.key === "r" || event.key === "R")) {
                    event.preventDefault();
                    resetViewPrefs();
                    return;
                  }
                  // Alt + F also focuses the search field from anywhere in the menu.
                  if (event.altKey && (event.key === "f" || event.key === "F")) {
                    event.preventDefault();
                    focusViewSearch();
                    return;
                  }
                  // "/" jumps to the search box from anywhere in the menu.
                  if (event.key === "/" && event.target !== viewSearchRef.current) {
                    event.preventDefault();
                    viewSearchRef.current?.focus();
                    return;
                  }
                  // Ctrl/Cmd + Backspace clears the search from anywhere in the menu.
                  if ((event.metaKey || event.ctrlKey) && event.key === "Backspace") {
                    event.preventDefault();
                    clearViewSearch();
                    return;
                  }
                  // Alt + C activates the empty-state clear-filter button.
                  if (event.altKey && (event.key === "c" || event.key === "C")) {
                    event.preventDefault();
                    if (viewsEmptyClearRef.current) {
                      viewsEmptyClearRef.current.click();
                    } else if (viewSearch) {
                      clearViewSearch();
                    } else {
                      setStatusMessage("No saved views filter to clear.");
                    }
                    return;
                  }
                  // Focus trap: Tab / Shift+Tab cycle within the menu only.
                  if (event.key === "Tab") {
                    const nodes = Array.from(
                      viewsContentRef.current?.querySelectorAll<HTMLElement>(
                        'input, button, [role="option"], [role="menuitem"], [role="menuitemcheckbox"]',
                      ) ?? [],
                    ).filter((node) => node.getAttribute("aria-disabled") !== "true");
                    if (nodes.length === 0) return;
                    event.preventDefault();
                    const current = nodes.indexOf(document.activeElement as HTMLElement);
                    const next = focusTrapNext(nodes.length, current, event.shiftKey);
                    if (next >= 0) nodes[next]?.focus();
                  }
                }}
              >
                <DropdownMenuLabel>Saved views</DropdownMenuLabel>
                <p id="views-help" className="text-support px-2 pb-1 text-muted-foreground">
                  Use Up and Down to highlight a saved view, then press Enter or Space to apply
                  it.
                </p>
                <div className="px-2 pb-2">
                  <Label htmlFor="view-filter" className="sr-only">
                    Search saved views by name
                  </Label>
                  <Input
                    ref={viewSearchRef}
                    id="view-filter"
                    type="search"
                    autoFocus
                    className="h-9"
                    placeholder="Find a view…"
                    role="combobox"
                    aria-expanded
                    aria-haspopup="listbox"
                    aria-autocomplete="list"
                    aria-controls="views-listbox"
                    aria-label="Search saved views by name. Press slash to return here, Escape to close the menu."
                    aria-describedby="views-help view-filter-count view-preview"
                    aria-activedescendant={
                      viewHighlightActive && visibleViews[viewHighlight]
                        ? `view-option-${visibleViews[viewHighlight]!.id}`
                        : undefined
                    }
                    value={viewSearch}
                    onChange={(event) => {
                      setViewSearch(event.target.value);
                      setViewHighlight(0);
                      setViewHighlightActive(false);
                    }}

                    onKeyDown={(event) => {
                      // Let the field own typing; Radix menu typeahead would swallow it.
                      if (event.key !== "Escape" && event.key !== "Tab") event.stopPropagation();
                      if (event.altKey && (event.key === "h" || event.key === "H")) {
                        event.preventDefault();
                        toggleViewHelp();
                        return;
                      }
                      if (event.key === "Escape") {
                        event.preventDefault();
                        // In the filtered empty state Escape clears the filter
                        // instead of closing the menu.
                        if (savedViews.length > 0 && visibleViews.length === 0) {
                          if (viewsEmptyClearRef.current) viewsEmptyClearRef.current.click();
                          else clearViewSearch();
                          setStatusMessage(
                            `Filter cleared with Escape. ${savedViews.length} saved view${savedViews.length === 1 ? "" : "s"} shown.`,
                          );
                          return;
                        }
                        cancelPendingView();
                        return;
                      }
                      if (event.key === "Home" || event.key === "End") {
                        if (visibleViews.length === 0) {
                          setStatusMessage(
                            `No saved views match “${viewSearch}”. Clear the search or save a new view.`,
                          );
                          return;
                        }
                        event.preventDefault();
                        // Ctrl/Cmd+Home and Ctrl/Cmd+End jump to the first / last
                        // saved view too, even while the list is virtualized.
                        const index = event.key === "Home" ? 0 : visibleViews.length - 1;
                        viewJumpRef.current = event.key === "Home" ? "first" : "last";
                        focusRowOnOpenRef.current = true;
                        setViewHighlight(index);
                        setViewHighlightActive(true);
                        // The debounced highlight effect announces the row name.
                        return;
                      }

                      if (
                        event.key === "ArrowDown" ||
                        event.key === "ArrowUp" ||
                        event.key === "PageDown" ||
                        event.key === "PageUp"
                      ) {
                        event.preventDefault();
                        if (visibleViews.length === 0) {
                          // Filtered empty state: nothing to highlight, focus stays
                          // in the search box and the message dedupes on repeats.
                          setStatusMessage(EMPTY_VIEWS_MESSAGE);
                          return;
                        }
                        const listHeight = viewsListRef.current?.clientHeight ?? 256;
                        const pageSize = Math.max(1, Math.floor(listHeight / VIEW_ROW_HEIGHT));
                        const next = nextHighlight(
                          event.key === "ArrowDown"
                            ? "ArrowDown"
                            : event.key === "ArrowUp"
                              ? "ArrowUp"
                              : event.key === "PageDown"
                                ? "PageDown"
                                : "PageUp",
                          viewHighlight,
                          viewHighlightActive,
                          visibleViews.length,
                          pageSize,
                        );
                        const paging = event.key === "PageDown" || event.key === "PageUp";
                        // Up/Down clamp at both ends instead of wrapping.
                        if (
                          !paging &&
                          viewHighlightActive &&
                          ((event.key === "ArrowDown" &&
                            viewHighlight >= visibleViews.length - 1) ||
                            (event.key === "ArrowUp" && viewHighlight <= 0))
                        ) {
                          highlightMovedRef.current = true;
                          setStatusMessage(
                            edgeAnnouncement(
                              event.key === "ArrowDown" ? "end" : "start",
                              viewHighlight,
                              visibleViews.length,
                              visibleViews[viewHighlight]?.name ?? "",
                            ),
                          );
                          return;
                        }
                        // Paging clamps at both ends: when the index cannot move we
                        // say so once instead of re-reading the same row name, and we
                        // keep the window-shift announcement suppressed.
                        if (paging && viewHighlightActive && next === viewHighlight) {
                          highlightMovedRef.current = true;
                          setStatusMessage(
                            edgeAnnouncement(
                              event.key === "PageDown" ? "end" : "start",
                              next,
                              visibleViews.length,
                              visibleViews[next]?.name ?? "",
                            ),
                          );
                          return;
                        }
                        setViewHighlight(next);
                        setViewHighlightActive(true);
                        // The debounced highlight effect announces the row name.
                        return;
                      }

                      if (event.key === "Enter") {
                        event.preventDefault();
                        const target = viewHighlightActive
                          ? visibleViews[viewHighlight]
                          : undefined;
                        if (target) {
                          activateView(target.id, target.name, "Enter");
                        } else {
                          setStatusMessage(
                            visibleViews.length === 0
                              ? EMPTY_VIEWS_MESSAGE
                              : "Apply is unavailable until a saved view is highlighted. Use the Up or Down arrow keys to highlight a view, then press Enter.",
                          );
                        }
                      }

                    }}
                  />
                  {viewSearch ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="mt-1 min-h-11 w-full justify-start sm:min-h-9"
                      title="Clear search (Ctrl/Cmd + Backspace)"
                      aria-label="Clear saved views search. Shortcut: Control or Command plus Backspace."
                      onClick={clearViewSearch}
                    >
                      <X aria-hidden className="size-4" />
                      Clear search
                    </Button>
                  ) : null}
                  <p
                    id="view-filter-count"
                    role="status"
                    aria-live="polite"
                    className="text-support mt-1 text-muted-foreground"
                  >
                    {savedViews.length === 0
                      ? "No saved views yet."
                      : visibleViews.length === 0
                        ? `No saved views match “${viewSearch}”. Apply is unavailable until a view is highlighted.`
                        : `${visibleViews.length} of ${savedViews.length} saved view${savedViews.length === 1 ? "" : "s"} match${visibleViews.length === 1 ? "es" : ""}.${viewHighlightActive ? "" : " Use the arrow keys to highlight one before pressing Enter."}`}
                  </p>
                  {lastAppliedViewName ? (
                    <p className="text-support mt-1 truncate text-muted-foreground">
                      Last applied: {lastAppliedViewName}
                    </p>
                  ) : null}
                  <fieldset className="mt-2 rounded-md border border-border/60 p-2">
                    <legend className="text-support px-1 text-muted-foreground">
                      <ArrowUpDown aria-hidden className="mr-1 inline size-3" />
                      Order saved views
                    </legend>
                    <div
                      role="radiogroup"
                      aria-label="Order saved views. Pinned views always stay at the top."
                      className="flex flex-wrap gap-1"
                    >
                      {(["manual", "name", "recent"] as ViewSort[]).map((option) => (
                        <button
                          key={option}
                          type="button"
                          role="radio"
                          aria-checked={viewSort === option}
                          aria-label={`Order saved views by ${VIEW_SORT_LABELS[option]}`}
                          className={cn(
                            "text-support min-h-11 rounded-md border border-border/60 px-2 sm:min-h-8",
                            "motion-safe:transition-colors motion-reduce:transition-none",
                            "focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none",
                            viewSort === option
                              ? "border-primary bg-primary/10 text-primary font-medium"
                              : "text-muted-foreground hover:text-foreground",
                          )}
                          onClick={() => changeViewSort(option)}
                          onKeyDown={(event) => {
                            if (event.key !== "Escape" && event.key !== "Tab")
                              event.stopPropagation();
                          }}
                        >
                          {VIEW_SORT_LABELS[option]}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                  <div
                    id="view-preview"
                    role="status"
                    aria-live="polite"
                    aria-label="Highlighted saved view details"
                    className="text-support mt-2 rounded-md border border-border/60 bg-muted/30 p-2"
                  >
                    {highlightedView ? (
                      <>
                        <p className="truncate font-medium text-foreground">
                          {highlightedView.pinned ? "Pinned · " : ""}
                          {highlightedView.name}
                        </p>
                        <p className="text-muted-foreground">
                          {describeSavedView(highlightedView)}
                        </p>
                      </>
                    ) : (
                      <p className="text-muted-foreground">
                        No view highlighted. Use the arrow keys to preview a saved view here.
                      </p>
                    )}
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="mt-1 min-h-11 w-full justify-start sm:min-h-9"
                    aria-expanded={viewHelpOpen}
                    aria-controls="views-shortcuts-help"
                    title="Keyboard shortcuts (Alt + H)"
                    aria-label={`${viewHelpOpen ? "Hide" : "Show"} keyboard shortcuts for the Views menu. Shortcut: Alt plus H.`}
                    onClick={toggleViewHelp}
                  >
                    <HelpCircle aria-hidden className="size-4" />
                    Keyboard shortcuts
                    {viewHelpOpen ? (
                      <ChevronUp aria-hidden className="ml-auto size-4" />
                    ) : (
                      <ChevronDown aria-hidden className="ml-auto size-4" />
                    )}
                  </Button>
                  {viewHelpOpen ? (
                    <dl
                      id="views-shortcuts-help"
                      className="text-support mt-1 space-y-1 rounded-md border border-border/60 p-2 text-muted-foreground motion-safe:transition-colors"
                    >
                      <div className="flex justify-between gap-2">
                        <dt>Navigate results</dt>
                        <dd className="text-foreground">Up / Down</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt>Page up / down results</dt>
                        <dd className="text-foreground">PageUp / PageDown</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt>First / last result</dt>
                        <dd className="text-foreground">Home / End (or Ctrl+Home / Ctrl+End)</dd>
                      </div>

                      <div className="flex justify-between gap-2">
                        <dt>Apply highlighted</dt>
                        <dd className="text-foreground">Enter</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt>Toggle this help</dt>
                        <dd className="text-foreground">Alt + H</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt>Pin / unpin highlighted</dt>
                        <dd className="text-foreground">Alt + P</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt>Rename highlighted</dt>
                        <dd className="text-foreground">Alt + R</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt>Rename inline (highlighted)</dt>
                        <dd className="text-foreground">Alt + N</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt>Save inline rename</dt>
                        <dd className="text-foreground">Ctrl / Cmd + Enter</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt>Cancel inline rename</dt>
                        <dd className="text-foreground">Escape</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt>Select / unselect highlighted</dt>
                        <dd className="text-foreground">Alt + S</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt>Select all matches</dt>
                        <dd className="text-foreground">Alt + A</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt>Delete selected views</dt>
                        <dd className="text-foreground">Alt + D</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt>Export views</dt>
                        <dd className="text-foreground">Alt + E</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt>Import views</dt>
                        <dd className="text-foreground">Alt + I</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt>Apply view 1–9</dt>
                        <dd className="text-foreground">Alt + 1–9</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt>Clear filter (empty state)</dt>
                        <dd className="text-foreground">Alt + C or Escape</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt>Focus search</dt>
                        <dd className="text-foreground">/</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt>Reset Views preferences</dt>
                        <dd className="text-foreground">Alt + Shift + R</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt>Focus search (anywhere)</dt>
                        <dd className="text-foreground">Alt + F</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt>Clear search</dt>
                        <dd className="text-foreground">Ctrl/Cmd + Backspace</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt>Close menu</dt>
                        <dd className="text-foreground">Escape</dd>
                      </div>
                    </dl>
                  ) : null}
                </div>
                {savedViews.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1 px-2 pb-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="min-h-11 sm:min-h-8"
                      title="Select all matches (Alt + A)"
                      aria-label={`Select all ${visibleViews.length} matching saved views. Shortcut: Alt plus A.`}
                      onClick={selectAllVisibleViews}
                      onKeyDown={(event) => {
                        if (event.key !== "Escape" && event.key !== "Tab") event.stopPropagation();
                      }}
                    >
                      <CheckSquare aria-hidden className="size-4" />
                      Select all
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="min-h-11 sm:min-h-8"
                      disabled={selectedViewIds.length === 0}
                      aria-label="Clear the saved views selection"
                      onClick={clearViewSelection}
                      onKeyDown={(event) => {
                        if (event.key !== "Escape" && event.key !== "Tab") event.stopPropagation();
                      }}
                    >
                      <X aria-hidden className="size-4" />
                      Clear
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="min-h-11 text-destructive sm:min-h-8"
                      disabled={selectedViewIds.length === 0}
                      title="Delete selected views (Alt + D)"
                      aria-label={`Delete ${selectedViewIds.length} selected saved views. Opens a confirmation dialog. Shortcut: Alt plus D.`}
                      onClick={requestBulkDelete}
                      onKeyDown={(event) => {
                        if (event.key !== "Escape" && event.key !== "Tab") event.stopPropagation();
                      }}
                    >
                      <Trash2 aria-hidden className="size-4" />
                      Delete selected
                    </Button>
                    <p role="status" aria-live="polite" className="text-support w-full text-muted-foreground">
                      {selectedViewIds.length === 0
                        ? "No saved views selected. Alt + S selects the highlighted view, Alt + A selects every match."
                        : `${selectedViewIds.length} saved view${selectedViewIds.length === 1 ? "" : "s"} selected.`}
                    </p>
                  </div>
                ) : null}
                {savedViews.length === 0 ? (
                  <p className="text-support px-2 py-1.5 text-muted-foreground">
                    No saved views yet. Use “Save current view…” below to create one.
                  </p>
                ) : visibleViews.length === 0 ? (
                  <div
                    role="status"
                    aria-live="polite"
                    className="text-support space-y-2 px-2 py-3 text-muted-foreground"
                  >
                    <p className="text-foreground font-medium">No views match “{viewSearch}”.</p>
                    <p>
                      All {savedViews.length} saved view{savedViews.length === 1 ? "" : "s"} are
                      filtered out. Clear the filter to see them again — Enter cannot apply a view
                      until one is highlighted.
                    </p>
                    <Button
                      ref={viewsEmptyClearRef}
                      type="button"
                      size="sm"
                      variant="outline"
                      className="min-h-11 w-full justify-center sm:min-h-9"
                      aria-keyshortcuts="Alt+C Escape"
                      aria-label={`Clear the saved views search “${viewSearch}” and show all ${savedViews.length} saved views. Shortcuts: Alt plus C, or Escape.`}
                      onClick={clearViewSearch}
                      onKeyDown={(event) => {
                        if (event.key !== "Tab") event.stopPropagation();
                        if (event.key === "Escape") {
                          // Escape in the empty state clears the filter rather than
                          // closing the whole menu.
                          event.preventDefault();
                          clearViewSearch();
                          setStatusMessage(
                            `Filter cleared with Escape. ${savedViews.length} saved view${savedViews.length === 1 ? "" : "s"} shown.`,
                          );
                        }
                      }}

                    >
                      <X aria-hidden className="size-4" />
                      Clear filter and show all views (Alt + C)
                    </Button>
                  </div>
                ) : (
                  <ul
                    ref={viewsListRef}
                    id="views-listbox"
                    role="listbox"
                    className="max-h-64 list-none overflow-y-auto overscroll-contain"
                    aria-label={`${visibleViews.length} matching saved views`}
                    onScroll={(event) => {
                      const top = event.currentTarget.scrollTop;
                      setViewsScrollY(top);
                      setPrefs((prev) =>
                        Math.abs(prev.viewScrollTop - top) < 8
                          ? prev
                          : { ...prev, viewScrollTop: top },
                      );
                    }}
                  >
                    {viewsVirtualized && viewWindow.start > 0 ? (
                      <li
                        aria-hidden
                        role="presentation"
                        style={{ height: viewWindow.start * VIEW_ROW_HEIGHT }}
                        className="shrink-0"
                      />
                    ) : null}
                    {windowedViews.map((view, windowIndex) => {
                      const viewIndex = viewWindow.start + windowIndex;
                      return (
                      <li
                        key={view.id}
                        role="presentation"
                        className="flex items-center gap-0.5 px-1"
                        style={
                          viewsVirtualized && inlineRenameId !== view.id
                            ? { height: VIEW_ROW_HEIGHT }
                            : undefined
                        }
                      >
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={selectedViewIds.includes(view.id)}
                          aria-label={`Select saved view ${view.name} for bulk actions. Shortcut: Alt plus S when highlighted.`}
                          tabIndex={-1}
                          className={cn(
                            "flex size-8 shrink-0 items-center justify-center rounded-md border border-border/60",
                            "focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none",
                            selectedViewIds.includes(view.id) && "border-primary text-primary",
                          )}
                          onClick={(event) => {
                            event.preventDefault();
                            toggleViewSelection(view.id);
                          }}
                          onKeyDown={(event) => {
                            if (event.key !== "Escape" && event.key !== "Tab")
                              event.stopPropagation();
                          }}
                        >
                          {selectedViewIds.includes(view.id) ? (
                            <Check aria-hidden className="size-4" />
                          ) : (
                            <Square aria-hidden className="size-3 text-muted-foreground" />
                          )}
                        </button>
                        {inlineRenameId === view.id ? (
                          <>
                            <Label htmlFor={`view-rename-${view.id}`} className="sr-only">
                              New name for saved view {view.name}
                            </Label>
                            <div className="flex min-w-0 flex-1 flex-col gap-1">
                              <Input
                                ref={inlineRenameRef}
                                id={`view-rename-${view.id}`}
                                autoFocus
                                className={cn(
                                  "h-9 min-w-0 w-full",
                                  inlineRenameError && "border-destructive",
                                )}
                                value={inlineRenameValue}
                                aria-invalid={inlineRenameError ? true : undefined}
                                aria-describedby={
                                  inlineRenameError ? `view-rename-error-${view.id}` : undefined
                                }
                                aria-label={`Rename saved view ${view.name}. Press Control or Command plus Enter, or Enter, to save the new name, or Escape to cancel.`}
                                onChange={(event) => {
                                  setInlineRenameValue(event.target.value);
                                  if (inlineRenameError) setInlineRenameError(null);
                                }}
                                onKeyDown={(event) => {
                                  if (event.key !== "Tab") event.stopPropagation();
                                  if (event.key === "Enter") {
                                    // Enter and Ctrl/Cmd + Enter both save.
                                    event.preventDefault();
                                    commitInlineRename();
                                  } else if (event.key === "Escape") {
                                    event.preventDefault();
                                    cancelInlineRename();
                                  }
                                }}
                              />
                              {inlineRenameError ? (
                                <p
                                  id={`view-rename-error-${view.id}`}
                                  role="alert"
                                  className="text-support text-destructive"
                                >
                                  {inlineRenameError}
                                </p>
                              ) : null}
                            </div>
                            <button
                              type="button"
                              tabIndex={-1}
                              className="flex size-9 shrink-0 items-center justify-center rounded-md text-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                              aria-label={`Save the new name for saved view ${view.name}`}
                              onClick={commitInlineRename}
                              onKeyDown={(event) => {
                                if (event.key !== "Escape" && event.key !== "Tab")
                                  event.stopPropagation();
                              }}
                            >
                              <Check aria-hidden className="size-4" />
                            </button>
                            <button
                              type="button"
                              tabIndex={-1}
                              className="flex size-9 shrink-0 items-center justify-center rounded-md focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                              aria-label={`Cancel renaming saved view ${view.name}`}
                              onClick={() => cancelInlineRename()}
                              onKeyDown={(event) => {
                                if (event.key !== "Escape" && event.key !== "Tab")
                                  event.stopPropagation();
                              }}
                            >
                              <X aria-hidden className="size-4" />
                            </button>
                          </>
                        ) : (
                          <DropdownMenuItem
                            id={`view-option-${view.id}`}
                            role="option"
                            className={cn(
                              "min-h-11 min-w-0 flex-1 sm:min-h-9",
                              "motion-safe:transition-colors motion-reduce:transition-none",
                              // Keyboard users must always see exactly where focus is.
                              "outline-none focus:ring-2 focus:ring-gold focus:ring-offset-1 focus:ring-offset-background",
                              "focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-1 focus-visible:ring-offset-background",
                              view.name === lastAppliedViewName &&
                                "text-primary ring-1 ring-inset ring-primary/50",
                              viewHighlightActive &&
                                viewIndex === viewHighlight &&
                                "bg-accent text-accent-foreground",
                              activeViewId === view.id &&
                                "border-l-2 border-primary pl-2 font-medium",
                            )}
                            aria-selected={viewHighlightActive && viewIndex === viewHighlight}
                            aria-label={`Apply saved view ${view.name}${selectedViewIds.includes(view.id) ? ". Selected for bulk actions" : ""}${viewIndex < 9 ? `. Shortcut Alt plus ${viewIndex + 1}` : ""}${view.name === lastAppliedViewName ? ". Last applied view" : ""}${cycleIndex === viewIndex ? ". Currently focused by keyboard cycle" : ""}`}
                            aria-describedby="views-help"
                            aria-current={
                              activeViewId === view.id ||
                              (!activeViewId && view.name === lastAppliedViewName)
                                ? "true"
                                : undefined
                            }
                            onFocus={() => {
                              // Keep the roving highlight in sync with DOM focus so
                              // Up/Down always continues from the focused row.
                              setViewHighlight(viewIndex);
                              setViewHighlightActive(true);
                            }}
                            onMouseEnter={() => {
                              if (viewHighlightActive && viewHighlight === viewIndex) return;
                              // Hover moves the highlight silently: the pointer user
                              // already sees it, and the aria-live message stays
                              // reserved for keyboard navigation.
                              hoverHighlightRef.current = true;
                              setViewHighlight(viewIndex);
                              setViewHighlightActive(true);
                            }}
                            onKeyDown={(event) => {
                              if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                                event.preventDefault();
                                event.stopPropagation();
                                // Arrows clamp at both ends: at an edge we announce
                                // "beginning/end of list" once and keep focus put.
                                const atEdge =
                                  event.key === "ArrowDown"
                                    ? viewIndex >= visibleViews.length - 1
                                    : viewIndex <= 0;
                                if (atEdge) {
                                  highlightMovedRef.current = true;
                                  setStatusMessage(
                                    edgeAnnouncement(
                                      event.key === "ArrowDown" ? "end" : "start",
                                      viewIndex,
                                      visibleViews.length,
                                      view.name,
                                    ),
                                  );
                                  return;
                                }
                                const next = viewIndex + (event.key === "ArrowDown" ? 1 : -1);
                                setViewHighlight(next);
                                setViewHighlightActive(true);
                                const target = visibleViews[next];
                                if (target) {
                                  // Virtualized rows may not exist yet: scroll the
                                  // target index into range first, then focus on the
                                  // next frame (retrying once after the re-render).
                                  const list = viewsListRef.current;
                                  if (list) {
                                    const top = next * VIEW_ROW_HEIGHT;
                                    if (top < list.scrollTop) list.scrollTop = top;
                                    else if (
                                      top + VIEW_ROW_HEIGHT >
                                      list.scrollTop + list.clientHeight
                                    )
                                      list.scrollTop =
                                        top + VIEW_ROW_HEIGHT - list.clientHeight;
                                  }
                                  const focusTarget = () =>
                                    document.getElementById(`view-option-${target.id}`);
                                  requestAnimationFrame(() => {
                                    const row = focusTarget();
                                    if (row) {
                                      row.focus();
                                      row.scrollIntoView({ block: "nearest" });
                                      return;
                                    }
                                    requestAnimationFrame(() => {
                                      const late = focusTarget();
                                      late?.focus();
                                      late?.scrollIntoView({ block: "nearest" });
                                    });
                                  });
                                }
                                return;
                              }
                              if (event.key === "Enter" || event.key === " ") {
                                event.preventDefault();
                                event.stopPropagation();
                                activateView(
                                  view.id,
                                  view.name,
                                  event.key === "Enter" ? "Enter" : "Space",
                                );
                              }
                            }}
                            onSelect={() => applyView(view.id)}
                          >
                            <span className="flex min-w-0 flex-1 items-center gap-1">
                              {view.pinned ? (
                                <Pin aria-hidden className="size-3 shrink-0 text-primary" />
                              ) : null}
                              <span className="truncate">{view.name}</span>
                              {activeViewId === view.id ||
                              (!activeViewId && view.name === lastAppliedViewName) ? (
                                // Applied state must not rely on colour alone: a check
                                // icon plus text label stays visible in forced-colors /
                                // high-contrast mode. currentColor keeps it legible and
                                // shrink-0 stops it from reflowing the row.
                                <span
                                  data-testid={`view-applied-${view.id}`}
                                  className="ml-auto flex shrink-0 items-center gap-1 text-support text-primary forced-colors:text-[CanvasText]"
                                >
                                  <Check aria-hidden className="size-3" />
                                  Applied
                                </span>
                              ) : null}
                            </span>
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem
                          className={cn(
                            "min-h-11 min-w-11 shrink-0 justify-center sm:min-h-9 sm:min-w-9",
                            view.pinned && "text-primary",
                          )}
                          aria-label={`${view.pinned ? "Unpin" : "Pin"} saved view ${view.name}${view.pinned ? "" : " so it stays at the top of the Views menu"}`}
                          aria-pressed={view.pinned}
                          onSelect={(event) => {
                            event.preventDefault();
                            toggleViewPin(view.id);
                          }}
                        >
                          {view.pinned ? (
                            <PinOff aria-hidden className="size-4" />
                          ) : (
                            <Pin aria-hidden className="size-4" />
                          )}
                        </DropdownMenuItem>
                        {/* One Edit button per row opens a menu with Rename, Duplicate and Delete. */}
                        <DropdownMenuSub>
                          <DropdownMenuSubTrigger
                            className="min-h-11 min-w-11 shrink-0 justify-center sm:min-h-9 sm:min-w-9"
                            aria-label={`Edit saved view ${view.name}: rename, duplicate or delete it. Shortcut: Alt plus N renames inline.`}
                          >
                            <Pencil aria-hidden className="size-4" />
                          </DropdownMenuSubTrigger>
                          <DropdownMenuSubContent>
                            <DropdownMenuItem
                              className="min-h-11 sm:min-h-9"
                              aria-label={`Rename saved view ${view.name} inline, without leaving the Views menu. Shortcut: Alt plus N.`}
                              onSelect={(event) => {
                                event.preventDefault();
                                startInlineRename(view.id);
                              }}
                            >
                              <Pencil aria-hidden className="size-4" />
                              Rename
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="min-h-11 sm:min-h-9"
                              aria-label={`Edit saved view ${view.name} in a dialog: change its name, description and filters`}
                              onSelect={(event) => {
                                event.preventDefault();
                                setViewsOpen(false);
                                setEditingViewDetails(view);
                              }}
                            >
                              <Pencil aria-hidden className="size-4" />
                              Edit details…
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="min-h-11 sm:min-h-9"
                              aria-label={`Duplicate saved view ${view.name}`}
                              onSelect={(event) => {
                                event.preventDefault();
                                duplicateView(view.id);
                              }}
                            >
                              <Copy aria-hidden className="size-4" />
                              Duplicate
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="min-h-11 text-destructive sm:min-h-9"
                              aria-label={`Delete saved view ${view.name}. Opens a confirmation dialog.`}
                              onSelect={(event) => {
                                event.preventDefault();
                                setViewsOpen(false);
                                setPendingDeleteViewId(view.id);
                                setStatusMessage(
                                  `Confirm deletion of saved view “${view.name}”, or cancel to keep it.`,
                                );
                              }}
                            >
                              <Trash2 aria-hidden className="size-4" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuSubContent>
                        </DropdownMenuSub>
                      </li>
                      );
                    })}
                    {viewsVirtualized && viewWindow.end < visibleViews.length ? (
                       <li
                         aria-hidden
                         role="presentation"
                        style={{
                          height: (visibleViews.length - viewWindow.end) * VIEW_ROW_HEIGHT,
                        }}
                        className="shrink-0"
                      />
                    ) : null}
                  </ul>
                )}
                <DropdownMenuSeparator />

                <DropdownMenuItem
                  aria-label="Save current view"
                  onSelect={() => {
                    setRenamingViewId(null);
                    setViewName("");
                    setSavingView(true);
                  }}
                >
                  Save current view…
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  aria-label="Export saved views to a JSON file. Shortcut: Alt plus E."
                  title="Export views (Alt + E)"
                  onSelect={() => exportViews()}
                >
                  <Upload aria-hidden className="size-4" />
                  Export views…
                  <span className="text-support ml-auto text-muted-foreground">Alt + E</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  aria-label="Import saved views from a JSON file. Shortcut: Alt plus I."
                  title="Import views (Alt + I)"
                  onSelect={() => {
                    requestAnimationFrame(() => importInputRef.current?.click());
                  }}
                >
                  <FileDown aria-hidden className="size-4" />
                  Import views…
                  <span className="text-support ml-auto text-muted-foreground">Alt + I</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  aria-label="Reset Views preferences: clears the saved search, ordering, pinned views, and last highlighted view. Shortcut: Alt plus Shift plus R."
                  title="Reset Views preferences (Alt + Shift + R)"
                  onSelect={(event) => {
                    event.preventDefault();
                    resetViewPrefs();
                  }}
                >
                  <RotateCcw aria-hidden className="size-4" />
                  Reset Views preferences
                  <span className="text-support ml-auto text-muted-foreground">Alt + Shift + R</span>
                </DropdownMenuItem>
                <p
                  className={`text-support mx-2 mb-1 rounded-md border border-dashed px-2 py-2 text-center ${
                    viewsDropActive
                      ? "border-gold text-gold"
                      : "border-border text-muted-foreground"
                  }`}
                >
                  {viewsDropActive
                    ? "Release to import this file"
                    : "…or drop a views JSON file anywhere in this menu"}
                </p>
              </DropdownMenuContent>

            </DropdownMenu>
            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              aria-label="Import saved views from a JSON file"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void stageImport(file);
              }}
            />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" variant="outline" aria-label="Row density">
                  <Rows3 aria-hidden className="size-4" />
                  {density === "compact" ? "Compact" : "Comfortable"}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuLabel>Row density</DropdownMenuLabel>
                <DropdownMenuCheckboxItem
                  checked={density === "comfortable"}
                  aria-label="Comfortable row density"
                  onCheckedChange={() => setDensity("comfortable")}
                >
                  Comfortable
                </DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem
                  checked={density === "compact"}
                  aria-label="Compact row density"
                  onCheckedChange={() => setDensity("compact")}
                >
                  Compact
                </DropdownMenuCheckboxItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" variant="outline">
                  <Columns3 aria-hidden className="size-4" />
                  Columns
                  <span className="sr-only">
                    {" "}
                    — choose which position fields are visible and their order
                  </span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-72">
                <DropdownMenuLabel>Visible fields &amp; order</DropdownMenuLabel>
                {columnOrder.map((id, index) => (
                  <div key={id} className="flex items-center gap-1 pr-1">
                    <DropdownMenuCheckboxItem
                      className="min-w-0 flex-1"
                      checked={shows(id)}
                      aria-label={`${labelOf(id)} column, position ${index + 1} of ${columnOrder.length}. Alt plus arrow up or down reorders.`}
                      onSelect={(event) => event.preventDefault()}
                      onCheckedChange={(checked) => toggleColumn(id, checked === true)}
                      onKeyDown={(event) => {
                        if (!event.altKey) return;
                        if (event.key === "ArrowUp") {
                          event.preventDefault();
                          nudgeColumn(id, -1);
                        } else if (event.key === "ArrowDown") {
                          event.preventDefault();
                          nudgeColumn(id, 1);
                        }
                      }}
                    >
                      {labelOf(id)}
                    </DropdownMenuCheckboxItem>
                    <DropdownMenuItem
                      className="min-h-9 min-w-9 shrink-0 justify-center"
                      data-col-move={`${id}:-1`}
                      disabled={index === 0}
                      aria-label={`Move ${labelOf(id)} column earlier`}
                      onSelect={(event) => {
                        event.preventDefault();
                        nudgeColumn(id, -1);
                      }}
                    >
                      <ChevronUp aria-hidden className="size-4" />
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      className="min-h-9 min-w-9 shrink-0 justify-center"
                      data-col-move={`${id}:1`}
                      disabled={index === columnOrder.length - 1}
                      aria-label={`Move ${labelOf(id)} column later`}
                      onSelect={(event) => {
                        event.preventDefault();
                        nudgeColumn(id, 1);
                      }}
                    >
                      <ChevronDown aria-hidden className="size-4" />
                    </DropdownMenuItem>
                  </div>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  aria-label="Reset visible columns and column order to defaults"
                  onSelect={() => resetColumns()}
                >
                  Reset columns
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button
              size="sm"
              variant="outline"
              aria-label="Reset table to defaults: filters, sort order, visible columns, column order, and row density"
              onClick={resetLayout}
            >
              <RotateCcw aria-hidden className="size-4" />
              Reset
            </Button>

            <PositionFormDialog />

          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:flex sm:flex-wrap sm:items-end">
          <Tabs value={statusFilter} onValueChange={(v) => setStatusFilter(v as StatusFilter)}>
            <TabsList aria-label="Filter positions by status" className="w-full sm:w-auto">
              <TabsTrigger value="all">All ({rows.length})</TabsTrigger>
              <TabsTrigger value="open">Open ({open.length})</TabsTrigger>
              <TabsTrigger value="closed">Closed ({rows.length - open.length})</TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="min-w-0 sm:max-w-xs sm:flex-1">
            <Label htmlFor="position-search" className="sr-only">
              Search positions
            </Label>
            <div className="relative">
              <Search
                aria-hidden
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                id="position-search"
                type="search"
                className="pl-9"
                placeholder="Search market, chain, notes…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          {/* Sort controls for small screens, where the table becomes a card list */}
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 lg:hidden">
            <div className="min-w-0">
              <Label htmlFor="position-sort" className="text-support text-muted-foreground">
                Sort by
              </Label>
              <Select
                value={sortKey}
                onValueChange={(value) => applySort(value as SortKey, defaultDirFor(value as SortKey))}
              >
                <SelectTrigger id="position-sort" className="mt-1 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SORT_COLUMNS.map((column) => (
                    <SelectItem key={column.key} value={column.key}>
                      {column.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              variant="outline"
              className="shrink-0"
              aria-label={`Sort direction: ${DIR_LABEL[sortKey][sortDir]}. Activate to reverse.`}
              onClick={() => applySort(sortKey, sortDir === "asc" ? "desc" : "asc")}
            >
              {sortDir === "asc" ? (
                <ArrowUp aria-hidden className="size-4" />
              ) : (
                <ArrowDown aria-hidden className="size-4" />
              )}
              <span className="truncate">{DIR_LABEL[sortKey][sortDir]}</span>
            </Button>
          </div>
        </div>

        <Panel as="div" className="mt-4 p-0">
          {query.isLoading ? (
            <LoadingState label="Loading positions" />
          ) : query.isError ? (
            <ErrorState
              title="Could not load positions"
              description={errorMessage(query.error, "The request failed")}
              action={
                <Button
                  size="sm"
                  variant="outline"
                  disabled={query.isFetching}
                  onClick={() => void query.refetch()}
                >
                  {query.isFetching ? "Retrying…" : "Retry"}
                </Button>
              }
            />
          ) : visible.length === 0 ? (
            rows.length === 0 ? (
              <EmptyState
                title="No positions yet"
                description="Use “Add position” to record your first entry."
              />
            ) : (
              <EmptyState
                title="No matching positions"
                description="Try a different search term or status filter."
                action={
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setSearch("");
                      setStatusFilter("all");
                    }}
                  >
                    Clear filters
                  </Button>
                }
              />
            )
          ) : (
            <div
              ref={scrollRef}
              className={virtualized ? "max-h-[70vh] overflow-y-auto" : undefined}
            >
              {isDesktop ? (
                <Table>
                  <caption className="sr-only">
                    Your positions, sorted by {SORT_COLUMNS.find((c) => c.key === sortKey)!.label},{" "}
                    {sortDir === "asc" ? "ascending" : "descending"}.
                  </caption>
                  <TableHeader>
                    <TableRow>
                      {sortHead("market")}
                      {shownColumns.map((id) =>
                        SORT_COLUMNS.some((c) => c.key === id) ? (
                          sortHead(id as SortKey)
                        ) : (
                          <TableHead
                            key={id}
                            className={NUMERIC_COLUMNS.includes(id) ? "text-right" : undefined}
                          >
                            {labelOf(id)}
                          </TableHead>
                        ),
                      )}

                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {padTop > 0 ? (
                      <TableRow aria-hidden>
                        <TableCell colSpan={columnCount} style={{ height: padTop, padding: 0 }} />
                      </TableRow>
                    ) : null}
                    {renderRows.map(renderTableRow)}
                    {padBottom > 0 ? (
                      <TableRow aria-hidden>
                        <TableCell colSpan={columnCount} style={{ height: padBottom, padding: 0 }} />
                      </TableRow>
                    ) : null}
                  </TableBody>
                </Table>
              ) : (
                <ul className="divide-y divide-border/60">
                  {padTop > 0 ? <li aria-hidden style={{ height: padTop }} /> : null}
                  {renderRows.map(renderCard)}
                  {padBottom > 0 ? <li aria-hidden style={{ height: padBottom }} /> : null}
                </ul>
              )}
            </div>
          )}
        </Panel>
      </section>

      <AlertDialog open={confirm !== null} onOpenChange={(open) => (open ? null : setConfirm(null))}>
        <AlertDialogContent>
          {confirm && confirmCopy ? (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>{confirmCopy.title}</AlertDialogTitle>
                <AlertDialogDescription>{confirmCopy.body(confirm.market)}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={runConfirmed}
                  className={
                    confirmCopy.destructive
                      ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      : undefined
                  }
                >
                  {confirmCopy.action}
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          ) : null}
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={pendingImport !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPendingImport(null);
            setStatusMessage("Saved views import cancelled. Nothing changed.");
            requestAnimationFrame(() => viewsTriggerRef.current?.focus());
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Import saved views?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingImport
                ? `“${pendingImport.fileName}” contains ${pendingImport.views.length} valid view${pendingImport.views.length === 1 ? "" : "s"}: ${pendingImport.added} will be added and ${pendingImport.replaced} existing view${pendingImport.replaced === 1 ? "" : "s"} with the same name will be replaced.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {pendingImport && pendingImport.warnings.length > 0 ? (
            <div
              role="alert"
              aria-live="assertive"
              className="text-support rounded-md border border-primary/40 bg-primary/10 p-3"
            >
              <p className="font-medium">Format warnings</p>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-muted-foreground">
                {pendingImport.warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {pendingImport ? (
            <p
              role="status"
              aria-live="polite"
              className="text-support rounded-md border border-border bg-muted/40 px-3 py-2 text-muted-foreground"
            >
              {summarizeImportConflicts(pendingImport.problems, pendingImport.rekeyed)}
            </p>
          ) : null}
          {pendingImport && pendingImport.problems.length > 0 ? (
            <div className="text-support rounded-md border border-border bg-muted/40 p-3">
              <p className="font-medium">
                {pendingImport.problems.length} entr
                {pendingImport.problems.length === 1 ? "y" : "ies"} will be skipped:
              </p>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-muted-foreground">
                {pendingImport.problems.slice(0, 6).map((problem) => (
                  <li key={`${problem.entry}-${problem.detail}`}>
                    {problem.entry} — {problem.detail}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmImport}>Import views</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={pendingDeleteViewId !== null}
        onOpenChange={(open) => {
          if (open) return;
          const view = savedViews.find((v) => v.id === pendingDeleteViewId);
          setPendingDeleteViewId(null);
          if (view) {
            // Reopen the menu with the originating row highlighted again.
            setPrefs((prev) => ({ ...prev, viewHighlightId: view.id }));
            setStatusMessage(
              `Deletion cancelled. Saved view “${view.name}” was kept and is highlighted again in the Views menu.`,
            );
            requestAnimationFrame(() => setViewsOpen(true));
            return;
          }
          requestAnimationFrame(() => viewsTriggerRef.current?.focus());
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this saved view?</AlertDialogTitle>
            <AlertDialogDescription>
              {`“${savedViews.find((v) => v.id === pendingDeleteViewId)?.name ?? ""}” will be removed from your saved views. Your current filters and columns stay as they are, and you can undo this straight after.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel aria-label="Cancel deletion and keep this saved view">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              aria-label="Confirm deletion of this saved view"
              onClick={() => {
                const id = pendingDeleteViewId;
                setPendingDeleteViewId(null);
                if (id) deleteView(id);
              }}
            >
              Delete view
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={bulkDeleteOpen}
        onOpenChange={(open) => {
          if (open) return;
          setBulkDeleteOpen(false);
          setStatusMessage(
            `Bulk deletion cancelled. ${selectedViewIds.length} saved view${selectedViewIds.length === 1 ? "" : "s"} kept and still selected.`,
          );
          requestAnimationFrame(() => setViewsOpen(true));
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete {selectedViewIds.length} selected saved view
              {selectedViewIds.length === 1 ? "" : "s"}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {`${savedViews
                .filter((v) => selectedViewIds.includes(v.id))
                .map((v) => `“${v.name}”`)
                .join(", ")} will be removed from your saved views. Your current filters and columns stay as they are, and an undo snackbar lets you restore them all straight after.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel aria-label="Cancel bulk deletion and keep the selected saved views">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              aria-label={`Confirm deletion of ${selectedViewIds.length} selected saved views`}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                setBulkDeleteOpen(false);
                bulkDeleteViews();
              }}
            >
              Delete selected
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>


      <Dialog
        open={savingView}
        onOpenChange={(open) => {
          setSavingView(open);
          if (!open) {
            const target = savedViews.find((v) => v.id === renamingViewId);
            if (target) {
              setStatusMessage(
                `Rename cancelled. Saved view “${target.name}” keeps its name. Focus returned to the saved view.`,
              );
            }
            setRenamingViewId(null);
            setViewNameError("");
          }
        }}

      >
        <DialogContent
          // Radix traps focus inside the dialog while open; on close we send focus
          // back to the saved view row it was opened from, or the Views button.
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            restoreRenameFocus();
          }}
        >
          <DialogHeader>
            <DialogTitle>{renamingViewId ? "Rename this view" : "Save this view"}</DialogTitle>
            <DialogDescription>
              {renamingViewId
                ? "Give this saved view a new name. Its filters, sort order, and visible columns stay the same."
                : "Stores the current status filter, search, sort order, and visible columns under a name you can switch back to instantly."}
            </DialogDescription>
          </DialogHeader>
          <div>
            <Label htmlFor="view-name">View name</Label>
            <Input
              id="view-name"
              className="mt-1"
              autoFocus
              maxLength={60}
              value={viewName}
              placeholder="e.g. Open longs by P/L"
              aria-invalid={viewNameError !== "" || undefined}
              aria-describedby="view-name-error"
              onChange={(event) => {
                setViewName(event.target.value);
                setViewNameError("");
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  saveCurrentView();
                }
              }}
            />
            <p
              id="view-name-error"
              role="alert"
              aria-live="assertive"
              className="text-support mt-1 text-destructive"
            >
              {viewNameError}
            </p>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              aria-label={
                renamingViewId
                  ? "Cancel rename and keep the current view name"
                  : "Cancel saving this view"
              }
              onClick={() => setSavingView(false)}
            >
              Cancel
            </Button>
            <Button
              disabled={viewName.trim() === ""}
              aria-label={
                renamingViewId
                  ? `Confirm rename to ${viewName.trim() || "new name"}`
                  : "Save this view"
              }
              onClick={saveCurrentView}
            >
              {renamingViewId ? "Rename view" : "Save view"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal editor for a saved view's name, description and filters. */}
      {/* Side panel listing previously applied views, reopenable with one click. */}
      <ViewHistoryDialog
        open={historyOpen}
        onOpenChange={setHistoryOpen}
        onReopen={reopenFromHistory}
      />

      <SavedViewEditDialog
        view={editingViewDetails}
        existingNames={savedViews.map((v) => v.name)}
        onOpenChange={(next) => {
          if (!next) setEditingViewDetails(null);
        }}
        onSave={(nextView) => {
          setPrefs((prev) => ({
            ...prev,
            savedViews: prev.savedViews.map((v) => (v.id === nextView.id ? nextView : v)),
            ...(prev.activeViewId === nextView.id
              ? {
                  sortKey: nextView.sortKey,
                  sortDir: nextView.sortDir,
                  statusFilter: nextView.statusFilter,
                  search: nextView.search,
                  hiddenColumns: nextView.hiddenColumns,
                  columnOrder: nextView.columnOrder,
                  lastAppliedViewName: nextView.name,
                }
              : {}),
          }));
          setStatusMessage(`Saved view “${nextView.name}” updated.`);
          toast.success(`Saved view “${nextView.name}” updated`);
        }}
      />




    </PageContainer>
  );
}
