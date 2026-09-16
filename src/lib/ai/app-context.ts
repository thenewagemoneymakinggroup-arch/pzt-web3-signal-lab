import { useEffect, useState } from "react";
import { listPositions, type PositionRow } from "@/lib/positions.functions";
import { DEFAULT_DEFI, usePositionsViewPrefs } from "@/lib/positions-view-prefs";
import { getPoolSnapshot, getPriceSeries } from "@/lib/market-data";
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
  const series = getPriceSeries(defi);
  const pool = getPoolSnapshot(defi);

  const context = [
    positions ? describePositions(positions) : "Positions ledger: not loaded for this request.",
    `Positions view: status filter ${prefs.statusFilter}, search "${prefs.search || "none"}", sorted by ${prefs.sortKey} ${prefs.sortDir}.`,
    `Discover / DeFi selection: network ${defi.network}, pool type ${defi.poolType}, ordered by ${defi.sort}, timeframe ${defi.timeframe}, pool search "${defi.search || "none"}".`,
    `Market data feed: ${series.status} — ${series.message}`,
    `Pool data feed: ${pool.status} — ${pool.message}`,
  ].join("\n\n");

  return context;
}
