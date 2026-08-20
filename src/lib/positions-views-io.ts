import { z } from "zod";
import { COLUMN_IDS, orderColumns, type ColumnId } from "@/lib/positions-columns";
import type { SavedView } from "@/lib/positions-view-prefs";

export const VIEWS_FILE_KIND = "pzt.positions.views";

type ViewsFile = {
  kind: string;
  version: number;
  exportedAt: string;
  views: SavedView[];
};

/** Serialises saved views to a portable JSON document that can be moved between devices. */
export function buildViewsFile(views: SavedView[]): string {
  const payload: ViewsFile = {
    kind: VIEWS_FILE_KIND,
    version: 1,
    exportedAt: new Date().toISOString(),
    views,
  };
  return JSON.stringify(payload, null, 2);
}

/** Triggers a client-side download of a JSON file. */
export function downloadJson(filename: string, contents: string) {
  const blob = new Blob([contents], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

const columnId = z.enum(COLUMN_IDS as [ColumnId, ...ColumnId[]]);

const savedViewSchema = z.object({
  id: z.string().trim().min(1).max(80),
  name: z.string().trim().min(1, "name cannot be empty").max(60, "name is longer than 60 characters"),
  sortKey: z.enum(["status", "market", "size", "created_at", "pnl"]),
  sortDir: z.enum(["asc", "desc"]),
  statusFilter: z.enum(["all", "open", "closed"]),
  search: z.string().max(120, "search is longer than 120 characters"),
  hiddenColumns: z.array(columnId).max(COLUMN_IDS.length),
  columnOrder: z.array(columnId).max(COLUMN_IDS.length),
});

const fileSchema = z.object({
  views: z.array(z.unknown()).min(1, "the file contains no views"),
});

export type ImportProblem = { entry: string; detail: string };

export type ImportResult = { views: SavedView[]; problems: ImportProblem[] };

function describe(issue: z.ZodIssue): string {
  const field = issue.path.join(".") || "value";
  return `${field}: ${issue.message}`;
}

/**
 * Strictly validates an exported views document (or a bare array of views).
 * Returns the valid views plus a per-entry list of problems. Throws with a
 * readable reason when the document itself cannot be understood.
 */
export function parseViewsFileStrict(text: string): ImportResult {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error("The file is not valid JSON. Re-export your views and try again.");
  }

  let entries: unknown[];
  if (Array.isArray(value)) {
    entries = value;
    if (entries.length === 0) throw new Error("The file contains an empty list of views.");
  } else if (typeof value === "object" && value !== null) {
    const parsed = fileSchema.safeParse(value);
    if (!parsed.success) {
      throw new Error(
        `The file is missing a valid “views” list (${parsed.error.issues.map(describe).join("; ")}).`,
      );
    }
    entries = parsed.data.views;
  } else {
    throw new Error("The file must contain a views list or an exported views object.");
  }

  const views: SavedView[] = [];
  const problems: ImportProblem[] = [];

  entries.forEach((entry, index) => {
    const label =
      typeof entry === "object" && entry !== null && typeof (entry as { name?: unknown }).name === "string"
        ? `“${((entry as { name: string }).name || "").slice(0, 60)}”`
        : `Entry ${index + 1}`;
    const parsed = savedViewSchema.safeParse(entry);
    if (!parsed.success) {
      problems.push({ entry: label, detail: parsed.error.issues.map(describe).join("; ") });
      return;
    }
    views.push({
      ...parsed.data,
      hiddenColumns: parsed.data.hiddenColumns,
      columnOrder: orderColumns(parsed.data.columnOrder),
    });
  });

  if (views.length === 0) {
    const detail = problems.map((p) => `${p.entry} — ${p.detail}`).join("; ");
    throw new Error(`No valid saved views were found. ${detail}`);
  }

  return { views, problems };
}

export type ImportPlan = {
  /** Views whose names do not exist yet. */
  added: SavedView[];
  /** Views whose names already exist and will replace the stored copy. */
  replaced: SavedView[];
};

/** Splits imported views into additions and same-name replacements. */
export function planImport(existing: SavedView[], imported: SavedView[]): ImportPlan {
  const names = new Set(existing.map((v) => v.name));
  const added: SavedView[] = [];
  const replaced: SavedView[] = [];
  imported.forEach((view) => (names.has(view.name) ? replaced : added).push(view));
  return { added, replaced };
}

/** Applies an import: same-name views are replaced in place, new ones appended. */
export function applyImport(existing: SavedView[], imported: SavedView[]): SavedView[] {
  const byName = new Map(imported.map((view) => [view.name, view]));
  const kept = existing.map((view) => {
    const replacement = byName.get(view.name);
    return replacement ? { ...replacement, id: view.id } : view;
  });
  const additions = imported
    .filter((view) => !existing.some((v) => v.name === view.name))
    .map((view, index) => ({ ...view, id: `view-${Date.now().toString(36)}-${index}` }));
  return [...kept, ...additions].slice(-25);
}
