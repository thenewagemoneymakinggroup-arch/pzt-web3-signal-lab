import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Bookmark, Check, Download, History, Pencil, Share2, Upload, Users } from "lucide-react";
import { toast } from "sonner";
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
import {
  parseSavedViews,
  usePositionsViewPrefs,
  type PositionsViewPrefs,
  type SavedView,
} from "@/lib/positions-view-prefs";
import { useSavedViewsSync } from "@/lib/saved-views-sync";
import { SavedViewEditDialog } from "@/components/views/SavedViewEditDialog";
import { ShareViewDialog } from "@/components/views/ShareViewDialog";
import { ViewHistoryDialog, type HistoryEntry } from "@/components/views/ViewHistoryDialog";
import { listSharedWithMe, notifyViewUpdated } from "@/lib/saved-view-sharing.functions";
import { hasSession } from "@/lib/session";
import { recordViewApplied } from "@/lib/saved-view-history.functions";
import { buildShareLink } from "@/lib/view-share-link";
import {
  applyImport,
  buildViewsFile,
  downloadJson,
  parseViewsFileStrict,
  planImport,
  summarizeImportConflicts,
  viewsExportFilename,
} from "@/lib/positions-views-io";

/** The parts of a view that make up the applied layout. */
const applyPatch = (view: SavedView): Partial<PositionsViewPrefs> => ({
  sortKey: view.sortKey,
  sortDir: view.sortDir,
  statusFilter: view.statusFilter,
  search: view.search,
  hiddenColumns: view.hiddenColumns,
  columnOrder: view.columnOrder,
  activeViewId: view.id,
  lastAppliedViewName: view.name,
});

/**
 * Compact saved-views switcher for screens outside the Positions ledger. It reads
 * and writes the same account-synced saved views, so applying a view here also
 * applies it to the Positions table and the Reports page. Views can be edited,
 * shared with other people, exported/imported, and reopened from history.
 */
