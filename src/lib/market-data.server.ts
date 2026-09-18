/**
 * Server-only market data reads. The provider is DefiLlama's public API
 * (no key required): chain TVL, DEX volume, chain fees and native-token price
 * history. Nothing here invents a number — a failed or empty upstream read is
 * reported as an error/pending state so screens can say so.
 */
import type { DefiNetwork, DefiSettings, DefiTimeframe } from "@/lib/positions-view-prefs";
import type { PoolRow, PoolSnapshot, PriceSeries } from "@/lib/market-data";

export const MARKET_SOURCE = "DefiLlama";

/** DefiLlama chain names and native-token ids per app network. */
const CHAINS: Record<
  Exclude<DefiNetwork, "all">,
  { chain: string; coin: string; symbol: string; gt: string }
> = {
  Solana: { chain: "Solana", coin: "coingecko:solana", symbol: "SOL", gt: "solana" },
  "BNB Smart Chain": { chain: "BSC", coin: "coingecko:binancecoin", symbol: "BNB", gt: "bsc" },
  Base: { chain: "Base", coin: "coingecko:ethereum", symbol: "ETH", gt: "base" },
  Arbitrum: { chain: "Arbitrum", coin: "coingecko:ethereum", symbol: "ETH", gt: "arbitrum" },
  Sui: { chain: "Sui", coin: "coingecko:sui", symbol: "SUI", gt: "sui-network" },
  Polygon: { chain: "Polygon", coin: "coingecko:matic-network", symbol: "POL", gt: "polygon_pos" },
};

const SPAN: Record<DefiTimeframe, { span: number; period: string; days: number }> = {
  "24h": { span: 24, period: "1h", days: 1 },
  "7d": { span: 7, period: "1d", days: 7 },
  "30d": { span: 30, period: "1d", days: 30 },
};

type CacheEntry = { at: number; value: unknown };
const cache = new Map<string, CacheEntry>();
const TTL_MS = 30 * 1000;

async function getJson<T>(url: string): Promise<T | null> {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value as T;
  try {
    const res = await fetch(url, {
      headers: { accept: "application/json", "user-agent": "pzt-signal-lab/1.0" },
    });
    if (!res.ok) {
      console.warn("[market-data] upstream not ok", url, res.status);
      return null;
    }
    const value = (await res.json()) as T;
    cache.set(url, { at: Date.now(), value });
    return value;
  } catch (error) {
    console.warn("[market-data] upstream failed", url, error);
    return null;
  }
}

const usd = (n: number | null | undefined) => {
  if (typeof n !== "number" || !Number.isFinite(n)) return null;
  const abs = Math.abs(n);
  const unit = abs >= 1e12 ? ["T", 1e12] : abs >= 1e9 ? ["B", 1e9] : abs >= 1e6 ? ["M", 1e6] : abs >= 1e3 ? ["K", 1e3] : ["", 1];
  return `$${(n / (unit[1] as number)).toFixed(2)}${unit[0]}`;
};

function resolve(network: DefiNetwork) {
  return network === "all" ? null : CHAINS[network];
}

/** Native-token price history for the selected network and timeframe. */
export async function readPriceSeries(settings: DefiSettings): Promise<PriceSeries> {
  const target = resolve(settings.network) ?? CHAINS.Solana;
  const { span, period } = SPAN[settings.timeframe];
  const data = await getJson<{
    coins?: Record<string, { symbol?: string; prices?: { timestamp: number; price: number }[] }>;
  }>(`https://coins.llama.fi/chart/${target.coin}?span=${span}&period=${period}&searchWidth=600`);
  const prices = data?.coins?.[target.coin]?.prices ?? [];
  if (prices.length === 0) {
    return {
      status: "error",
      points: [],
      updatedAt: null,
      source: MARKET_SOURCE,
      message: `${MARKET_SOURCE} did not return a price history for ${target.symbol} just now.`,
    };
  }
  const points = prices.map((p) => ({ t: p.timestamp * 1000, value: p.price }));
  const last = points[points.length - 1]!;
  return {
    status: "ready",
    points,
    updatedAt: last.t,
    source: MARKET_SOURCE,
    message: `${target.symbol} price from ${MARKET_SOURCE}, ${settings.timeframe} window.`,
  };
}

