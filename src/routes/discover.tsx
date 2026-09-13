import { createFileRoute } from "@tanstack/react-router";
import { PageContainer } from "@/components/layout/AppShell";
import { SavedViewsMenu } from "@/components/views/SavedViewsMenu";
import {
  EmptyState,
  Panel,
  PlaceholderBlock,
  SectionHeader,
  StatusDot,
} from "@/components/common/panels";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/discover")({
  head: () => ({
    meta: [
      { title: "Discover — Crypto, Forex & DeFi Research" },
      {
        name: "description",
        content:
          "Research crypto assets, forex pairs and DeFi pools across Solana, BNB Smart Chain, Base, Arbitrum, Sui and Polygon.",
      },
      { property: "og:title", content: "Discover — Crypto, Forex & DeFi Research" },
      {
        property: "og:description",
        content:
          "Asset, pair and liquidity-pool discovery with risk information and AI research for the PZT Web3 Signal Lab.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DiscoverPage,
});

/** Architecturally configurable supported networks. */
const NETWORKS = ["Solana", "BNB Smart Chain", "Base", "Arbitrum", "Sui", "Polygon"] as const;

const POOL_TYPES = ["AMM", "CLMM", "DLMM", "Stablecoin pools"] as const;

const POOL_METRICS = [
  "Protocol / provider",
  "Network",
  "Liquidity",
  "TVL",
  "Volume",
  "Fees",
  "APR / APY where available",
  "Pool age",
  "Transaction count",
  "Participants",
  "Trend",
  "Risk information",
] as const;

function DiscoverPage() {
  return (
    <PageContainer
      eyebrow="Discover"
      title="Market intelligence"
      description="Three research areas: crypto, forex and DeFi. Search happens once, on Home — results open the matching area here."
      actions={<SavedViewsMenu surface="Discover" />}
    >
      <Tabs defaultValue="crypto" className="min-w-0">
        <TabsList aria-label="Research areas" className="w-full max-w-full overflow-x-auto">
          <TabsTrigger value="crypto" className="min-h-11 flex-1">
            Crypto
          </TabsTrigger>
          <TabsTrigger value="forex" className="min-h-11 flex-1">
            Forex
          </TabsTrigger>
          <TabsTrigger value="defi" className="min-h-11 flex-1">
            DeFi
          </TabsTrigger>
        </TabsList>

        <TabsContent value="crypto" className="mt-6 flex flex-col gap-[var(--space-section)]">
          <section aria-labelledby="crypto-area" className="min-w-0">
            <SectionHeader
              id="crypto-area"
              title="Crypto assets and pairs"
              description="Price, market cap, volume, charts and trends, with AI research on any supported asset."
              action={<StatusDot tone="warning" label="Market data not connected" />}
            />
            <Panel as="div" className="mt-4">
              <EmptyState
                title="No market data source connected"
                description="Prices, volumes and charts appear only from a connected data provider. No values are simulated."
              />
            </Panel>
          </section>
        </TabsContent>

        <TabsContent value="forex" className="mt-6 flex flex-col gap-[var(--space-section)]">
          <section aria-labelledby="forex-area" className="min-w-0">
            <SectionHeader
              id="forex-area"
              title="Forex pairs"
              description="Pair discovery, charts, market context and AI analysis."
              action={<StatusDot tone="warning" label="Market data not connected" />}
            />
            <Panel as="div" className="mt-4">
              <EmptyState
                title="No forex feed connected"
                description="Pair quotes and charts require a connected feed. Timestamps and data status are shown on every result."
              />
            </Panel>
          </section>
        </TabsContent>

        <TabsContent value="defi" className="mt-6 flex flex-col gap-[var(--space-section)]">
          <section aria-labelledby="defi-networks" className="min-w-0">
            <SectionHeader
              id="defi-networks"
              title="Supported networks"
              description="Pool discovery is scoped to the approved networks and remains configurable."
            />
            <ul className="mt-4 flex flex-wrap gap-2">
              {NETWORKS.map((network) => (
                <li
                  key={network}
                  className="rounded-full border border-border bg-elevated/40 px-3 py-1.5 text-sm"
                >
                  {network}
                </li>
              ))}
            </ul>
            <ul className="mt-3 flex flex-wrap gap-2">
              {POOL_TYPES.map((type) => (
                <li
                  key={type}
                  className="rounded-full border border-gold/30 px-3 py-1.5 text-sm text-gold"
                >
                  {type}
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="defi-pools" className="min-w-0">
            <SectionHeader
              id="defi-pools"
              title="Pool discovery"
              description="Selecting a pool leads into S Deploy for a single position, or M Deploy to apply one strategy across several pools."
              action={<StatusDot tone="warning" label="On-chain data not connected" />}
            />
            <Panel as="div" className="mt-4">
              <EmptyState
                title="No pools to show"
                description="Pools, liquidity, TVL and fee data are read from connected on-chain and protocol sources only."
              />
            </Panel>
          </section>

          <section aria-labelledby="defi-metrics" className="min-w-0">
            <SectionHeader
              id="defi-metrics"
              title="What every pool will show"
              description="A consistent, comparable structure with risk information on each pool."
            />
            <Panel as="div" className="mt-4">
              <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {POOL_METRICS.map((metric) => (
                  <li
                    key={metric}
                    className="min-w-0 truncate rounded-lg border border-border bg-elevated/40 px-3 py-2 text-sm"
                  >
                    {metric}
                  </li>
                ))}
              </ul>
            </Panel>
          </section>

          <section aria-labelledby="defi-research" className="min-w-0">
            <SectionHeader id="defi-research" title="AI research" />
            <Panel as="div" className="mt-4">
              <PlaceholderBlock
                title="Pool research not connected"
                note="AI research separates raw data, analysis, signal, risk and education, and never presents analysis as market data."
              />
            </Panel>
          </section>
        </TabsContent>
      </Tabs>
    </PageContainer>
  );
}