export function SavedViewsMenu({ surface }: { surface: string }) {
  const { prefs, setPrefs, hydrated } = usePositionsViewPrefs();
  useSavedViewsSync(prefs, setPrefs, hydrated);
  const loadShared = useServerFn(listSharedWithMe);
  const record = useServerFn(recordViewApplied);
  const notifyUpdate = useServerFn(notifyViewUpdated);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [editing, setEditing] = useState<SavedView | null>(null);
  const [sharing, setSharing] = useState<SavedView | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [shared, setShared] = useState<SavedView[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  // Views other people shared with this account.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // Shared views belong to an account; skip the call when signed out.
        if (!(await hasSession())) return;
        const rows = await loadShared();
        if (cancelled) return;
        setShared(
          rows.flatMap((row) => {
            const config = (row.config ?? {}) as Record<string, unknown>;
            return parseSavedViews([{ ...config, id: row.id, name: row.name }]);
          }),
        );
      } catch {
        /* signed out or offline — only own views are shown */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadShared]);

  const appliedName =
    prefs.savedViews.find((v) => v.id === prefs.activeViewId)?.name ??
    shared.find((v) => v.id === prefs.activeViewId)?.name ??
    prefs.lastAppliedViewName ??
    null;

  const isApplied = (view: SavedView) =>
    prefs.activeViewId === view.id ||
    (!prefs.activeViewId && view.name === prefs.lastAppliedViewName);

  const remember = useCallback(
    (view: SavedView, own: boolean) => {
      record({
        data: {
          viewId: own ? view.id : null,
          name: view.name,
          description: view.description,
          config: {
            description: view.description,
            sortKey: view.sortKey,
            sortDir: view.sortDir,
            statusFilter: view.statusFilter,
            search: view.search,
            hiddenColumns: view.hiddenColumns,
            columnOrder: view.columnOrder,
            report: view.report,
            defi: view.defi,
          },
        },
      }).catch(() => {
        /* history is best-effort */
      });
    },
    [record],
  );

  const applyView = (view: SavedView, own = true) => {
    setPrefs((prev) => ({
      ...prev,
      ...applyPatch(view),
      savedViews: prev.savedViews.map((v) =>
        v.id === view.id ? { ...v, lastAppliedAt: Date.now() } : v,
      ),
    }));
    remember(view, own);
    setStatus(`Saved view “${view.name}” applied on ${surface} and across the app.`);
    setOpen(false);
  };

  const saveEdits = (next: SavedView) => {
    const before = prefs.savedViews.find((v) => v.id === next.id);
    setPrefs((prev) => ({
      ...prev,
      savedViews: prev.savedViews.map((v) => (v.id === next.id ? next : v)),
      // Editing the applied view immediately re-applies its filters everywhere.
      ...(prev.activeViewId === next.id ? applyPatch(next) : {}),
    }));
    setStatus(`Saved view “${next.name}” updated.`);
    toast.success(`Saved view “${next.name}” updated`);

    // Everyone invited to this view is told the filters or description changed,
    // so they open the latest version rather than an outdated copy.
    const filtersChanged =
      !before ||
      before.sortKey !== next.sortKey ||
      before.sortDir !== next.sortDir ||
      before.statusFilter !== next.statusFilter ||
      before.search !== next.search ||
      before.hiddenColumns.join() !== next.hiddenColumns.join() ||
      before.columnOrder.join() !== next.columnOrder.join() ||
      JSON.stringify(before.report) !== JSON.stringify(next.report) ||
      JSON.stringify(before.defi) !== JSON.stringify(next.defi);
    const descriptionChanged = (before?.description ?? "") !== next.description;
    if (!filtersChanged && !descriptionChanged) return;
    const summary =
      filtersChanged && descriptionChanged
        ? "The filters and description were updated."
        : filtersChanged
          ? "The filters were updated."
          : "The description was updated.";
    notifyUpdate({
      data: {
        viewId: next.id,
        viewName: next.name,
        description: next.description,
        changeSummary: summary,
        shareUrl: buildShareLink(next, window.location.origin),
        revision: String(Date.now()),
      },
    }).catch(() => {
      /* the view is saved regardless; notifying is best-effort */
    });
  };

  const reopenFromHistory = (entry: HistoryEntry) => {
    const existing = prefs.savedViews.find((v) => v.id === entry.view.id);
    const view: SavedView = existing ? { ...existing, ...entry.view, id: existing.id } : entry.view;
    setPrefs((prev) => ({
      ...prev,
      ...applyPatch(view),
      savedViews: existing
        ? prev.savedViews.map((v) => (v.id === view.id ? { ...view, lastAppliedAt: Date.now() } : v))
        : [...prev.savedViews, { ...view, lastAppliedAt: Date.now() }],
    }));
    remember(view, true);
    setStatus(`Reopened “${view.name}” from history. It is applied again.`);
    toast.success(`Reopened “${view.name}”`);
  };

  const exportViews = () => {
    if (prefs.savedViews.length === 0) {
      setStatus("There are no saved views to export.");
      toast.error("No saved views to export");
      return;
    }
    try {
      downloadJson(viewsExportFilename(prefs.savedViews.length), buildViewsFile(prefs.savedViews));
      setStatus(
        `Exported ${prefs.savedViews.length} saved view${prefs.savedViews.length === 1 ? "" : "s"} as a JSON file you can import on another device or account.`,
      );
      toast.success("Saved views exported");
    } catch {
      setStatus("Export failed. The saved views could not be written to a file.");
      toast.error("Export failed");
    }
  };

  const importViews = async (file: File) => {
    try {
      const result = parseViewsFileStrict(await file.text());
      const plan = planImport(prefs.savedViews, result.views);
      setPrefs((prev) => ({ ...prev, savedViews: applyImport(prev.savedViews, result.views) }));
      const summary = summarizeImportConflicts(result.problems, result.rekeyed);
      setStatus(
        `Imported ${result.views.length} saved view${result.views.length === 1 ? "" : "s"}: ${plan.added.length} added, ${plan.replaced.length} replaced. ${summary}`,
      );
      toast.success(`Imported ${result.views.length} saved views`);
    } catch (error) {
      const detail = error instanceof Error ? error.message : "The file could not be read.";
      setStatus(`Import failed: ${detail}`);
      toast.error("Import failed", { description: detail });
    }
  };

  const row = (view: SavedView, own: boolean) => {
    const applied = isApplied(view);
    return (
      <div key={view.id} className="flex items-start gap-1">
        <DropdownMenuItem
          role="option"
          aria-current={applied ? "true" : undefined}
          aria-label={`Apply saved view ${view.name}${own ? "" : ", shared with you"}${view.description ? `. ${view.description}` : ""}${applied ? ". Currently applied" : ""}`}
          className={cn(
            "min-h-11 flex-1 flex-col items-start gap-0.5 sm:min-h-9",
            applied && "font-medium text-primary",
            "focus:ring-2 focus:ring-gold focus:ring-offset-1 focus:ring-offset-background focus:outline-none",
          )}
          onSelect={(event) => {
            event.preventDefault();
            applyView(view, own);
          }}
        >
          <span className="flex w-full min-w-0 items-center gap-2">
            <span className="truncate">{view.name}</span>
            {applied ? (
              <span className="text-support ml-auto flex shrink-0 items-center gap-1 forced-colors:text-[CanvasText]">
                <Check aria-hidden className="size-3" />
                Applied
              </span>
            ) : null}
          </span>
          {view.description ? (
            <span className="text-support line-clamp-2 text-muted-foreground">
              {view.description}
            </span>
          ) : null}
        </DropdownMenuItem>
        {own ? (
          <>
            <DropdownMenuItem
              className="min-h-11 min-w-11 shrink-0 justify-center sm:min-h-9 sm:min-w-9"
              aria-label={`Share saved view ${view.name} with other people`}
              onSelect={(event) => {
                event.preventDefault();
                setOpen(false);
                setSharing(view);
              }}
            >
              <Share2 aria-hidden className="size-4" />
            </DropdownMenuItem>
            <DropdownMenuItem
              className="min-h-11 min-w-11 shrink-0 justify-center sm:min-h-9 sm:min-w-9"
              aria-label={`Edit saved view ${view.name}: change its name, description and filters`}
              onSelect={(event) => {
                event.preventDefault();
                setOpen(false);
                setEditing(view);
              }}
            >
              <Pencil aria-hidden className="size-4" />
            </DropdownMenuItem>
          </>
        ) : null}
      </div>
    );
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
        <DropdownMenuContent align="end" className="w-[min(20rem,calc(100vw-2rem))]">
          <DropdownMenuLabel>Saved views</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {prefs.savedViews.length === 0 ? (
            <p className="text-support px-2 py-3 text-muted-foreground">
              No saved views yet. Save one from the Positions table, or import a views file below.
            </p>
          ) : (
            prefs.savedViews.map((view) => row(view, true))
          )}

          {shared.length > 0 ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuLabel className="flex items-center gap-2">
                <Users aria-hidden className="size-4" />
                Shared with you
              </DropdownMenuLabel>
              {shared.map((view) => row(view, false))}
            </>
          ) : null}

          <DropdownMenuSeparator />
          <DropdownMenuItem
            aria-label="Browse the history of views you applied before and reopen one"
            onSelect={(event) => {
              event.preventDefault();
              setOpen(false);
              setHistoryOpen(true);
            }}
          >
            <History aria-hidden className="size-4" />
            View history…
          </DropdownMenuItem>
          <DropdownMenuItem
            aria-label="Export saved views to a JSON file so they carry over to another account or device"
            onSelect={(event) => {
              event.preventDefault();
              exportViews();
            }}
          >
            <Download aria-hidden className="size-4" />
            Export views…
          </DropdownMenuItem>
          <DropdownMenuItem
            aria-label="Import saved views from a JSON file exported on another account or device"
            onSelect={(event) => {
              event.preventDefault();
              fileRef.current?.click();
            }}
          >
            <Upload aria-hidden className="size-4" />
            Import views…
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="sr-only"
        aria-label="Saved views JSON file to import"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void importViews(file);
        }}
      />

      <SavedViewEditDialog
        view={editing}
        existingNames={prefs.savedViews.map((v) => v.name)}
        onOpenChange={(next) => {
          if (!next) setEditing(null);
        }}
        onSave={saveEdits}
      />

      <ShareViewDialog
        view={sharing}
        onOpenChange={(next) => {
          if (!next) setSharing(null);
        }}
      />

      <ViewHistoryDialog
        open={historyOpen}
        onOpenChange={setHistoryOpen}
        onReopen={reopenFromHistory}
      />

      <p role="status" aria-live="polite" className="sr-only">
        {status}
      </p>
    </div>
  );
}