/** Chain liquidity (TVL) history for the selected network and timeframe. */
export async function readLiquiditySeries(settings: DefiSettings): Promise<PriceSeries> {
  const target = resolve(settings.network);
  const url = target
    ? `https://api.llama.fi/v2/historicalChainTvl/${encodeURIComponent(target.chain)}`
    : "https://api.llama.fi/v2/historicalChainTvl";
  const rows = await getJson<{ date: number; tvl: number }[]>(url);
  if (!rows || rows.length === 0) {
    return {
      status: "error",
      points: [],
      updatedAt: null,
      source: MARKET_SOURCE,
      message: `${MARKET_SOURCE} did not return liquidity history for this network just now.`,
    };
  }
  const { days } = SPAN[settings.timeframe];
  const points = rows.slice(-Math.max(days, 2)).map((r) => ({ t: r.date * 1000, value: r.tvl }));
  const last = points[points.length - 1]!;
  return {
    status: "ready",
    points,
    updatedAt: last.t,
    source: MARKET_SOURCE,
    message: `${target ? target.chain : "All chains"} total value locked from ${MARKET_SOURCE}.`,
  };
}

type YieldPool = {
  pool: string;
  chain: string;
  project: string;
  symbol: string;
  tvlUsd?: number | null;
  apy?: number | null;
  apyBase?: number | null;
  volumeUsd1d?: number | null;
  volumeUsd7d?: number | null;
  stablecoin?: boolean;
  count?: number | null;
  poolMeta?: string | null;
};

/** Pool-type buckets inferred from the protocol and pool metadata the source reports. */
function matchesPoolType(pool: YieldPool, type: DefiSettings["poolType"]) {
  if (type === "all") return true;
  if (type === "Stablecoin") return pool.stablecoin === true;
  const text = `${pool.project} ${pool.poolMeta ?? ""}`.toLowerCase();
  if (type === "DLMM") return text.includes("dlmm") || text.includes("meteora");
  if (type === "CLMM")
    return (
      text.includes("clmm") ||
      text.includes("concentrated") ||
      text.includes("v3") ||
      text.includes("whirlpool")
    );
  return !text.includes("clmm") && !text.includes("dlmm") && !text.includes("concentrated");
}

const pct = (n: number | null | undefined) =>
  typeof n === "number" && Number.isFinite(n) ? `${n.toFixed(2)}%` : null;

/**
 * Per-pool trading activity from GeckoTerminal's public API (no key): pool
 * reserves, 24-hour swap volume, distinct buying and selling wallets, trade
 * counts and the pool's on-chain creation time. Used for a single network,
 * where per-pool participants are actually published.
 */
const ACTIVITY_SOURCE = "GeckoTerminal";

type GtPool = {
  id: string;
  attributes?: {
    name?: string;
    reserve_in_usd?: string;
    pool_created_at?: string;
    volume_usd?: Record<string, string>;
    transactions?: Record<string, { buys?: number; sells?: number; buyers?: number; sellers?: number }>;
  };
  relationships?: { dex?: { data?: { id?: string } } };
};

const num = (value: string | undefined | null) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

const count = (n: number | null) =>
  typeof n === "number" && Number.isFinite(n) ? n.toLocaleString("en-US") : null;

