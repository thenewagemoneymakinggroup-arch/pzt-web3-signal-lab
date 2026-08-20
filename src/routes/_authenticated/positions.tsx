import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ArrowUpDown, Loader2, Search } from "lucide-react";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  deletePosition,
  listPositions,
  setPositionStatus,
  type PositionRow,
} from "@/lib/positions.functions";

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

function pnl(row: PositionRow) {
  if (row.current_price == null) return null;
  const delta = (row.current_price - row.entry_price) * row.size;
  return row.side === "short" ? -delta : delta;
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? `${fallback}: ${error.message}` : `${fallback}.`;
}

type StatusFilter = "all" | "open" | "closed";

type SortKey = "status" | "market" | "size" | "created_at" | "pnl";
type SortDir = "asc" | "desc";

const SORT_COLUMNS: { key: SortKey; label: string; numeric?: boolean }[] = [
  { key: "market", label: "Market" },
  { key: "size", label: "Size", numeric: true },
  { key: "created_at", label: "Opened" },
  { key: "pnl", label: "P/L", numeric: true },
  { key: "status", label: "Status" },
];

const shortDate = (value: string) =>
  new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(
    new Date(value),
  );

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

function PositionsPage() {
  const fetchPositions = useServerFn(listPositions);
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>("created_at");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  const toggleSort = (key: SortKey) => {
    if (key === sortKey) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "market" || key === "status" ? "asc" : "desc");
    }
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
              ? `, sorted ${sortDir === "asc" ? "ascending" : "descending"}`
              : ", not sorted"}
          </span>
        </button>
      </TableHead>
    );
  };

  const query = useQuery({
    queryKey: ["positions"],
    queryFn: () => fetchPositions(),
  });

  const toggle = useServerFn(setPositionStatus);
  const remove = useServerFn(deletePosition);

  const statusMutation = useMutation({
    mutationFn: (input: { id: string; status: "open" | "closed" }) => toggle({ data: input }),
    onMutate: (input) => setPendingId(input.id),
    onSuccess: async (_data, input) => {
      toast.success(input.status === "closed" ? "Position closed" : "Position reopened");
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
    mutationFn: (input: { id: string }) => remove({ data: input }),
    onMutate: (input) => setPendingId(input.id),
    onSuccess: async (_data, input) => {
      toast.success("Position removed");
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
    return filtered.sort((a, b) => compareRows(a, b, sortKey) * factor);
  }, [rows, statusFilter, term, sortKey, sortDir]);

  const selected = rows.find((row) => row.id === selectedId) ?? null;
  const mutating = statusMutation.isPending || deleteMutation.isPending;

  return (
    <PageContainer
      eyebrow="Positions"
      title="Exposure monitoring"
      description="Positions you record are stored to your account. Prices are entered manually — live market feeds and execution remain placeholders."
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Open positions" value={String(open.length)} hint="Your records" />
        <StatCard label="Net exposure" value={money(exposure)} hint="Long minus short" />
        <StatCard
          label="Unrealised P/L"
          value={money(unrealised)}
          hint="Needs a current price"
        />
      </div>

      {selected ? (
        <PositionDetailsPanel position={selected} onClose={() => setSelectedId(null)} />
      ) : null}

      <section aria-labelledby="positions-table" className="min-w-0">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <SectionHeader
            id="positions-table"
            title="Position ledger"
            description="Filter by status, search your records, and select a row for a full breakdown."
          />
          <div className="flex items-center gap-2">
            {query.isFetching && !query.isLoading ? (
              <Loader2 aria-hidden className="size-4 animate-spin text-gold" />
            ) : null}
            <PositionFormDialog />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-end gap-3">
          <Tabs value={statusFilter} onValueChange={(v) => setStatusFilter(v as StatusFilter)}>
            <TabsList aria-label="Filter positions by status">
              <TabsTrigger value="all">All ({rows.length})</TabsTrigger>
              <TabsTrigger value="open">Open ({open.length})</TabsTrigger>
              <TabsTrigger value="closed">Closed ({rows.length - open.length})</TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="min-w-0 flex-1 sm:max-w-xs">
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
          ) : (
            <div className="w-full overflow-x-auto">
              <Table className="min-w-[46rem]">
                <TableHeader>
                  <TableRow>
                    {sortHead("market")}
                    <TableHead>Chain</TableHead>
                    <TableHead>Side</TableHead>
                    {sortHead("size")}
                    <TableHead>Entry</TableHead>
                    <TableHead>Current</TableHead>
                    {sortHead("pnl")}
                    {sortHead("created_at")}
                    {sortHead("status")}
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visible.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={10} className="p-0">
                        {rows.length === 0 ? (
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
                        )}
                      </TableCell>
                    </TableRow>
                  ) : (
                    visible.map((row) => {
                      const value = pnl(row);
                      const rowBusy = mutating && pendingId === row.id;
                      return (
                        <TableRow
                          key={row.id}
                          data-state={selectedId === row.id ? "selected" : undefined}
                          className={rowBusy ? "opacity-60" : undefined}
                        >
                          <TableCell className="font-medium">
                            <button
                              type="button"
                              className="rounded-sm underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                              aria-pressed={selectedId === row.id}
                              onClick={() =>
                                setSelectedId((prev) => (prev === row.id ? null : row.id))
                              }
                            >
                              {row.market}
                            </button>
                          </TableCell>
                          <TableCell>{row.chain}</TableCell>
                          <TableCell className="capitalize">{row.side}</TableCell>
                          <TableCell className="text-right">{row.size}</TableCell>
                          <TableCell>{money(row.entry_price)}</TableCell>
                          <TableCell>
                            {row.current_price == null ? "—" : money(row.current_price)}
                          </TableCell>
                          <TableCell className="text-right">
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
                                  statusMutation.mutate({
                                    id: row.id,
                                    status: row.status === "open" ? "closed" : "open",
                                  })
                                }
                              >
                                {rowBusy && statusMutation.isPending
                                  ? "Saving…"
                                  : row.status === "open"
                                    ? "Close"
                                    : "Reopen"}
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={rowBusy}
                                onClick={() => deleteMutation.mutate({ id: row.id })}
                              >
                                {rowBusy && deleteMutation.isPending ? "Removing…" : "Delete"}
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </Panel>
      </section>
    </PageContainer>
  );
}
