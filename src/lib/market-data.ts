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

export type PoolSnapshot = {
  status: FeedStatus;
  updatedAt: number | null;
  source: string | null;
  metrics: MarketMetric[];
  rows: never[];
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

export const feedLabel: Record<FeedStatus, string> = {
  pending: "Data source not connected",
  ready: "Live",
  error: "Data source error",
  stale: "Data is stale",
};