async function readActivityPoolRows(settings: DefiSettings, gtNetwork: string, chainLabel: string) {
  const pages = await Promise.all([
    getJson<{ data?: GtPool[] }>(`https://api.geckoterminal.com/api/v2/networks/${gtNetwork}/pools?page=1`),
    getJson<{ data?: GtPool[] }>(`https://api.geckoterminal.com/api/v2/networks/${gtNetwork}/pools?page=2`),
  ]);
  const all = [...(pages[0]?.data ?? []), ...(pages[1]?.data ?? [])];
  if (all.length === 0) return { rows: [] as (PoolRow & { sortValue: number })[], ok: false };

  const term = settings.search.trim().toLowerCase();
  const dexOf = (p: GtPool) => p.relationships?.dex?.data?.id ?? "";
  const liquidityOf = (p: GtPool) => num(p.attributes?.reserve_in_usd);
  const volumeOf = (p: GtPool) => num(p.attributes?.volume_usd?.["h24"]);
  const tx = (p: GtPool) => p.attributes?.transactions?.["h24"];
  const participantsOf = (p: GtPool) => {
    const t = tx(p);
    if (!t) return null;
    const buyers = t.buyers ?? 0;
    const sellers = t.sellers ?? 0;
    return buyers + sellers > 0 ? buyers + sellers : null;
  };
  const ageDaysOf = (p: GtPool) => {
    const created = p.attributes?.pool_created_at;
    if (!created) return null;
    const ms = Date.now() - new Date(created).getTime();
    return Number.isFinite(ms) ? Math.max(Math.floor(ms / 86_400_000), 0) : null;
  };

  const typeMatches = (p: GtPool) => {
    if (settings.poolType === "all") return true;
    const text = `${dexOf(p)} ${p.attributes?.name ?? ""}`.toLowerCase();
    if (settings.poolType === "Stablecoin")
      return /usdc|usdt|dai|fdusd|usde|pyusd|usds/.test(text);
    if (settings.poolType === "DLMM") return text.includes("dlmm") || text.includes("meteora");
    if (settings.poolType === "CLMM")
      return text.includes("clmm") || text.includes("whirlpool") || text.includes("v3");
    return !/clmm|dlmm|whirlpool/.test(text);
  };

  const filtered = all.filter((p) => {
    if (!typeMatches(p)) return false;
    if (!term) return true;
    return `${p.attributes?.name ?? ""} ${dexOf(p)}`.toLowerCase().includes(term);
  });

  const score = (p: GtPool) =>
    settings.sort === "volume" || settings.sort === "fees"
      ? (volumeOf(p) ?? -1)
      : settings.sort === "age"
        ? (ageDaysOf(p) ?? -1)
        : (liquidityOf(p) ?? -1);

  const rows: (PoolRow & { sortValue: number })[] = filtered
    .sort((a, b) => score(b) - score(a))
    .slice(0, 25)
    .map((p) => {
      const t = tx(p);
      const trades = (t?.buys ?? 0) + (t?.sells ?? 0);
      const ageDays = ageDaysOf(p);
      return {
        id: p.id,
        protocol: dexOf(p) || ACTIVITY_SOURCE,
        symbol: p.attributes?.name ?? "Pool",
        chain: chainLabel,
        liquidity: usd(liquidityOf(p)),
        volume: usd(volumeOf(p)),
        fees: trades > 0 ? count(trades) : null,
        feesLabel: "Trades (24h)",
        volumeWindow: "24h",
        rowSource: ACTIVITY_SOURCE,
        apy: null,
        age: ageDays === null ? null : `${ageDays} ${ageDays === 1 ? "day" : "days"} old`,
        participants: count(participantsOf(p)),
        stablecoin: /usdc|usdt|dai|fdusd|usde/.test((p.attributes?.name ?? "").toLowerCase()),
        sortValue: score(p),
      };
    });

  return { rows, ok: rows.length > 0 };
}

/**
 * "All networks" pool rows read from the same on-chain activity source as a
 * single network, one read per supported chain in parallel, so participant
 * counts stay live instead of blank. Falls back to the yields dataset only if
 * every chain read comes back empty.
 */
async function readAllNetworksActivityRows(settings: DefiSettings) {
  const results = await Promise.all(
    Object.values(CHAINS).map((target) => readActivityPoolRows(settings, target.gt, target.chain)),
  );
  const rows = results
    .flatMap((r) => r.rows)
    .sort((a, b) => b.sortValue - a.sortValue)
    .slice(0, 25);
  return { rows: rows as PoolRow[], ok: rows.length > 0 };
}

/**
 * Real liquidity pools for the current selection. A single network reads
 * per-pool activity (including distinct participating wallets) from
 * GeckoTerminal; "all networks" falls back to DefiLlama's yields dataset,
 * which publishes TVL and APY but no participant counts.
 */
export async function readPoolRows(settings: DefiSettings) {
  const network = resolve(settings.network);
  if (network) {
    const live = await readActivityPoolRows(settings, network.gt, network.chain);
    if (live.ok) return { rows: live.rows as PoolRow[], ok: true };
  } else {
    const live = await readAllNetworksActivityRows(settings);
    if (live.ok) return live;
  }
  return readYieldPoolRows(settings);
}

