import { useEffect, useState } from "react";
import type { DefiSettings } from "@/lib/positions-view-prefs";

/**
 * Market-data service boundary. Nothing here invents prices, liquidity or
 * volumes: until a real provider is connected every read reports `pending`, and
 * screens must render that state instead of filling the gap with numbers.
 */
export type FeedStatus = "pending" | "ready" | "error" | "stale";

export type PricePoint = { t: number; value: number };

export type PriceSeries = {
  status: FeedStatus;
  points: PricePoint[];
  /** Epoch ms of the data, when there is any. */
  updatedAt: number | null;
  source: string | null;
  message: string;
};

export type MarketMetric = {
  key: string;
  label: string;
  /** Formatted value, or null when no connected source can supply it. */
  value: string | null;
};

/** One real liquidity pool read from the connected on-chain source. */
export type PoolRow = {
  id: string;
  protocol: string;
  symbol: string;
  chain: string;
  /** Formatted figures, or null when the source has none for that pool. */
  liquidity: string | null;
  volume: string | null;
  fees: string | null;
  apy: string | null;
  age: string | null;
  participants: string | null;
  stablecoin: boolean;
  /** Window the volume figure covers, when it differs from the chosen timeframe. */
  volumeWindow?: string;
  /** Label for the fees slot, when the source reports trade counts instead. */
  feesLabel?: string;
  /** Provider the row itself came from, when it differs from the chart source. */
  rowSource?: string;
};

export type PoolSnapshot = {
  status: FeedStatus;
  updatedAt: number | null;
  source: string | null;
  metrics: MarketMetric[];
  rows: PoolRow[];
  message: string;
};

const NOT_CONNECTED =
  "No on-chain or market data provider is connected yet, so no prices or pool figures are shown.";

/** Price history for the current DeFi selection. */
export function getPriceSeries(settings: DefiSettings): PriceSeries {
  void settings;
  return {
    status: "pending",
    points: [],
    updatedAt: null,
    source: null,
    message: NOT_CONNECTED,
  };
}

/** Pool and market figures for the current DeFi selection. */
export function getPoolSnapshot(settings: DefiSettings): PoolSnapshot {
  void settings;
  return {
    status: "pending",
    updatedAt: null,
    source: null,
    rows: [],
    message: NOT_CONNECTED,
    metrics: [
      { key: "liquidity", label: "Liquidity", value: null },
      { key: "tvl", label: "TVL", value: null },
      { key: "volume", label: "Volume", value: null },
      { key: "fees", label: "Fees", value: null },
      { key: "apr", label: "APR / APY", value: null },
      { key: "age", label: "Pool age", value: null },
      { key: "txs", label: "Transactions", value: null },
      { key: "participants", label: "Participants", value: null },
    ],
  };
}

/** How often an open DeFi screen re-reads the live feed. */
const REFRESH_MS = 2 * 60 * 1000;

export const feedLabel: Record<FeedStatus, string> = {
  pending: "Data source not connected",
  ready: "Live",
  error: "Data source error",
  stale: "Data is stale",
};

/**
 * Live market data for a DeFi selection. Starts from the "not connected"
 * placeholders above and replaces them once the provider answers, so a reader
 * never sees a number before there is one.
 */
export function useDefiMarketFeed(settings: DefiSettings) {
  const [feed, setFeed] = useState<{ price: PriceSeries; liquidity: PriceSeries; pool: PoolSnapshot }>(() => ({
    price: getPriceSeries(settings),
    liquidity: getPriceSeries(settings),
    pool: getPoolSnapshot(settings),
  }));
  const key = `${settings.network}|${settings.timeframe}|${settings.poolType}|${settings.sort}|${settings.search}`;

  useEffect(() => {
    let cancelled = false;
    const read = async () => {
      try {
        const { getDefiMarketData } = await import("@/lib/market-data.functions");
        const data = await getDefiMarketData({ data: settings });
        if (!cancelled) setFeed(data);
      } catch {
        if (!cancelled)
          setFeed((prev) => ({
            ...prev,
            price: { ...prev.price, status: "error", message: "The market data provider could not be reached." },
          }));
      }
    };
    void read();
    // Prices, liquidity and pool activity refresh on their own so an open screen
    // keeps up with the market without a manual reload.
    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      void read();
    }, REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return feed;
}
