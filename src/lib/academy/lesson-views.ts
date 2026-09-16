import { useCallback } from "react";
import {
  newViewId,
  usePositionsViewPrefs,
  type PositionsViewPrefs,
  type SavedView,
} from "@/lib/positions-view-prefs";
import { useSavedViewsSync } from "@/lib/saved-views-sync";
import type { Lesson } from "@/lib/academy/curriculum";

/** Saved views created from a lesson all carry this prefix, so they are recognisable. */
export const LESSON_VIEW_PREFIX = "Lesson · ";

export const lessonViewName = (lesson: Lesson) => `${LESSON_VIEW_PREFIX}${lesson.title}`;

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
 * Turns a lesson's practice setup into a normal saved view. Because it is a
 * normal saved view, it appears in the Views menu on Positions, Discover and
 * Reports with the same applied check indicator, and syncs to the account.
 */
export function useLessonViews() {
  const { prefs, setPrefs, hydrated } = usePositionsViewPrefs();
  useSavedViewsSync(prefs, setPrefs, hydrated);

  const findFor = useCallback(
    (lesson: Lesson) => prefs.savedViews.find((v) => v.name === lessonViewName(lesson)) ?? null,
    [prefs.savedViews],
  );

  const isApplied = useCallback(
    (lesson: Lesson) => {
      const view = findFor(lesson);
      if (!view) return false;
      return (
        prefs.activeViewId === view.id ||
        (!prefs.activeViewId && prefs.lastAppliedViewName === view.name)
      );
    },
    [findFor, prefs.activeViewId, prefs.lastAppliedViewName],
  );

  /** Creates the lesson view if needed, then applies it everywhere. */
  const apply = useCallback(
    (lesson: Lesson): SavedView | null => {
      const practice = lesson.practice;
      if (!practice) return null;
      const existing = findFor(lesson);
      const view: SavedView = existing
        ? {
            ...existing,
            statusFilter: practice.statusFilter,
            search: practice.search,
            defi: practice.defi,
            report: practice.report,
            lastAppliedAt: Date.now(),
          }
        : {
            id: newViewId(),
            name: lessonViewName(lesson),
            description: practice.note,
            sortKey: prefs.sortKey,
            sortDir: prefs.sortDir,
            statusFilter: practice.statusFilter,
            search: practice.search,
            hiddenColumns: prefs.hiddenColumns,
            columnOrder: prefs.columnOrder,
            pinned: false,
            lastAppliedAt: Date.now(),
            report: practice.report,
            defi: practice.defi,
          };

      setPrefs((prev) => ({
        ...prev,
        ...applyPatch(view),
        savedViews: prev.savedViews.some((v) => v.id === view.id)
          ? prev.savedViews.map((v) => (v.id === view.id ? view : v))
          : [...prev.savedViews, view],
      }));
      return view;
    },
    [findFor, prefs.columnOrder, prefs.hiddenColumns, prefs.sortDir, prefs.sortKey, setPrefs],
  );

  return { apply, isApplied, findFor };
}
