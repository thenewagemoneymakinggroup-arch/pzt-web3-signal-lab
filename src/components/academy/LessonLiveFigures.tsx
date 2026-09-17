import { useDefiMarketFeed, feedLabel } from "@/lib/market-data";
import { StatusDot } from "@/components/common/panels";
import type { LessonPractice } from "@/lib/academy/curriculum";

/**
 * Live on-chain figures shown inside a lesson, read from the same connected
 * providers as Discover using the lesson's own network and timeframe. Anything
 * the source does not publish stays a dash — never estimated for teaching.
 */
export function LessonLiveFigures({ practice }: { practice: LessonPractice }) {
  const feed = useDefiMarketFeed(practice.defi);
  const pool = feed.pool;
  const example = pool.rows[0] ?? null;
  const source = example?.rowSource ?? pool.source;

  return (
    <div className="mt-4 min-w-0 rounded-lg border border-border-strong bg-elevated/40 px-4 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-card-title">Live on-chain figures for this lesson</p>
        <StatusDot
          tone={pool.status === "ready" ? "positive" : pool.status === "error" ? "warning" : "muted"}
          label={
            pool.status === "ready" && source
              ? `Live · Source: ${source}`
              : feedLabel[pool.status]
          }
        />
      </div>
      <p className="text-support mt-1 text-muted-foreground">
        {practice.defi.network} · {practice.defi.poolType} · {practice.defi.timeframe}. Read the
        numbers below as you work through the reading — they are the current on-chain values, not
        worked examples.
      </p>

      <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {pool.metrics.slice(0, 4).map((metric) => (
          <div key={metric.key} className="min-w-0">
            <dt className="text-label text-muted-foreground">{metric.label}</dt>
            <dd className="text-support truncate">{metric.value ?? "—"}</dd>
          </div>
        ))}
      </dl>

      {example ? (
        <div className="mt-3 min-w-0 rounded-md border border-border px-3 py-2">
          <p className="text-support truncate">
            Example pool: {example.symbol} · {example.protocol} ({example.chain})
          </p>
          <p className="text-support mt-1 text-muted-foreground">
            Liquidity {example.liquidity ?? "—"} · Volume {example.volumeWindow ?? "24h"}{" "}
            {example.volume ?? "—"} · {example.feesLabel ?? "Fees"} {example.fees ?? "—"} · APY{" "}
            {example.apy ?? "—"} · Participants {example.participants ?? "—"}
          </p>
        </div>
      ) : (
        <p className="text-support mt-3 text-muted-foreground">{pool.message}</p>
      )}
    </div>
  );
}
