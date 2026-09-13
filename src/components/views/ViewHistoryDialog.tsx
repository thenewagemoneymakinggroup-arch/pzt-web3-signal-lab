import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { History, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { clearViewHistory, listViewHistory } from "@/lib/saved-view-history.functions";
import { parseSavedViews, type SavedView } from "@/lib/positions-view-prefs";

export type HistoryEntry = {
  id: string;
  viewId: string | null;
  name: string;
  description: string;
  appliedAt: number;
  view: SavedView;
};

const timeLabel = (ms: number) =>
  new Date(ms).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

/**
 * Side panel listing previously applied views so any of them can be reopened.
 * Reopening restores the exact same filters, sort order, columns and report
 * settings, and marks the view as applied (check icon and "Applied" label)
 * everywhere it is listed — Positions, Discover, PZT AI, Profile and Reports.
 */
export function ViewHistoryDialog({
  open,
  onOpenChange,
  onReopen,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onReopen: (entry: HistoryEntry) => void;
}) {
  const load = useServerFn(listViewHistory);
  const clear = useServerFn(clearViewHistory);
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const rows = await load();
      setEntries(
        rows.flatMap((row) => {
          const config = (row.config ?? {}) as Record<string, unknown>;
          const view = parseSavedViews([
            { ...config, id: row.viewId ?? row.id, name: row.name, description: row.description },
          ])[0];
          return view ? [{ ...row, view }] : [];
        }),
      );
    } catch {
      setError("Your view history could not be loaded. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, [load]);

  useEffect(() => {
    if (open) void refresh();
  }, [open, refresh]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex w-[min(24rem,100vw)] flex-col gap-4 overflow-hidden"
        aria-label="View history"
      >
        <SheetHeader className="text-left">
          <SheetTitle className="flex items-center gap-2">
            <History aria-hidden className="size-4" />
            View history
          </SheetTitle>
          <SheetDescription>
            The views you applied most recently. Reopen one to restore its filters, columns and
            report settings and mark it as applied again.
          </SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {loading ? (
            <p className="text-support text-muted-foreground">Loading your history…</p>
          ) : error ? (
            <div className="grid gap-2">
              <p role="alert" className="text-support text-destructive">
                {error}
              </p>
              <Button size="sm" variant="outline" onClick={() => void refresh()}>
                Try again
              </Button>
            </div>
          ) : entries.length === 0 ? (
            <p className="text-support text-muted-foreground">
              No history yet. Apply a saved view and it will show up here.
            </p>
          ) : (
            <ul className="grid gap-1">
              {entries.map((entry) => (
                <li
                  key={entry.id}
                  className="flex min-w-0 items-center gap-2 rounded-md border border-border px-3 py-2"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{entry.name}</span>
                    <span className="text-support block text-muted-foreground">
                      {timeLabel(entry.appliedAt)}
                      {entry.description ? ` · ${entry.description}` : ""}
                    </span>
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    className="shrink-0"
                    aria-label={`Reopen ${entry.name} as it was on ${timeLabel(entry.appliedAt)}`}
                    onClick={() => {
                      onReopen(entry);
                      onOpenChange(false);
                    }}
                  >
                    <RotateCcw aria-hidden className="size-4" />
                    Reopen
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <SheetFooter className="flex-row justify-end gap-2">
          <Button
            variant="ghost"
            disabled={entries.length === 0}
            aria-label="Clear the whole view history"
            onClick={async () => {
              try {
                await clear();
                setEntries([]);
                toast.success("View history cleared");
              } catch {
                setError("The history could not be cleared. Please try again.");
              }
            }}
          >
            Clear history
          </Button>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
