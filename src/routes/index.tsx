import { createFileRoute } from "@tanstack/react-router";
import { PageContainer } from "@/components/layout/AppShell";
import {
  EmptyState,
  Panel,
  PlaceholderBlock,
  SectionHeader,
  StatCard,
  StatusDot,
} from "@/components/common/panels";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "PZT Web3 Signal Lab — Market & AI Signal Dashboard" },
      {
        name: "description",
        content:
          "Premium non-custodial multi-chain market intelligence and AI signal workspace by PZT Global Holdings Limited.",
      },
      { property: "og:title", content: "PZT Web3 Signal Lab — Market & AI Signal Dashboard" },
      {
        property: "og:description",
        content:
          "Institutional-grade Web3 market intelligence, AI signal analysis and portfolio monitoring.",
      },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  return (
    <PageContainer
      eyebrow="Home"
      title="Signal Lab overview"
      description="Structural foundation. No market feeds, AI engines or wallets are connected in this phase."
      actions={
        <>
          <Badge variant="outline" className="border-gold/40 text-gold">
            Foundation build
          </Badge>
          <Button variant="secondary" className="h-11">
            Configure workspace
          </Button>
        </>
      }
    >
      <section aria-labelledby="market-overview" className="min-w-0">
        <SectionHeader
          id="market-overview"
          title="Market overview"
          description="Multi-chain and forex market context will render here."
          action={<StatusDot tone="warning" label="Feeds pending" />}
        />
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Total market cap" value="—" hint="Awaiting market data source" />
          <StatCard label="24h volume" value="—" hint="Awaiting market data source" />
          <StatCard label="Liquidity index" value="—" hint="Liquidity intelligence pending" />
          <StatCard label="Volatility regime" value="—" hint="Model not connected" tone="gold" />
        </div>
      </section>

      <div className="grid min-w-0 grid-cols-1 gap-[var(--space-section)] lg:grid-cols-3">
        <section aria-labelledby="portfolio" className="min-w-0 lg:col-span-2">
          <SectionHeader
            id="portfolio"
            title="Portfolio & account summary"
            description="Read-only monitoring of connected non-custodial wallets."
          />
          <Panel as="div" className="mt-4">
            <EmptyState
              title="No wallet connected"
              description="Connect a wallet in a later phase to monitor balances and exposure. PZT never takes custody."
            />
          </Panel>
        </section>

        <section aria-labelledby="ai-signals" className="min-w-0">
          <SectionHeader
            id="ai-signals"
            title="AI signal overview"
            description="Signal confidence and rationale surface here."
          />
          <Panel as="div" className="mt-4">
            <PlaceholderBlock
              title="Signal engine not connected"
              note="No signals are generated or displayed in this foundation phase."
              height="lg"
            />
          </Panel>
        </section>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-[var(--space-section)] md:grid-cols-2">
        <section aria-labelledby="intelligence" className="min-w-0">
          <SectionHeader id="intelligence" title="Market intelligence" />
          <Panel as="div" className="mt-4">
            <PlaceholderBlock
              title="Research modules"
              note="Crypto, forex and liquidity intelligence panels will mount here."
            />
          </Panel>
        </section>

        <section aria-labelledby="activity" className="min-w-0">
          <SectionHeader id="activity" title="Recent activity" />
          <Panel as="div" className="mt-4">
            <EmptyState
              title="No activity yet"
              description="Account and workspace events will appear in this timeline."
            />
          </Panel>
        </section>
      </div>

      <section aria-labelledby="risk" className="min-w-0">
        <SectionHeader
          id="risk"
          title="Risk & system status"
          description="Operational transparency for every connected subsystem."
        />
        <Panel as="div" className="mt-4">
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {[
              ["Market data", "warning", "Not connected"],
              ["AI signal engine", "warning", "Not connected"],
              ["Wallet adapters", "warning", "Not connected"],
              ["Autonomy controls", "muted", "Disabled by design"],
              ["Payments & billing", "muted", "Not enabled"],
              ["Application shell", "positive", "Operational"],
            ].map(([name, tone, state]) => (
              <li
                key={name}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-lg border border-border bg-elevated/40 px-3 py-3"
              >
                <span className="truncate text-sm font-medium">{name}</span>
                <StatusDot tone={tone as "positive" | "warning" | "muted"} label={state} />
              </li>
            ))}
          </ul>
        </Panel>
      </section>
    </PageContainer>
  );
}
