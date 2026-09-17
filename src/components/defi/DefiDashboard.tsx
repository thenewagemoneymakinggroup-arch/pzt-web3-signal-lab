import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, TrendingUp } from "lucide-react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, YAxis } from "recharts";
import { EmptyState, Panel, SectionHeader, StatusDot } from "@/components/common/panels";
import { getNetworkOverview } from "@/lib/market-data.functions";

type Overview = Awaited<ReturnType<typeof getNetworkOverview>>;

const REFRESH_MS = 60 * 1000;

const timeLabel = (ms: number) =>
  new Date(ms).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });

/**
 * Live DeFi dashboard across every supported network: real chain liquidity,
 * 24-hour swap volume and fees, a 30-day liquidity chart per network, and
 * alerts derived from those same figures. Nothing is estimated — a figure the
 * provider does not return stays a dash.
 */
export function DefiDashboard() {
  const load = useServerFn(getNetworkOverview);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [failed, setFailed] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setOverview(await load());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [load]);

  useEffect(() => {
    void refresh();
    const tick = () => {
      if (document.visibilityState !== "visible") return;
      void refresh();
    };
    const timer = window.setInterval(tick, REFRESH_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [refresh]);

  const rows = overview?.rows ?? [];
  const alerts = rows.flatMap((row) => row.alerts.map((text) => ({ network: row.network, text })));

  return (
    <section aria-labelledby="defi-dashboard" className="min-w-0">
      <SectionHeader
        id="defi-dashboard"
        title="Live DeFi dashboard"
        description="Real prices, chain liquidity, 24-hour swap volume and fees across every supported network, refreshed every minute. Alerts are calculated from these figures only — they are not predictions and not advice."
        action={
          <StatusDot
            tone={overview?.status === "ready" ? "positive" : failed ? "warning" : "muted"}
            label={
              overview?.status === "ready" && overview.updatedAt
                ? `Live · ${overview.source} · ${timeLabel(overview.updatedAt)}`
                : failed
                  ? "Provider unreachable"
                  : "Loading live figures"
            }
          />
        }
      />

      {alerts.length > 0 ? (
        <Panel as="div" className="mt-4 min-w-0">
          <p className="text-label text-muted-foreground">Alerts from the current figures</p>
          <ul className="mt-2 grid gap-2">
            {alerts.map((alert) => (
              <li
                key={`${alert.network}-${alert.text}`}
                className="flex min-w-0 items-start gap-2 rounded-md border border-warning/40 px-3 py-2"
              >
                <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />
                <span className="text-support min-w-0">
                  <span className="font-medium">{alert.network}:</span> {alert.text}
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}

      <div className="mt-4 grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {rows.length === 0 ? (
          <Panel as="div" className="min-w-0 md:col-span-2 xl:col-span-3">
            <EmptyState
              title={failed ? "Live figures unavailable" : "Reading live figures…"
              }
              description={
                overview?.message ??
                "The market provider is being read now. No figure is shown until the source returns one."
              }
            />
          </Panel>
        ) : (
          rows.map((row) => (
            <Panel key={row.network} as="article" className="min-w-0">
              <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-card-title truncate">{row.network}</h3>
                <span className="text-support text-muted-foreground">
                  {row.symbol} {row.price ?? "—"}
                </span>
              </div>

              <div className="mt-3 h-24 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={row.history} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
                    <defs>
                      <linearGradient id={`grad-${row.chain}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--gold)" stopOpacity={0.5} />
                        <stop offset="100%" stopColor="var(--gold)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <YAxis hide domain={["dataMin", "dataMax"]} />
                    <Tooltip
                      contentStyle={{
                        background: "var(--elevated)",
                        border: "1px solid var(--border)",
                        borderRadius: 8,
                        fontSize: 12,
                      }}
                      labelFormatter={(value) => new Date(Number(value)).toLocaleDateString()}
                      formatter={(value) => [`$${Number(value).toLocaleString("en-US")}`, "Liquidity"]}
                    />
                    <Area
                      type="monotone"
                      dataKey="value"
                      stroke="var(--gold)"
                      strokeWidth={2}
                      fill={`url(#grad-${row.chain})`}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              <dl className="mt-3 grid grid-cols-2 gap-3">
                {(
                  [
                    ["Liquidity", row.liquidity],
                    ["7-day change", row.liquidityChange7d],
                    ["Volume (24h)", row.volume24h],
                    ["Fees (24h)", row.fees24h],
                  ] as const
                ).map(([label, value]) => (
                  <div key={label} className="min-w-0">
                    <dt className="text-label text-muted-foreground">{label}</dt>
                    <dd className="text-support truncate">{value ?? "—"}</dd>
                  </div>
                ))}
              </dl>

              {row.alerts.length > 0 ? (
                <p className="text-support mt-3 flex items-start gap-2 text-warning">
                  <TrendingUp aria-hidden className="mt-0.5 size-4 shrink-0" />
                  {row.alerts.join(" · ")}
                </p>
              ) : null}
            </Panel>
          ))
        )}
      </div>
    </section>
  );
}
