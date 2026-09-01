import { useState } from "react";
import { Bookmark, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { usePositionsViewPrefs } from "@/lib/positions-view-prefs";
import { useSavedViewsSync } from "@/lib/saved-views-sync";

/**
 * Compact saved-views switcher for screens outside the Positions ledger. It reads
 * and writes the same account-synced saved views, so applying a view here also
 * applies it to the Positions table (filters, sort order and visible columns).
 */
export function SavedViewsMenu({ surface }: { surface: string }) {
  const { prefs, setPrefs, hydrated } = usePositionsViewPrefs();
  useSavedViewsSync(prefs, setPrefs, hydrated);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState("");

  const appliedName =
    prefs.savedViews.find((v) => v.id === prefs.activeViewId)?.name ??
    prefs.lastAppliedViewName ??
    null;

  const applyView = (id: string) => {
    const view = prefs.savedViews.find((v) => v.id === id);
    if (!view) return;
    setPrefs((prev) => ({
      ...prev,
      sortKey: view.sortKey,
      sortDir: view.sortDir,
      statusFilter: view.statusFilter,
      search: view.search,
      hiddenColumns: view.hiddenColumns,
      columnOrder: view.columnOrder,
      activeViewId: view.id,
      lastAppliedViewName: view.name,
      savedViews: prev.savedViews.map((v) =>
        v.id === view.id ? { ...v, lastAppliedAt: Date.now() } : v,
      ),
    }));
    setStatus(`Saved view “${view.name}” applied on ${surface} and across the app.`);
    setOpen(false);
  };

  return (
    <div className="flex min-w-0 items-center gap-2">
      <DropdownMenu open={open} onOpenChange={setOpen}>
        <DropdownMenuTrigger asChild>
          <Button
            size="sm"
            variant="outline"
            aria-expanded={open}
            aria-label={`Saved views. ${
              appliedName ? `Currently applied: “${appliedName}”.` : "No saved view applied."
            } ${open ? "Menu open." : "Menu closed."}`}
            className="focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
          >
            <Bookmark aria-hidden className="size-4" />
            <span className="truncate">{appliedName ?? "Views"}</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-[min(18rem,calc(100vw-2rem))]">
          <DropdownMenuLabel>Saved views</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {prefs.savedViews.length === 0 ? (
            <p className="text-support px-2 py-3 text-muted-foreground">
              No saved views yet. Save one from the Positions table.
            </p>
          ) : (
            prefs.savedViews.map((view) => {
              const applied =
                prefs.activeViewId === view.id ||
                (!prefs.activeViewId && view.name === prefs.lastAppliedViewName);
              return (
                <DropdownMenuItem
                  key={view.id}
                  role="option"
                  aria-current={applied ? "true" : undefined}
                  aria-label={`Apply saved view ${view.name}${applied ? ". Currently applied" : ""}`}
                  className={cn(
                    "min-h-11 sm:min-h-9",
                    applied && "font-medium text-primary",
                    "focus:ring-2 focus:ring-gold focus:ring-offset-1 focus:ring-offset-background focus:outline-none",
                  )}
                  onSelect={(event) => {
                    event.preventDefault();
                    applyView(view.id);
                  }}
                >
                  <span className="truncate">{view.name}</span>
                  {applied ? (
                    <span className="text-support ml-auto flex shrink-0 items-center gap-1 forced-colors:text-[CanvasText]">
                      <Check aria-hidden className="size-3" />
                      Applied
                    </span>
                  ) : null}
                </DropdownMenuItem>
              );
            })
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <p role="status" aria-live="polite" className="sr-only">
        {status}
      </p>
    </div>
  );
}