async function readYieldPoolRows(settings: DefiSettings) {
  const target = resolve(settings.network);
  const data = await getJson<{ data?: YieldPool[] }>("https://yields.llama.fi/pools");
  const all = data?.data ?? [];
  if (all.length === 0) return { rows: [] as PoolRow[], ok: false };

  const term = settings.search.trim().toLowerCase();
  const volumeOf = (p: YieldPool) =>
    settings.timeframe === "24h" ? (p.volumeUsd1d ?? null) : (p.volumeUsd7d ?? p.volumeUsd1d ?? null);
  // DefiLlama does not publish per-pool fee totals; fees are derived from the
  // pool's own reported swap volume at the standard 0.3% swap fee only when the
  // source gives a volume, and left empty otherwise.
  const feesOf = (p: YieldPool) => {
    const v = volumeOf(p);
    return typeof v === "number" ? v * 0.003 : null;
  };

  const filtered = all.filter((p) => {
    if (target && p.chain !== target.chain) return false;
    if (!matchesPoolType(p, settings.poolType)) return false;
    if (!term) return true;
    return `${p.symbol} ${p.project} ${p.chain}`.toLowerCase().includes(term);
  });

  const score = (p: YieldPool) =>
    settings.sort === "volume"
      ? (volumeOf(p) ?? -1)
      : settings.sort === "fees"
        ? (feesOf(p) ?? -1)
        : settings.sort === "age"
          ? (p.count ?? -1)
          : (p.tvlUsd ?? -1);

  const rows: PoolRow[] = filtered
    .sort((a, b) => score(b) - score(a))
    .slice(0, 25)
    .map((p) => ({
      id: p.pool,
      protocol: p.project,
      symbol: p.symbol,
      chain: p.chain,
      liquidity: usd(p.tvlUsd),
      volume: usd(volumeOf(p)),
      fees: usd(feesOf(p)),
      apy: pct(p.apy ?? p.apyBase),
      age: typeof p.count === "number" && p.count > 0 ? `${p.count} days recorded` : null,
      participants: null,
      stablecoin: p.stablecoin === true,
    }));

  return { rows, ok: true };
}

/** Market figures for the selected network: TVL, DEX volume and chain fees. */
export async function readPoolSnapshot(settings: DefiSettings): Promise<PoolSnapshot> {
  const target = resolve(settings.network);
  const suffix = "?excludeTotalDataChart=true&excludeTotalDataChartBreakdown=true";
  const chainPath = target ? `/${encodeURIComponent(target.chain)}` : "";
  type Overview = { total24h?: number; total7d?: number; total30d?: number; change_1d?: number };
  const [chains, dexs, fees, pools] = await Promise.all([
    getJson<{ name: string; tvl: number }[]>("https://api.llama.fi/v2/chains"),
    getJson<Overview>(`https://api.llama.fi/overview/dexs${chainPath}${suffix}`),
    getJson<Overview>(`https://api.llama.fi/overview/fees${chainPath}${suffix}`),
    readPoolRows(settings),
  ]);
  const rows = pools.rows;
  const topApy = rows.find((r) => r.apy !== null)?.apy ?? null;
  const topAge = rows.find((r) => r.age !== null)?.age ?? null;
  const rowSource = rows[0]?.rowSource ?? MARKET_SOURCE;
  // Distinct wallets that traded, summed across the pools listed — only counted
  // when the source publishes the figure for at least one pool.
  const participantRows = rows
    .map((r) => Number((r.participants ?? "").replace(/,/g, "")))
    .filter((n) => Number.isFinite(n) && n > 0);
  const participantTotal =
    participantRows.length > 0 ? participantRows.reduce((a, b) => a + b, 0) : null;

  const tvl = target
    ? (chains?.find((c) => c.name === target.chain)?.tvl ?? null)
    : (chains?.reduce((sum, c) => sum + (c.tvl || 0), 0) ?? null);
  const pick = (o: Overview | null) =>
    settings.timeframe === "24h" ? o?.total24h : settings.timeframe === "7d" ? o?.total7d : o?.total30d;
  const volume = pick(dexs) ?? null;
  const feeTotal = pick(fees) ?? null;
  const ok = tvl !== null || volume !== null || feeTotal !== null || rows.length > 0;

  return {
    status: ok ? "ready" : "error",
    updatedAt: ok ? Date.now() : null,
    source: MARKET_SOURCE,
    rows,
    message: ok
      ? `${target ? target.chain : "All chains"} figures from ${MARKET_SOURCE} and ${rows.length} live pools from ${rowSource} (${settings.timeframe} window).${
          participantTotal === null
            ? " Participant counts stay empty where the source publishes none — never estimated."
            : " Participants are distinct wallets that traded in the last 24 hours."
        }`
      : `${MARKET_SOURCE} did not return market figures for this network just now.`,
    metrics: [
      { key: "liquidity", label: "Liquidity (chain TVL)", value: usd(tvl) },
      { key: "tvl", label: `TVL change (${settings.timeframe})`, value: null },
      { key: "volume", label: `DEX volume (${settings.timeframe})`, value: usd(volume) },
      { key: "fees", label: `Fees (${settings.timeframe})`, value: usd(feeTotal) },
      { key: "apr", label: "Top pool APY", value: topApy },
      { key: "age", label: "Top pool history", value: topAge },
      { key: "txs", label: "Pools listed", value: rows.length > 0 ? String(rows.length) : null },
      {
        key: "participants",
        label: "Participants (24h)",
        value: participantTotal === null ? null : count(participantTotal),
      },
    ],
  };
}

