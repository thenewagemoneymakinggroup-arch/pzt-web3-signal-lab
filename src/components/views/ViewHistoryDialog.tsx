import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { History, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
 * Browse previously applied views and reopen any of them. Reopening restores the
 * exact same filters, sort order and columns, and marks the view as applied
 * (check icon and "Applied" label) everywhere it is listed.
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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[min(34rem,calc(100vw-2rem))]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <History aria-hidden className="size-4" />
            View history
          </DialogTitle>
          <DialogDescription>
            The views you applied most recently. Reopen one to restore its filters and mark it as
            applied again.
          </DialogDescription>
        </DialogHeader>
        <div className="max-h-[50vh] overflow-y-auto">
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
        <DialogFooter>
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
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
