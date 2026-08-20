import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Columns3,
  Download,
  Loader2,
  Search,
} from "lucide-react";
import { toast } from "sonner";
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
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  DEFAULT_HIDDEN_COLUMNS,
  POSITION_COLUMNS,
  type ColumnId,
} from "@/lib/positions-columns";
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
  usePositionsViewPrefs,
  type SortDir,
  type SortKey,
  type StatusFilter,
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
  const { sortKey, sortDir, statusFilter } = prefs;
  const search = prefs.search;
  const setSearch = (value: string) => setPrefs((prev) => ({ ...prev, search: value }));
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
  const [statusMessage, setStatusMessage] = useState("");
  const [isDesktop, setIsDesktop] = useState(false);
  const detailsRef = useRef<HTMLDivElement>(null);
  const userSelectedRef = useRef(false);

  const setStatusFilter = (value: StatusFilter) =>
    setPrefs((prev) => ({ ...prev, statusFilter: value }));

  const hiddenColumns = prefs.hiddenColumns;
  const shows = (id: ColumnId) => !hiddenColumns.includes(id);
  const toggleColumn = (id: ColumnId, visible: boolean) =>
    setPrefs((prev) => ({
      ...prev,
      hiddenColumns: visible
        ? prev.hiddenColumns.filter((c) => c !== id)
        : [...prev.hiddenColumns.filter((c) => c !== id), id],
    }));
  const resetColumns = () =>
    setPrefs((prev) => ({ ...prev, hiddenColumns: DEFAULT_HIDDEN_COLUMNS }));

  const applySort = (key: SortKey, dir: SortDir) => {
    setPrefs((prev) => ({ ...prev, sortKey: key, sortDir: dir }));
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
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" variant="outline">
                  <Columns3 aria-hidden className="size-4" />
                  Columns
                  <span className="sr-only">
                    {" "}
                    — choose which position fields are visible
                  </span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuLabel>Visible fields</DropdownMenuLabel>
                {POSITION_COLUMNS.map((column) => (
                  <DropdownMenuCheckboxItem
                    key={column.id}
                    checked={shows(column.id)}
                    onCheckedChange={(checked) => toggleColumn(column.id, checked === true)}
                  >
                    {column.label}
                  </DropdownMenuCheckboxItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuCheckboxItem checked={false} onCheckedChange={() => resetColumns()}>
                  Reset to defaults
                </DropdownMenuCheckboxItem>
              </DropdownMenuContent>
            </DropdownMenu>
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
            <>
              {/* Mobile / tablet: fluid card list, no horizontal scrolling */}
              <ul className="divide-y divide-border/60 lg:hidden">
                {visible.map((row) => {
                  const value = pnl(row);
                  const rowBusy = mutating && pendingId === row.id;
                  const isSelected = selectedId === row.id;
                  return (
                    <li key={row.id} className={`p-4 ${rowBusy ? "opacity-60" : ""}`}>
                      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                        <div className="min-w-0">
                          <button
                            type="button"
                            className="max-w-full truncate rounded-sm text-card-title underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                            data-row-trigger={row.id}
                            aria-expanded={isSelected}
                            aria-controls={isSelected ? "position-details" : undefined}
                            onClick={() => selectRow(row.id)}
                          >
                            {row.market}
                            <span className="sr-only">
                              {isSelected ? " — hide details" : " — show details"}
                            </span>
                          </button>
                          <p className="text-support mt-1 truncate text-muted-foreground">
                            {row.chain} · <span className="capitalize">{row.side}</span> ·{" "}
                            {shortDate(row.created_at)}
                          </p>
                        </div>
                        <Badge
                          variant={row.status === "open" ? "default" : "secondary"}
                          className="shrink-0"
                        >
                          {row.status}
                        </Badge>
                      </div>

                      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 min-[420px]:grid-cols-4">
                        <div className="min-w-0">
                          <dt className="text-support text-muted-foreground">Size</dt>
                          <dd className="tabular-nums">{row.size}</dd>
                        </div>
                        <div className="min-w-0">
                          <dt className="text-support text-muted-foreground">Entry</dt>
                          <dd className="truncate tabular-nums">{money(row.entry_price)}</dd>
                        </div>
                        <div className="min-w-0">
                          <dt className="text-support text-muted-foreground">Current</dt>
                          <dd className="truncate tabular-nums">
                            {row.current_price == null ? "—" : money(row.current_price)}
                          </dd>
                        </div>
                        <div className="min-w-0">
                          <dt className="text-support text-muted-foreground">P/L</dt>
                          <dd className="truncate tabular-nums">
                            {value == null ? "—" : money(value)}
                          </dd>
                        </div>
                      </dl>

                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={rowBusy}
                          onClick={() =>
                            setConfirm({
                              kind: row.status === "open" ? "close" : "reopen",
                              id: row.id,
                              market: row.market,
                            })
                          }
                        >
                          {rowBusy && statusMutation.isPending
                            ? "Saving…"
                            : row.status === "open"
                              ? "Close"
                              : "Reopen"}
                          <span className="sr-only"> {row.market}</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={rowBusy}
                          onClick={() =>
                            setConfirm({ kind: "delete", id: row.id, market: row.market })
                          }
                        >
                          {rowBusy && deleteMutation.isPending ? "Removing…" : "Delete"}
                          <span className="sr-only"> {row.market}</span>
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {/* Desktop: full sortable table */}
              <div className="hidden w-full lg:block">
                <Table>
                  <caption className="sr-only">
                    Your positions, sorted by{" "}
                    {SORT_COLUMNS.find((c) => c.key === sortKey)!.label},{" "}
                    {sortDir === "asc" ? "ascending" : "descending"}.
                  </caption>
                  <TableHeader>
                    <TableRow>
                      {sortHead("market")}
                      <TableHead>Chain</TableHead>
                      <TableHead>Side</TableHead>
                      {sortHead("size")}
                      <TableHead className="text-right">Entry</TableHead>
                      <TableHead className="text-right">Current</TableHead>
                      {sortHead("pnl")}
                      {sortHead("created_at")}
                      {sortHead("status")}
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visible.map((row) => {
                      const value = pnl(row);
                      const rowBusy = mutating && pendingId === row.id;
                      const isSelected = selectedId === row.id;
                      return (
                        <TableRow
                          key={row.id}
                          data-state={isSelected ? "selected" : undefined}
                          className={rowBusy ? "opacity-60" : undefined}
                        >
                          <TableCell className="font-medium">
                            <button
                              type="button"
                              className="rounded-sm underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                              data-row-trigger={row.id}
                            aria-expanded={isSelected}
                              aria-controls={isSelected ? "position-details" : undefined}
                              onClick={() => selectRow(row.id)}
                            >
                              {row.market}
                              <span className="sr-only">
                                {isSelected ? " — hide details" : " — show details"}
                              </span>
                            </button>
                          </TableCell>
                          <TableCell>{row.chain}</TableCell>
                          <TableCell className="capitalize">{row.side}</TableCell>
                          <TableCell className="text-right tabular-nums">{row.size}</TableCell>
                          <TableCell className="text-right tabular-nums">
                            {money(row.entry_price)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {row.current_price == null ? "—" : money(row.current_price)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {value == null ? "—" : money(value)}
                          </TableCell>
                          <TableCell className="whitespace-nowrap">
                            {shortDate(row.created_at)}
                          </TableCell>
                          <TableCell>
                            <Badge variant={row.status === "open" ? "default" : "secondary"}>
                              {row.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={rowBusy}
                                onClick={() =>
                                  setConfirm({
                                    kind: row.status === "open" ? "close" : "reopen",
                                    id: row.id,
                                    market: row.market,
                                  })
                                }
                              >
                                {rowBusy && statusMutation.isPending
                                  ? "Saving…"
                                  : row.status === "open"
                                    ? "Close"
                                    : "Reopen"}
                                <span className="sr-only"> {row.market}</span>
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={rowBusy}
                                onClick={() =>
                            setConfirm({ kind: "delete", id: row.id, market: row.market })
                          }
                              >
                                {rowBusy && deleteMutation.isPending ? "Removing…" : "Delete"}
                                <span className="sr-only"> {row.market}</span>
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </>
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
    </PageContainer>
  );
}
