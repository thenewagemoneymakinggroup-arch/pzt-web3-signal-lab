import { createServerFn } from "@tanstack/react-start";
import { parseDefiSettings } from "@/lib/positions-view-prefs";
import type { PoolSnapshot, PriceSeries } from "@/lib/market-data";

export type DefiMarketData = {
  price: PriceSeries;
  liquidity: PriceSeries;
  pool: PoolSnapshot;
};

/**
 * Live DeFi market data for the current Discover selection. Public read: the
 * upstream provider is a public market API, and no user data is involved.
 */
export const getDefiMarketData = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => parseDefiSettings(input))
  .handler(async ({ data }): Promise<DefiMarketData> => {
    const server = await import("@/lib/market-data.server");
    const [price, liquidity, pool] = await Promise.all([
      server.readPriceSeries(data),
      server.readLiquiditySeries(data),
      server.readPoolSnapshot(data),
    ]);
    return { price, liquidity, pool };
  });

/**
 * Cross-network live overview for the DeFi dashboard. Public read: the upstream
 * provider is a public market API and no user data is involved.
 */
export const getNetworkOverview = createServerFn({ method: "GET" }).handler(async () => {
  const server = await import("@/lib/market-data.server");
  return server.readNetworkOverview();
});
