import { useEffect, useRef } from "react";
import { useServerFn } from "@tanstack/react-start";
import { listSavedViews, syncSavedViews } from "@/lib/saved-views.functions";
import {
  isUuid,
  newViewId,
  parseSavedViews,
  type PositionsViewPrefs,
  type SavedView,
} from "@/lib/positions-view-prefs";
import { hasSession } from "@/lib/session";

type Setter = React.Dispatch<React.SetStateAction<PositionsViewPrefs>>;

/** The snapshot fields of a saved view that travel inside the `config` column. */
const toConfig = (view: SavedView) => ({
  description: view.description,
  sortKey: view.sortKey,
  sortDir: view.sortDir,
  statusFilter: view.statusFilter,
  search: view.search,
  hiddenColumns: view.hiddenColumns,
  columnOrder: view.columnOrder,
  report: view.report,
});

const fromRow = (row: {
  id: string;
  name: string;
  pinned: boolean;
  lastAppliedAt: number | null;
  config: unknown;
}): SavedView | null => {
  const config = (row.config ?? {}) as Record<string, unknown>;
  const parsed = parseSavedViews([
    { ...config, id: row.id, name: row.name, pinned: row.pinned, lastAppliedAt: row.lastAppliedAt },
  ]);
  return parsed[0] ?? null;
};

/**
 * Mirrors saved views between local prefs and the signed-in user's account so
 * layouts (and which one is applied) survive closing and reopening the app, on
 * any device. The account copy wins on first load; later local edits are pushed
 * up with a short debounce.
 */
export function useSavedViewsSync(
  prefs: PositionsViewPrefs,
  setPrefs: Setter,
  hydrated: boolean,
  enabled = true,
) {
  const load = useServerFn(listSavedViews);
  const push = useServerFn(syncSavedViews);
  const loadedRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Pull the account copy once local prefs are hydrated.
  useEffect(() => {
    if (!enabled || !hydrated || loadedRef.current) return;
    let cancelled = false;
    (async () => {
      try {
        // Saved views live on the account; skip the call when signed out.
        if (!(await hasSession())) return;
        const rows = await load();
        if (cancelled) return;
        const remote = rows.map(fromRow).filter((v): v is SavedView => v !== null);
        if (remote.length > 0) {
          const appliedRow = rows.find((r) => r.applied);
          setPrefs((prev) => ({
            ...prev,
            savedViews: remote,
            activeViewId: appliedRow?.id ?? prev.activeViewId,
            lastAppliedViewName: appliedRow?.name ?? prev.lastAppliedViewName,
          }));
        }
      } catch {
        /* offline or signed out — keep the local copy */
      } finally {
        loadedRef.current = true;
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [enabled, hydrated, load, setPrefs]);

  // Legacy views created before account sync used non-uuid ids; rewrite them
  // once so they can be stored on the account.
  useEffect(() => {
    if (!enabled || !hydrated) return;
    if (prefs.savedViews.every((v) => isUuid(v.id))) return;
    setPrefs((prev) => {
      const remap = new Map(prev.savedViews.map((v) => [v.id, isUuid(v.id) ? v.id : newViewId()]));
      return {
        ...prev,
        savedViews: prev.savedViews.map((v) => ({ ...v, id: remap.get(v.id) ?? v.id })),
        activeViewId: prev.activeViewId ? remap.get(prev.activeViewId) ?? null : null,
        viewHighlightId: prev.viewHighlightId ? remap.get(prev.viewHighlightId) ?? null : null,
      };
    });
  }, [enabled, hydrated, prefs.savedViews, setPrefs]);

  // Push local changes up (debounced).
  useEffect(() => {
    if (!enabled || !hydrated || !loadedRef.current) return;
    if (!prefs.savedViews.every((v) => isUuid(v.id))) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(async () => {
      if (!(await hasSession())) return;
      push({
        data: {
          views: prefs.savedViews.map((view) => ({
            id: view.id,
            name: view.name,
            pinned: view.pinned,
            lastAppliedAt: view.lastAppliedAt,
            config: toConfig(view),
          })),
          activeViewId: prefs.activeViewId,
        },
      }).catch(() => {
        /* keep local state; a later change retries the sync */
      });
    }, 600);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [enabled, hydrated, prefs.savedViews, prefs.activeViewId, push]);
}
