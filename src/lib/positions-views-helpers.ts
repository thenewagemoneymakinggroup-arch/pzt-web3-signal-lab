import type { SavedView, ViewSort } from "@/lib/positions-view-prefs";

/**
 * Decides whether an aria-live message should be announced. Identical text
 * fired inside the same user action (default 1.2s window) is suppressed so
 * applied / highlighted / undo messages never read out twice.
 */
export function shouldAnnounce(
  text: string,
  last: { text: string; at: number },
  now: number,
  windowMs = 1200,
): boolean {
  return !(text === last.text && now - last.at < windowMs);
}

/** Roving highlight for the Views menu results list (Up/Down/PageUp/PageDown/Home/End). */
export function nextHighlight(
  key: "ArrowDown" | "ArrowUp" | "PageDown" | "PageUp" | "Home" | "End",
  current: number,
  active: boolean,
  count: number,
  pageSize = 1,
): number {
  if (count <= 0) return 0;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  if (!active) return key === "ArrowDown" || key === "PageDown" ? 0 : count - 1;
  if (key === "ArrowDown" || key === "ArrowUp") {
    const delta = key === "ArrowDown" ? 1 : -1;
    return (current + delta + count) % count;
  }
  const delta = key === "PageDown" ? pageSize : -pageSize;
  return Math.max(0, Math.min(count - 1, current + delta));
}

/**
 * Keeps a roving highlight index inside the current result list. Used when the
 * search filter shrinks the matches so the highlight never points past the end.
 */
export function clampHighlight(index: number, count: number): number {
  if (count <= 0) return 0;
  if (!Number.isFinite(index) || index < 0) return 0;
  return Math.min(Math.floor(index), count - 1);
}

/**
 * aria-live text for the highlighted saved view: always states the position
 * ("X of Y") so paging, Home/End and Ctrl+Home/Ctrl+End keep context.
 */
export function highlightAnnouncement(index: number, count: number, name: string): string {
  return `Saved view ${index + 1} of ${count}: “${name}”. Press Enter to apply it.`;
}

/**
 * aria-live text when PageUp / PageDown (or a jump) clamps at an edge: names the
 * edge and repeats the position so the listener knows nothing moved.
 */
export function edgeAnnouncement(
  edge: "start" | "end",
  index: number,
  count: number,
  name: string,
): string {
  return edge === "end"
    ? `End of the saved views list. Saved view ${index + 1} of ${count}: “${name}” is the last one.`
    : `Beginning of the saved views list. Saved view ${index + 1} of ${count}: “${name}” is the first one.`;
}

/** aria-live text for the empty ↔ non-empty transitions of the filtered list. */
export function emptyStateAnnouncement(
  empty: boolean,
  matches: number,
  total: number,
  search: string,
): string {
  return empty
    ? `No saved views match “${search}”. All ${total} views are filtered out — press Escape or Alt plus C to clear the filter.`
    : `${matches} saved view${matches === 1 ? "" : "s"} match${matches === 1 ? "es" : ""} again.`;
}

export type ViewNameCheck = { ok: true; name: string } | { ok: false; error: string };

/**
 * Validates a saved-view name for the save/rename dialog: rejects empty names,
 * case-insensitive duplicates of other views, and unchanged names on rename.
 */
export function validateViewName(
  rawName: string,
  views: SavedView[],
  renamingViewId: string | null,
): ViewNameCheck {
  const name = rawName.trim().slice(0, 60);
  const target = renamingViewId ? views.find((v) => v.id === renamingViewId) : undefined;

  if (!name) {
    return {
      ok: false,
      error: renamingViewId
        ? `Enter a name to rename “${target?.name ?? "this view"}”. A saved view name cannot be empty.`
        : "Enter a name for this view before confirming.",
    };
  }

  const clash = views.find(
    (v) => v.id !== renamingViewId && v.name.toLowerCase() === name.toLowerCase(),
  );
  if (clash && renamingViewId) {
    return {
      ok: false,
      error: `Another saved view is already called “${clash.name}”. Choose a different name.`,
    };
  }

  if (target && target.name === name) {
    return {
      ok: false,
      error: `“${name}” is already the name of this view. Change it or cancel.`,
    };
  }

  return { ok: true, name };
}

/**
 * Focus-trap step for the Views menu: given the number of focusable nodes and
 * the index of the currently focused one, returns the next index for Tab
 * (shift = false) or Shift+Tab, wrapping at both ends. Returns -1 when there is
 * nothing focusable.
 */
export function focusTrapNext(count: number, current: number, shift: boolean): number {
  if (count <= 0) return -1;
  const from = current < 0 ? (shift ? 0 : -1) : current;
  return (from + (shift ? -1 : 1) + count) % count;
}

/**
 * Orders saved views for the Views menu. Pinned (favourite) views always come
 * first; within each group the chosen ordering applies ("manual" keeps the
 * stored order, "name" is A→Z, "recent" is most recently applied first).
 */
export function sortSavedViews<T extends SavedView>(views: T[], sort: ViewSort): T[] {
  const rank = (v: SavedView) => (v.pinned ? 0 : 1);
  return [...views].sort((a, b) => {
    if (rank(a) !== rank(b)) return rank(a) - rank(b);
    if (sort === "name") return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
    if (sort === "recent") return (b.lastAppliedAt ?? 0) - (a.lastAppliedAt ?? 0);
    return 0;
  });
}

export const VIEW_SORT_LABELS: Record<ViewSort, string> = {
  manual: "Saved order",
  name: "Name (A–Z)",
  recent: "Last applied",
};

/** Short, screen-reader friendly metadata summary for the highlighted saved view. */
export function describeSavedView(view: SavedView): string {
  const columns = view.columnOrder.filter((c) => !view.hiddenColumns.includes(c)).length;
  const parts = [
    `${view.statusFilter === "all" ? "All positions" : `${view.statusFilter} positions`}`,
    `sorted by ${view.sortKey === "created_at" ? "open date" : view.sortKey} ${view.sortDir === "asc" ? "ascending" : "descending"}`,
    `${columns} column${columns === 1 ? "" : "s"} shown`,
    view.search ? `search “${view.search}”` : "no search filter",
    view.pinned ? "pinned" : "not pinned",
    view.lastAppliedAt
      ? `last applied ${new Date(view.lastAppliedAt).toLocaleString()}`
      : "never applied",
  ];
  return parts.join(" · ");
}