/* ------------------------------------------------------------------ */
/* Cross-network overview: one row per supported network, all figures  */
/* read from the connected provider. Alerts are derived from those     */
/* same figures — never from an estimate or a prediction.              */
/* ------------------------------------------------------------------ */

export type NetworkOverviewRow = {
  network: string;
  chain: string;
  symbol: string;
  price: string | null;
  liquidity: string | null;
  liquidityChange7d: string | null;
  volume24h: string | null;
  fees24h: string | null;
  history: { t: number; value: number }[];
  /** Plain-language notes derived from the figures above; empty when nothing stands out. */
  alerts: string[];
};

export type NetworkOverview = {
  status: "ready" | "error";
  source: string;
  updatedAt: number | null;
  rows: NetworkOverviewRow[];
  message: string;
};

async function readNetworkRow(
  network: Exclude<DefiNetwork, "all">,
): Promise<NetworkOverviewRow | null> {
  const target = CHAINS[network];
  const [tvlRows, dexs, fees, prices] = await Promise.all([
    getJson<{ date: number; tvl: number }[]>(
      `https://api.llama.fi/v2/historicalChainTvl/${encodeURIComponent(target.chain)}`,
    ),
    getJson<{ total24h?: number }>(
      `https://api.llama.fi/overview/dexs/${encodeURIComponent(target.chain)}?excludeTotalDataChart=true&excludeTotalDataChartBreakdown=true`,
    ),
    getJson<{ total24h?: number }>(
      `https://api.llama.fi/overview/fees/${encodeURIComponent(target.chain)}?excludeTotalDataChart=true&excludeTotalDataChartBreakdown=true`,
    ),
    getJson<{ coins?: Record<string, { price?: number }> }>(
      `https://coins.llama.fi/prices/current/${target.coin}`,
    ),
  ]);

  const history = (tvlRows ?? []).slice(-30).map((r) => ({ t: r.date * 1000, value: r.tvl }));
  if (history.length === 0) return null;

  const latest = history[history.length - 1]!.value;
  const weekAgo = history.length >= 8 ? history[history.length - 8]!.value : null;
  const changePct = weekAgo && weekAgo > 0 ? ((latest - weekAgo) / weekAgo) * 100 : null;
  const volume = typeof dexs?.total24h === "number" ? dexs.total24h : null;

  const alerts: string[] = [];
  if (typeof changePct === "number" && changePct <= -5)
    alerts.push(`Liquidity down ${Math.abs(changePct).toFixed(1)}% over 7 days`);
  if (typeof changePct === "number" && changePct >= 5)
    alerts.push(`Liquidity up ${changePct.toFixed(1)}% over 7 days`);
  if (volume !== null && latest > 0 && volume / latest >= 0.5)
    alerts.push(
      `24h swap volume is ${(volume / latest).toFixed(2)}× the chain's liquidity — unusually busy`,
    );

  return {
    network,
    chain: target.chain,
    symbol: target.symbol,
    price: (() => {
      const p = prices?.coins?.[target.coin]?.price;
      return typeof p === "number" ? `$${p.toLocaleString("en-US", { maximumFractionDigits: 4 })}` : null;
    })(),
    liquidity: usd(latest),
    liquidityChange7d: typeof changePct === "number" ? `${changePct >= 0 ? "+" : ""}${changePct.toFixed(1)}%` : null,
    volume24h: usd(volume),
    fees24h: usd(typeof fees?.total24h === "number" ? fees.total24h : null),
    history,
    alerts,
  };
}

/** One row per supported network, read live from the connected provider. */
export async function readNetworkOverview(): Promise<NetworkOverview> {
  const networks = Object.keys(CHAINS) as Exclude<DefiNetwork, "all">[];
  const rows = (await Promise.all(networks.map((n) => readNetworkRow(n)))).filter(
    (row): row is NetworkOverviewRow => row !== null,
  );
  if (rows.length === 0) {
    return {
      status: "error",
      source: MARKET_SOURCE,
      updatedAt: null,
      rows: [],
      message: `${MARKET_SOURCE} did not return network figures just now.`,
    };
  }
  return {
    status: "ready",
    source: MARKET_SOURCE,
    updatedAt: Date.now(),
    rows,
    message: `Live chain liquidity, 24-hour swap volume and fees from ${MARKET_SOURCE}.`,
  };
}
