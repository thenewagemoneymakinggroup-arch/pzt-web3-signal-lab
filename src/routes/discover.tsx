import { useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Bookmark } from "lucide-react";
import { toast } from "sonner";
import { PageContainer } from "@/components/layout/AppShell";
import { SavedViewsMenu } from "@/components/views/SavedViewsMenu";
import {
  EmptyState,
  Panel,
  PlaceholderBlock,
  SectionHeader,
  StatusDot,
} from "@/components/common/panels";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PriceChart } from "@/components/discover/PriceChart";
import { DefiDashboard } from "@/components/defi/DefiDashboard";
import { feedLabel, useDefiMarketFeed } from "@/lib/market-data";
import {
  DEFAULT_DEFI,
  DEFAULT_REPORT,
  newViewId,
  usePositionsViewPrefs,
  type DefiNetwork,
  type DefiPoolType,
  type DefiSettings,
  type DefiSort,
  type DefiTimeframe,
  type SavedView,
} from "@/lib/positions-view-prefs";
import { useSavedViewsSync } from "@/lib/saved-views-sync";

export const Route = createFileRoute("/discover")({
  head: () => ({
    meta: [
      { title: "Discover — Crypto, Forex & DeFi Research" },
      {
        name: "description",
        content:
          "Research crypto assets, forex pairs and DeFi pools across Solana, BNB Smart Chain, Base, Arbitrum, Sui and Polygon, with price charts and saved DeFi views.",
      },
      { property: "og:title", content: "Discover — Crypto, Forex & DeFi Research" },
      {
        property: "og:description",
        content:
          "Asset, pair and liquidity-pool discovery with price charts, pool metrics, risk information and saved DeFi views.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DiscoverPage,
});

/** Architecturally configurable supported networks. */
const NETWORKS: { value: DefiNetwork; label: string }[] = [
  { value: "all", label: "All networks" },
  { value: "Solana", label: "Solana" },
  { value: "BNB Smart Chain", label: "BNB Smart Chain" },
  { value: "Base", label: "Base" },
  { value: "Arbitrum", label: "Arbitrum" },
  { value: "Sui", label: "Sui" },
  { value: "Polygon", label: "Polygon" },
];

const POOL_TYPES: { value: DefiPoolType; label: string }[] = [
  { value: "all", label: "All pool types" },
  { value: "AMM", label: "AMM" },
  { value: "CLMM", label: "CLMM" },
  { value: "DLMM", label: "DLMM" },
  { value: "Stablecoin", label: "Stablecoin pools" },
];

const SORTS: { value: DefiSort; label: string }[] = [
  { value: "liquidity", label: "Liquidity" },
  { value: "volume", label: "Volume" },
  { value: "fees", label: "Fees" },
  { value: "age", label: "Pool age" },
];

const TIMEFRAMES: { value: DefiTimeframe; label: string }[] = [
  { value: "24h", label: "24 hours" },
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
];

const labelOf = <T extends string>(list: { value: T; label: string }[], value: T) =>
  list.find((item) => item.value === value)?.label ?? value;

function DiscoverPage() {
  const { prefs, setPrefs, hydrated } = usePositionsViewPrefs();
  useSavedViewsSync(prefs, setPrefs, hydrated);
  const appliedView = prefs.savedViews.find((v) => v.id === prefs.activeViewId) ?? null;
  const defi: DefiSettings = appliedView?.defi ?? DEFAULT_DEFI;
  const [status, setStatus] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Any change is written straight back into the applied saved view, so the DeFi
  // area reopens exactly as it was left — on any device signed in to the account.
  const update = (patch: Partial<DefiSettings>) => {
    if (!appliedView) {
      setStatus("Save or apply a DeFi view first so these settings can be stored in it.");
      return;
    }
    const next = { ...defi, ...patch };
    setPrefs((prev) => ({
      ...prev,
      savedViews: prev.savedViews.map((v) => (v.id === appliedView.id ? { ...v, defi: next } : v)),
    }));
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(
      () => setStatus(`DeFi settings saved into “${appliedView.name}”.`),
      400,
    );
  };

  // Local editing state for a view that has not been created yet.
  const [pending, setPending] = useState<DefiSettings>(DEFAULT_DEFI);
  const current = appliedView ? defi : pending;
  const change = (patch: Partial<DefiSettings>) => {
    if (appliedView) update(patch);
    else setPending((prev) => ({ ...prev, ...patch }));
  };

  // The live feed follows whatever selection is on screen, whether it lives in
  // an applied saved view or in the not-yet-saved local selection.
  const feed = useDefiMarketFeed(current);
  const series = feed.price;
  const liquidity = feed.liquidity;
  const snapshot = feed.pool;

  const saveDefiView = () => {
    const base = `DeFi · ${labelOf(NETWORKS, current.network)} · ${labelOf(TIMEFRAMES, current.timeframe)}`;
    const taken = new Set(prefs.savedViews.map((v) => v.name));
    let name = base;
    for (let n = 2; taken.has(name); n += 1) name = `${base} (${n})`;
    const view: SavedView = {
      id: newViewId(),
      name,
      description: `${labelOf(POOL_TYPES, current.poolType)} sorted by ${labelOf(SORTS, current.sort)} over ${labelOf(TIMEFRAMES, current.timeframe)}.`,
      sortKey: prefs.sortKey,
      sortDir: prefs.sortDir,
      statusFilter: prefs.statusFilter,
      search: prefs.search,
      hiddenColumns: prefs.hiddenColumns,
      columnOrder: prefs.columnOrder,
      pinned: false,
      lastAppliedAt: Date.now(),
      report: appliedView?.report ?? DEFAULT_REPORT,
      defi: current,
    };
    setPrefs((prev) => ({
      ...prev,
      savedViews: [...prev.savedViews, view],
      activeViewId: view.id,
      lastAppliedViewName: view.name,
    }));
    setStatus(`DeFi view saved as “${name}” and applied. It reopens with these settings.`);
    toast.success(`DeFi view saved as “${name}”`);
  };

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
          <DefiDashboard />

          <section aria-labelledby="defi-controls" className="min-w-0">
            <SectionHeader
              id="defi-controls"
              title="DeFi view"
              description="Network, pool type, ordering, timeframe and search are stored in the applied saved view and reapply automatically."
              action={
                <Button
                  size="sm"
                  variant="outline"
                  aria-label="Save the current DeFi settings — network, pool type, ordering, timeframe and search — as a saved view"
                  onClick={saveDefiView}
                >
                  <Bookmark aria-hidden className="size-4" />
                  Save DeFi view
                </Button>
              }
            />
            <Panel as="div" className="mt-4">
              <div className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <div className="min-w-0">
                  <Label htmlFor="defi-network">Network</Label>
                  <Select
                    value={current.network}
                    onValueChange={(value) => change({ network: value as DefiNetwork })}
                  >
                    <SelectTrigger id="defi-network" className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {NETWORKS.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="min-w-0">
                  <Label htmlFor="defi-pool-type">Pool type</Label>
                  <Select
                    value={current.poolType}
                    onValueChange={(value) => change({ poolType: value as DefiPoolType })}
                  >
                    <SelectTrigger id="defi-pool-type" className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {POOL_TYPES.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="min-w-0">
                  <Label htmlFor="defi-sort">Order by</Label>
                  <Select
                    value={current.sort}
                    onValueChange={(value) => change({ sort: value as DefiSort })}
                  >
                    <SelectTrigger id="defi-sort" className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SORTS.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="min-w-0">
                  <Label htmlFor="defi-timeframe">Timeframe</Label>
                  <Select
                    value={current.timeframe}
                    onValueChange={(value) => change({ timeframe: value as DefiTimeframe })}
                  >
                    <SelectTrigger id="defi-timeframe" className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TIMEFRAMES.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="min-w-0 sm:col-span-2 xl:col-span-4">
                  <Label htmlFor="defi-search">Search pools</Label>
                  <Input
                    id="defi-search"
                    className="mt-1"
                    placeholder="Pool, token or protocol"
                    value={current.search}
                    onChange={(event) => change({ search: event.target.value })}
                  />
                </div>
              </div>
              <p role="status" aria-live="polite" className="text-support mt-3 text-muted-foreground">
                {status ||
                  (appliedView
                    ? `These settings are saved in “${appliedView.name}”.`
                    : "No view applied — use Save DeFi view to keep these settings.")}
              </p>
            </Panel>
          </section>

          <section aria-labelledby="defi-charts" className="min-w-0">
            <SectionHeader
              id="defi-charts"
              title="Price and market data"
              description="Native-token price and chain liquidity from a live market provider. Each chart shows its own data status."
              action={<StatusDot tone="muted" label={feedLabel[series.status]} />}
            />
            <div className="mt-4 grid min-w-0 gap-4 xl:grid-cols-2">
              <Panel as="div">
                <PriceChart
                  series={series}
                  title={`Price · ${labelOf(TIMEFRAMES, current.timeframe)}`}
                  shape="area"
                />
              </Panel>
              <Panel as="div">
                <PriceChart
                  series={liquidity}
                  title={`Liquidity · ${labelOf(TIMEFRAMES, current.timeframe)}`}
                  shape="line"
                />
              </Panel>
            </div>
          </section>

          <section aria-labelledby="defi-metrics" className="min-w-0">
            <SectionHeader
              id="defi-metrics"
              title="Pool metrics"
              description="A consistent, comparable structure. A dash means no connected source can supply that figure yet — never a zero."
              action={<StatusDot tone="muted" label={feedLabel[snapshot.status]} />}
            />
            <Panel as="div" className="mt-4">
              <dl className="grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-4">
                {snapshot.metrics.map((metric) => (
                  <div
                    key={metric.key}
                    className="min-w-0 rounded-lg border border-border bg-elevated/40 px-3 py-2"
                  >
                    <dt className="text-label truncate text-muted-foreground">{metric.label}</dt>
                    <dd className="mt-1 truncate text-sm">{metric.value ?? "—"}</dd>
                  </div>
                ))}
              </dl>
              <p className="text-support mt-3 text-muted-foreground">{snapshot.message}</p>
            </Panel>
          </section>

          <section aria-labelledby="defi-pools" className="min-w-0">
            <SectionHeader
              id="defi-pools"
              title="Pool discovery"
              description="Real pools for the current network, pool type and ordering. A dash means the source publishes no figure for that pool — never a zero."
              action={
                <StatusDot
                  tone={snapshot.rows.length > 0 ? "muted" : "warning"}
                  label={
                    snapshot.rows.length > 0
                      ? `Live · ${snapshot.rows[0]?.rowSource ?? snapshot.source ?? "provider"}`
                      : feedLabel[snapshot.status]
                  }
                />
              }
            />
            <Panel as="div" className="mt-4">
              {snapshot.rows.length === 0 ? (
                <EmptyState
                  title="No pools to show"
                  description="No pool from the connected source matches this network, pool type and search."
                />
              ) : (
                <ul className="grid min-w-0 gap-2">
                  {snapshot.rows.map((pool) => (
                    <li
                      key={pool.id}
                      className="min-w-0 rounded-lg border border-border bg-elevated/40 px-3 py-2"
                    >
                      <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3">
                        <p className="min-w-0 truncate text-sm">
                          {pool.symbol}
                          <span className="text-muted-foreground"> · {pool.protocol}</span>
                        </p>
                        <p className="text-support text-muted-foreground shrink-0">{pool.chain}</p>
                      </div>
                      <dl className="text-support mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
                        {(
                          [
                            ["Liquidity", pool.liquidity],
                            [`Volume (${pool.volumeWindow ?? current.timeframe})`, pool.volume],
                            [pool.feesLabel ?? "Fees", pool.fees],
                            ["APY", pool.apy],
                            ["History", pool.age],
                            ["Participants", pool.participants],
                          ] as const
                        ).map(([label, value]) => (
                          <div key={label} className="min-w-0">
                            <dt className="truncate text-muted-foreground">{label}</dt>
                            <dd className="truncate">{value ?? "—"}</dd>
                          </div>
                        ))}
                      </dl>
                    </li>
                  ))}
                </ul>
              )}
              <p className="text-support mt-3 text-muted-foreground">
                Selecting a pool leads into S Deploy for a single position, or M Deploy to apply one
                strategy across several pools — both still to come.
              </p>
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
