import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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

function PositionsPage() {
  const fetchPositions = useServerFn(listPositions);
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["positions"],
    queryFn: () => fetchPositions(),
  });

  const toggle = useServerFn(setPositionStatus);
  const remove = useServerFn(deletePosition);

  const statusMutation = useMutation({
    mutationFn: (input: { id: string; status: "open" | "closed" }) => toggle({ data: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["positions"] }),
    onError: () => toast.error("Could not update the position"),
  });

  const deleteMutation = useMutation({
    mutationFn: (input: { id: string }) => remove({ data: input }),
    onSuccess: () => {
      toast.success("Position removed");
      return queryClient.invalidateQueries({ queryKey: ["positions"] });
    },
    onError: () => toast.error("Could not remove the position"),
  });

  const rows = query.data ?? [];
  const open = rows.filter((row) => row.status === "open");
  const exposure = open.reduce((total, row) => {
    const price = row.current_price ?? row.entry_price;
    return total + price * row.size * (row.side === "short" ? -1 : 1);
  }, 0);
  const unrealised = open.reduce((total, row) => total + (pnl(row) ?? 0), 0);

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

      <section aria-labelledby="positions-table" className="min-w-0">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <SectionHeader
            id="positions-table"
            title="Position ledger"
            description="On small screens this table scrolls inside its own container only."
          />
          <PositionFormDialog />
        </div>

        <Panel as="div" className="mt-4 p-0">
          {query.isLoading ? (
            <LoadingState label="Loading positions" />
          ) : query.isError ? (
            <ErrorState
              title="Could not load positions"
              description="Please retry in a moment."
            />
          ) : (
            <div className="w-full overflow-x-auto">
              <Table className="min-w-[46rem]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Market</TableHead>
                    <TableHead>Chain</TableHead>
                    <TableHead>Side</TableHead>
                    <TableHead>Size</TableHead>
                    <TableHead>Entry</TableHead>
                    <TableHead>Current</TableHead>
                    <TableHead>P/L</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={9} className="p-0">
                        <EmptyState
                          title="No positions yet"
                          description="Use “Add position” to record your first entry."
                        />
                      </TableCell>
                    </TableRow>
                  ) : (
                    rows.map((row) => {
                      const value = pnl(row);
                      return (
                        <TableRow key={row.id}>
                          <TableCell className="font-medium">{row.market}</TableCell>
                          <TableCell>{row.chain}</TableCell>
                          <TableCell className="capitalize">{row.side}</TableCell>
                          <TableCell>{row.size}</TableCell>
                          <TableCell>{money(row.entry_price)}</TableCell>
                          <TableCell>
                            {row.current_price == null ? "—" : money(row.current_price)}
                          </TableCell>
                          <TableCell>{value == null ? "—" : money(value)}</TableCell>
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
                                disabled={statusMutation.isPending}
                                onClick={() =>
                                  statusMutation.mutate({
                                    id: row.id,
                                    status: row.status === "open" ? "closed" : "open",
                                  })
                                }
                              >
                                {row.status === "open" ? "Close" : "Reopen"}
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={deleteMutation.isPending}
                                onClick={() => deleteMutation.mutate({ id: row.id })}
                              >
                                Delete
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
