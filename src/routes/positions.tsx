import { createFileRoute } from "@tanstack/react-router";
import { PageContainer } from "@/components/layout/AppShell";
import { EmptyState, Panel, SectionHeader, StatCard } from "@/components/common/panels";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const Route = createFileRoute("/positions")({
  head: () => ({
    meta: [
      { title: "Positions — PZT Web3 Signal Lab" },
      {
        name: "description",
        content:
          "Monitor open exposure and position structure across chains. Foundation interface, no live execution.",
      },
      { property: "og:title", content: "Positions — PZT Web3 Signal Lab" },
      {
        property: "og:description",
        content: "Position monitoring foundation for the PZT Web3 Signal Lab workspace.",
      },
    ],
  }),
  component: PositionsPage,
});

function PositionsPage() {
  return (
    <PageContainer
      eyebrow="Positions"
      title="Exposure monitoring"
      description="No positions can exist in this phase: execution, custody and market connectivity are intentionally disabled."
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Open positions" value="0" hint="Monitoring only" />
        <StatCard label="Net exposure" value="—" hint="Requires wallet connection" />
        <StatCard label="Unrealised P/L" value="—" hint="Requires market data" />
      </div>

      <section aria-labelledby="positions-table" className="min-w-0">
        <SectionHeader
          id="positions-table"
          title="Position ledger"
          description="On small screens this table scrolls inside its own container only."
        />
        <Panel as="div" className="mt-4 p-0">
          <div className="w-full overflow-x-auto">
            <Table className="min-w-[42rem]">
              <TableHeader>
                <TableRow>
                  <TableHead>Market</TableHead>
                  <TableHead>Chain</TableHead>
                  <TableHead>Size</TableHead>
                  <TableHead>Entry</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell colSpan={5} className="p-0">
                    <EmptyState
                      title="No positions"
                      description="Position records will appear once monitoring integrations are enabled."
                    />
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </Panel>
      </section>
    </PageContainer>
  );
}
