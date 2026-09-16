import { useEffect, useState } from "react";
import { listPositions, type PositionRow } from "@/lib/positions.functions";
import { DEFAULT_DEFI, usePositionsViewPrefs } from "@/lib/positions-view-prefs";
import { useDefiMarketFeed, type PriceSeries } from "@/lib/market-data";
import { hasSession } from "@/lib/session";

/**
 * Builds the plain-text context PZT AI is allowed to reason over: the user's own
 * positions and the current Discover/DeFi selection. Nothing is invented here —
 * when a market feed is missing the context says so, so the model cannot fill
 * the gap with numbers.
 */
function describePositions(rows: PositionRow[]) {
  if (rows.length === 0) return "Positions ledger: the user has no positions recorded.";
  const lines = rows.slice(0, 40).map((p) => {
    const pnl =
      p.current_price === null
        ? "unrealised P&L unknown (no current price recorded)"
        : `marked P&L ${(((p.current_price - p.entry_price) / (p.entry_price || 1)) * 100 * (p.side === "short" ? -1 : 1)).toFixed(2)}%`;
    return `- ${p.market} on ${p.chain}, ${p.side}, size ${p.size}, entry ${p.entry_price}, current ${p.current_price ?? "not recorded"}, status ${p.status}, ${pnl}${p.notes ? `, note: ${p.notes}` : ""}`;
  });
  const open = rows.filter((p) => p.status === "open").length;
  return [
    `Positions ledger: ${rows.length} recorded, ${open} open. All values are the user's own manual entries, not a live feed.`,
    ...lines,
  ].join("\n");
}

function describeSeries(label: string, series: PriceSeries) {
  if (series.status !== "ready" || series.points.length === 0) {
    return `${label}: ${series.status} — ${series.message} Do not state a value for it.`;
  }
  const points = series.points;
  const first = points[0]!;
  const last = points[points.length - 1]!;
  const change = first.value ? ((last.value - first.value) / first.value) * 100 : 0;
  const recent = points
    .slice(-8)
    .map((p) => `${new Date(p.t).toISOString().slice(0, 16).replace("T", " ")} = ${p.value}`)
    .join("; ");
  return [
    `${label}: live from ${series.source}. Latest ${last.value} at ${new Date(last.t).toISOString()}, change over the window ${change.toFixed(2)}%.`,
    `Recent readings: ${recent}.`,
    "Use these figures verbatim; never extrapolate or predict beyond them.",
  ].join("\n");
}

export function useAiAppContext() {
  const { prefs } = usePositionsViewPrefs();
  const [positions, setPositions] = useState<PositionRow[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!(await hasSession())) return;
      try {
        const rows = await listPositions();
        if (!cancelled) setPositions(rows);
      } catch {
        if (!cancelled) setPositions([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const activeView = prefs.savedViews.find((v) => v.id === prefs.activeViewId);
  const defi = activeView?.defi ?? DEFAULT_DEFI;
  const feed = useDefiMarketFeed(defi);
  const series = feed.price;
  const liquidity = feed.liquidity;
  const pool = feed.pool;

  const context = [
    positions ? describePositions(positions) : "Positions ledger: not loaded for this request.",
    `Positions view: status filter ${prefs.statusFilter}, search "${prefs.search || "none"}", sorted by ${prefs.sortKey} ${prefs.sortDir}.`,
    `Discover / DeFi selection: network ${defi.network}, pool type ${defi.poolType}, ordered by ${defi.sort}, timeframe ${defi.timeframe}, pool search "${defi.search || "none"}".`,
    describeSeries("Native-token price", series),
    describeSeries("Chain liquidity (TVL)", liquidity),
    [
      `Market figures (${pool.status}) — ${pool.message}`,
      ...pool.metrics.map((m) => `- ${m.label}: ${m.value ?? "not available from a connected source"}`),
    ].join("\n"),
    pool.rows.length === 0
      ? "Live pools: none returned for this selection."
      : [
          `Live pools for this selection (from ${pool.source}, use verbatim, never invent a missing figure):`,
          ...pool.rows
            .slice(0, 20)
            .map(
              (r) =>
                `- ${r.symbol} on ${r.protocol} (${r.chain}): liquidity ${r.liquidity ?? "not published"}, volume${r.volumeWindow ? ` (${r.volumeWindow})` : ""} ${r.volume ?? "not published"}, ${(r.feesLabel ?? "fees").toLowerCase()} ${r.fees ?? "not published"}, APY ${r.apy ?? "not published"}, age ${r.age ?? "not published"}, participants ${r.participants ?? "not published by the source"}${r.stablecoin ? ", stablecoin pool" : ""}`,
            ),
        ].join("\n"),
  ].join("\n\n");

  return context;
}
