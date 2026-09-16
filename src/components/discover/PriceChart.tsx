import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { StatusDot } from "@/components/common/panels";
import { feedLabel, type PriceSeries } from "@/lib/market-data";

/**
 * Price chart for the DeFi area. When no provider is connected the chart frame
 * is shown with an explicit "no data" message rather than any drawn line, so a
 * reader can never mistake an empty chart for a flat market.
 */

const timeTick = (t: number) =>
  new Date(t).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric" });
const valueTick = (v: number) => {
  const abs = Math.abs(v);
  if (abs >= 1e9) return `${(v / 1e9).toFixed(1)}B`;
  if (abs >= 1e6) return `${(v / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `${(v / 1e3).toFixed(1)}K`;
  return v.toFixed(2);
};

export function PriceChart({
  series,
  title,
  shape = "area",
}: {
  series: PriceSeries;
  title: string;
  shape?: "area" | "line";
}) {
  const empty = series.status !== "ready" || series.points.length === 0;
  const tone = series.status === "ready" ? "positive" : series.status === "error" ? "warning" : "muted";

  return (
    <figure className="m-0 min-w-0">
      <figcaption className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <span className="text-card-title">{title}</span>
        <StatusDot tone={tone} label={feedLabel[series.status]} />
      </figcaption>
      <div className="relative mt-3 h-56 w-full min-w-0 sm:h-72">
        <ResponsiveContainer width="100%" height="100%">
          {shape === "line" ? (
            <LineChart data={series.points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
              <XAxis dataKey="t" hide={empty} tick={{ fontSize: 11 }} tickFormatter={timeTick} minTickGap={24} stroke="var(--color-border)" />
              <YAxis hide={empty} tick={{ fontSize: 11 }} tickFormatter={valueTick} stroke="var(--color-border)" width={52} />
              <Tooltip labelFormatter={(l) => timeTick(Number(l))} formatter={(v) => valueTick(Number(v))} />
              <Line type="monotone" dataKey="value" stroke="var(--color-gold)" dot={false} />
            </LineChart>
          ) : (
            <AreaChart data={series.points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
              <XAxis dataKey="t" hide={empty} tick={{ fontSize: 11 }} tickFormatter={timeTick} minTickGap={24} stroke="var(--color-border)" />
              <YAxis hide={empty} tick={{ fontSize: 11 }} tickFormatter={valueTick} stroke="var(--color-border)" width={52} />
              <Tooltip labelFormatter={(l) => timeTick(Number(l))} formatter={(v) => valueTick(Number(v))} />
              <Area
                type="monotone"
                dataKey="value"
                stroke="var(--color-gold)"
                fill="var(--color-gold)"
                fillOpacity={0.15}
              />
            </AreaChart>
          )}
        </ResponsiveContainer>
        {empty ? (
          <p className="text-support absolute inset-0 grid place-items-center px-4 text-center text-muted-foreground">
            {series.message}
          </p>
        ) : null}
      </div>
      <p className="text-support mt-2 text-muted-foreground">
        {series.updatedAt
          ? `Source: ${series.source ?? "unknown"} · updated ${new Date(series.updatedAt).toLocaleTimeString()}`
          : "No timestamped data available yet."}
      </p>
    </figure>
  );
}
