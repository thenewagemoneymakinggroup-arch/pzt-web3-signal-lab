import { Panel } from "@/components/common/panels";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { PositionRow } from "@/lib/positions.functions";

const money = (value: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 })
    .format(value);

const pct = (value: number) => `${value >= 0 ? "+" : ""}${value.toFixed(2)}%`;

function Row({
  label,
  value,
  hint,
  tone = "neutral",
}: {
  label: string;
  value: string;
  hint?: string | undefined;
  tone?: "neutral" | "positive" | "negative";
}) {
  return (
    <div className="flex min-w-0 items-start justify-between gap-4 border-b border-border/60 py-2 last:border-b-0">
      <div className="min-w-0">
        <p className="text-support text-muted-foreground">{label}</p>
        {hint ? <p className="text-support text-muted-foreground/70">{hint}</p> : null}
      </div>
      <p
        className={cn(
          "text-card-title shrink-0 tabular-nums",
          tone === "positive" && "text-positive",
          tone === "negative" && "text-destructive",
        )}
      >
        {value}
      </p>
    </div>
  );
}

export function PositionDetailsPanel({
  position,
  onClose,
}: {
  position: PositionRow;
  onClose: () => void;
}) {
  const direction = position.side === "short" ? -1 : 1;
  const mark = position.current_price ?? position.entry_price;
  const entryNotional = position.entry_price * position.size;
  const grossExposure = mark * position.size;
  const netExposure = grossExposure * direction;
  const priced = position.current_price != null;
  const unrealised = priced ? (position.current_price! - position.entry_price) * position.size * direction : null;
  const unrealisedPct =
    unrealised != null && entryNotional > 0 ? (unrealised / entryNotional) * 100 : null;

  return (
    <Panel as="section" aria-labelledby="position-details-title" className="min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-label text-gold">Selected position</p>
          <h2 id="position-details-title" className="text-section-title truncate text-foreground">
            {position.market}
          </h2>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Badge variant="outline">{position.chain}</Badge>
            <Badge variant={position.side === "long" ? "default" : "secondary"} className="capitalize">
              {position.side}
            </Badge>
            <Badge variant={position.status === "open" ? "default" : "secondary"}>
              {position.status}
            </Badge>
          </div>
        </div>
        <Button size="sm" variant="ghost" onClick={onClose}>
          Close details
        </Button>
      </div>

      <div className="mt-4 grid gap-6 lg:grid-cols-2">
        <div className="min-w-0">
          <h3 className="text-label text-muted-foreground">Net exposure breakdown</h3>
          <div className="mt-2">
            <Row label="Size" value={String(position.size)} />
            <Row label="Entry price" value={money(position.entry_price)} />
            <Row
              label="Mark price"
              value={money(mark)}
              hint={priced ? undefined : "No current price — entry used as mark"}
            />
            <Row label="Entry notional" value={money(entryNotional)} hint="size × entry price" />
            <Row label="Gross exposure" value={money(grossExposure)} hint="size × mark price" />
            <Row
              label="Net exposure"
              value={money(netExposure)}
              hint={position.side === "short" ? "short counts negative" : "long counts positive"}
              tone={netExposure >= 0 ? "positive" : "negative"}
            />
          </div>
        </div>

        <div className="min-w-0">
          <h3 className="text-label text-muted-foreground">Unrealised P/L breakdown</h3>
          <div className="mt-2">
            <Row
              label="Price change"
              value={priced ? money(position.current_price! - position.entry_price) : "—"}
              hint="mark − entry"
            />
            <Row
              label="Direction multiplier"
              value={direction > 0 ? "×1 (long)" : "×-1 (short)"}
            />
            <Row
              label="Unrealised P/L"
              value={unrealised == null ? "—" : money(unrealised)}
              hint="price change × size × direction"
              tone={unrealised == null ? "neutral" : unrealised >= 0 ? "positive" : "negative"}
            />
            <Row
              label="Return on entry notional"
              value={unrealisedPct == null ? "—" : pct(unrealisedPct)}
              tone={unrealisedPct == null ? "neutral" : unrealisedPct >= 0 ? "positive" : "negative"}
            />
          </div>
          {!priced ? (
            <p className="text-support mt-3 text-muted-foreground">
              Add a current price to this position to calculate unrealised P/L.
            </p>
          ) : null}
          {position.notes ? (
            <p className="text-support mt-3 break-words text-muted-foreground">
              <span className="text-foreground">Notes: </span>
              {position.notes}
            </p>
          ) : null}
        </div>
      </div>
    </Panel>
  );
}
