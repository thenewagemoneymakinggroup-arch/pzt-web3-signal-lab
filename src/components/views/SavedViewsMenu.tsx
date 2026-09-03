import { useRef, useState } from "react";
import { Bookmark, Check, Download, Pencil, Upload } from "lucide-react";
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
import { usePositionsViewPrefs, type SavedView } from "@/lib/positions-view-prefs";
import { useSavedViewsSync } from "@/lib/saved-views-sync";
import { SavedViewEditDialog } from "@/components/views/SavedViewEditDialog";
import {
  applyImport,
  buildViewsFile,
  downloadJson,
  parseViewsFileStrict,
  planImport,
  summarizeImportConflicts,
  viewsExportFilename,
} from "@/lib/positions-views-io";

/**
 * Compact saved-views switcher for screens outside the Positions ledger. It reads
 * and writes the same account-synced saved views, so applying a view here also
 * applies it to the Positions table (filters, sort order and visible columns),
 * and each view can be edited, exported or imported from any of those screens.
 */
export function SavedViewsMenu({ surface }: { surface: string }) {
  const { prefs, setPrefs, hydrated } = usePositionsViewPrefs();
  useSavedViewsSync(prefs, setPrefs, hydrated);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [editing, setEditing] = useState<SavedView | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const appliedName =
    prefs.savedViews.find((v) => v.id === prefs.activeViewId)?.name ??
    prefs.lastAppliedViewName ??
    null;

  const isApplied = (view: SavedView) =>
    prefs.activeViewId === view.id ||
    (!prefs.activeViewId && view.name === prefs.lastAppliedViewName);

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

  const saveEdits = (next: SavedView) => {
    setPrefs((prev) => {
      const applied = prev.activeViewId === next.id;
      return {
        ...prev,
        savedViews: prev.savedViews.map((v) => (v.id === next.id ? next : v)),
        // Editing the applied view immediately re-applies its filters everywhere.
        ...(applied
          ? {
              sortKey: next.sortKey,
              sortDir: next.sortDir,
              statusFilter: next.statusFilter,
              search: next.search,
              hiddenColumns: next.hiddenColumns,
              columnOrder: next.columnOrder,
              lastAppliedViewName: next.name,
            }
          : {}),
      };
    });
    setStatus(`Saved view “${next.name}” updated.`);
    toast.success(`Saved view “${next.name}” updated`);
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
            prefs.savedViews.map((view) => {
              const applied = isApplied(view);
              return (
                <div key={view.id} className="flex items-start gap-1">
                  <DropdownMenuItem
                    role="option"
                    aria-current={applied ? "true" : undefined}
                    aria-label={`Apply saved view ${view.name}${view.description ? `. ${view.description}` : ""}${applied ? ". Currently applied" : ""}`}
                    className={cn(
                      "min-h-11 flex-1 flex-col items-start gap-0.5 sm:min-h-9",
                      applied && "font-medium text-primary",
                      "focus:ring-2 focus:ring-gold focus:ring-offset-1 focus:ring-offset-background focus:outline-none",
                    )}
                    onSelect={(event) => {
                      event.preventDefault();
                      applyView(view.id);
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
                </div>
              );
            })
          )}
          <DropdownMenuSeparator />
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

      <p role="status" aria-live="polite" className="sr-only">
        {status}
      </p>
    </div>
  );
}
