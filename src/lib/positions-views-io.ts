import { z } from "zod";
import { COLUMN_IDS, orderColumns, type ColumnId } from "@/lib/positions-columns";
import { parseReportSettings, type SavedView
  parseDefiSettings,
} from "@/lib/positions-view-prefs";

export const VIEWS_FILE_KIND = "pzt.positions.views";
/** Current export schema version. Bumped whenever the saved-view shape changes. */
export const VIEWS_FILE_VERSION = 2;

type ViewsFile = {
  kind: string;
  /** Legacy field kept for readers of v1 files. */
  version: number;
  schemaVersion: number;
  exportedAt: string;
  /** Ids of pinned views, in the exact order they should appear at the top after import. */
  pinnedOrder: string[];
  views: SavedView[];
};

/** Serialises saved views to a portable JSON document that can be moved between devices. */
export function buildViewsFile(views: SavedView[]): string {
  // Pinned views are written first, in their current order, so an import restores
  // favourites (and their ordering) deterministically on any device.
  const ordered = [...views.filter((v) => v.pinned), ...views.filter((v) => !v.pinned)];
  const payload: ViewsFile = {
    kind: VIEWS_FILE_KIND,
    version: VIEWS_FILE_VERSION,
    schemaVersion: VIEWS_FILE_VERSION,
    exportedAt: new Date().toISOString(),
    pinnedOrder: ordered.filter((v) => v.pinned).map((v) => v.id),
    views: ordered,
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
  description: z.string().max(240, "description is longer than 240 characters").optional(),
  report: z.unknown().optional(),
  defi: z.unknown().optional(),
  sortKey: z.enum(["status", "market", "size", "created_at", "pnl"]),
  sortDir: z.enum(["asc", "desc"]),
  statusFilter: z.enum(["all", "open", "closed"]),
  search: z.string().max(120, "search is longer than 120 characters"),
  hiddenColumns: z.array(columnId).max(COLUMN_IDS.length),
  columnOrder: z.array(columnId).max(COLUMN_IDS.length),
  pinned: z.boolean().optional(),
  lastAppliedAt: z.number().finite().nullable().optional(),
});


const fileSchema = z.object({
  views: z.array(z.unknown()).min(1, "the file contains no views"),
  schemaVersion: z.number().int().positive().optional(),
  version: z.number().int().positive().optional(),
  pinnedOrder: z.array(z.string()).optional(),
});

export type ImportProblem = { entry: string; detail: string };

/** One duplicate id that was resolved by rekeying, so callers can show where it landed. */
export type ImportRekey = { name: string; fromId: string; toId: string };

export type ImportResult = {
  views: SavedView[];
  problems: ImportProblem[];
  /** Duplicate ids that were rekeyed, in file order. */
  rekeyed: ImportRekey[];
  /** Schema version detected in the file (0 when the file was a bare array). */
  schemaVersion: number;
  /** Human-readable notes about migrations applied to older formats. */
  warnings: string[];
};

/**
 * Versioned, dated export filename, e.g.
 * `pzt-saved-views-v2-2026-08-20-3-views.json`.
 */
export function viewsExportFilename(count: number, date = new Date()): string {
  const stamp = date.toISOString().slice(0, 10);
  return `pzt-saved-views-v${VIEWS_FILE_VERSION}-${stamp}-${count}-view${count === 1 ? "" : "s"}.json`;
}

/**
 * One-line aria-live summary of how import conflicts were resolved: how many
 * entries were skipped versus rekeyed, and which ids the rekeyed views landed on.
 */
export function summarizeImportConflicts(
  problems: ImportProblem[],
  rekeyed: ImportRekey[],
): string {
  if (problems.length === 0 && rekeyed.length === 0) {
    return "No conflicts: every view in this file has a unique id and passed validation.";
  }
  const parts: string[] = [];
  if (problems.length > 0) {
    parts.push(`${problems.length} entr${problems.length === 1 ? "y" : "ies"} skipped`);
  }
  if (rekeyed.length > 0) {
    parts.push(
      `${rekeyed.length} view${rekeyed.length === 1 ? "" : "s"} rekeyed: ${rekeyed
        .map((r) => `“${r.name}” moved from id ${r.fromId} to ${r.toId}`)
        .join("; ")}`,
    );
  }
  return `Conflict summary: ${parts.join(", ")}.`;
}

/**
 * Upgrades a pre-v2 (or bare-array) entry to the current saved-view shape by
 * filling in fields that older exports did not carry.
 */
function migrateLegacyEntry(entry: unknown): unknown {
  if (typeof entry !== "object" || entry === null) return entry;
  const raw = entry as Record<string, unknown>;
  return {
    id: typeof raw["id"] === "string" ? raw["id"] : `legacy-${Math.random().toString(36).slice(2, 10)}`,
    name: raw["name"],
    description: typeof raw["description"] === "string" ? raw["description"] : "",
    report: parseReportSettings(raw["report"]),
    defi: parseDefiSettings(raw["defi"]),
    sortKey: raw["sortKey"] ?? "created_at",
    sortDir: raw["sortDir"] ?? "desc",
    statusFilter: raw["statusFilter"] ?? raw["filter"] ?? "all",
    search: typeof raw["search"] === "string" ? raw["search"] : "",
    hiddenColumns: Array.isArray(raw["hiddenColumns"]) ? raw["hiddenColumns"] : [],
    columnOrder: Array.isArray(raw["columnOrder"]) ? raw["columnOrder"] : COLUMN_IDS,
    pinned: raw["pinned"] === true,
    lastAppliedAt: typeof raw["lastAppliedAt"] === "number" ? raw["lastAppliedAt"] : null,
  };
}

/**
 * Turns a schema violation into a sentence a screen reader can read out, saying
 * plainly whether a required field is missing, has an incompatible type, or
 * holds a value this app does not support.
 */
function describe(issue: z.ZodIssue): string {
  const field = issue.path.join(".") || "value";
  if (issue.code === "invalid_type") {
    const received = (issue as unknown as { received?: string }).received;
    const expected = (issue as unknown as { expected?: string }).expected;
    if (received === "undefined" || received === "null") {
      return `required field “${field}” is missing`;
    }
    return `field “${field}” is incompatible (expected ${expected ?? "a different type"}, found ${received ?? "an unsupported value"})`;
  }
  if (
    issue.code === "invalid_enum_value" ||
    issue.code === "invalid_literal" ||
    issue.code === "invalid_union"
  ) {
    return `field “${field}” has a value this version does not support (${issue.message})`;
  }
  if (issue.code === "too_big" || issue.code === "too_small") {
    return `field “${field}” is out of range: ${issue.message}`;
  }
  return `field “${field}”: ${issue.message}`;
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
  let schemaVersion = VIEWS_FILE_VERSION;
  let pinnedOrder: string[] | null = null;
  const warnings: string[] = [];
  if (Array.isArray(value)) {
    entries = value;
    schemaVersion = 0;
    if (entries.length === 0) throw new Error("The file contains an empty list of views.");
  } else if (typeof value === "object" && value !== null) {
    const parsed = fileSchema.safeParse(value);
    if (!parsed.success) {
      throw new Error(
        `The file is missing a valid “views” list (${parsed.error.issues.map(describe).join("; ")}).`,
      );
    }
    entries = parsed.data.views;
    pinnedOrder = parsed.data.pinnedOrder ?? null;
    schemaVersion = parsed.data.schemaVersion ?? parsed.data.version ?? 0;
  } else {
    throw new Error("The file must contain a views list or an exported views object.");
  }

  const views: SavedView[] = [];
  const problems: ImportProblem[] = [];

  if (schemaVersion === 0) {
    warnings.push(
      "This file has no schema version, so it was treated as a legacy export and upgraded to the current format.",
    );
  } else if (schemaVersion < VIEWS_FILE_VERSION) {
    warnings.push(
      `This file uses schema version ${schemaVersion}; it was migrated to version ${VIEWS_FILE_VERSION}. Missing fields were filled with defaults.`,
    );
  } else if (schemaVersion > VIEWS_FILE_VERSION) {
    warnings.push(
      `This file uses a newer schema version (${schemaVersion}) than this app supports (${VIEWS_FILE_VERSION}). Unknown fields were ignored.`,
    );
  }
  const needsMigration = schemaVersion < VIEWS_FILE_VERSION;

  entries.forEach((entry, index) => {
    const label =
      typeof entry === "object" && entry !== null && typeof (entry as { name?: unknown }).name === "string"
        ? `“${((entry as { name: string }).name || "").slice(0, 60)}”`
        : `Entry ${index + 1}`;
    const candidate = needsMigration ? migrateLegacyEntry(entry) : entry;
    const parsed = savedViewSchema.safeParse(candidate);
    if (!parsed.success) {
      problems.push({ entry: label, detail: parsed.error.issues.map(describe).join("; ") });
      return;
    }
    views.push({
      ...parsed.data,
      description: parsed.data.description ?? "",
      report: parseReportSettings(parsed.data.report),
      defi: parseDefiSettings((parsed.data as { defi?: unknown }).defi),
      hiddenColumns: parsed.data.hiddenColumns,
      columnOrder: orderColumns(parsed.data.columnOrder),
      pinned: parsed.data.pinned === true,
      lastAppliedAt: parsed.data.lastAppliedAt ?? null,
    });

  });

  // Deterministic duplicate-ID resolution: identical id + identical name is a
  // repeated entry and is skipped; identical id with a different name is
  // rekeyed as "<id>--2", "<id>--3", … in file order so imports never collide.
  const seenIds = new Map<string, string[]>();
  const deduped: SavedView[] = [];
  const rekeyed: ImportRekey[] = [];
  views.forEach((view) => {
    const names = seenIds.get(view.id);
    if (!names) {
      seenIds.set(view.id, [view.name]);
      deduped.push(view);
      return;
    }
    if (names.includes(view.name)) {
      problems.push({
        entry: `“${view.name}”`,
        detail: `duplicate id "${view.id}" with the same name — skipped as a repeated entry`,
      });
      return;
    }
    const newId = `${view.id}--${names.length + 1}`;
    names.push(view.name);
    rekeyed.push({ name: view.name, fromId: view.id, toId: newId });
    warnings.push(
      `Duplicate id "${view.id}" found; “${view.name}” was rekeyed to "${newId}" so both views can be imported.`,
    );
    deduped.push({ ...view, id: newId });
  });
  // Restore pin state and pinned ordering from the file's pinnedOrder manifest.
  if (pinnedOrder && pinnedOrder.length > 0) {
    const rank = new Map(pinnedOrder.map((id, index) => [id, index] as const));
    deduped.forEach((view) => {
      if (rank.has(view.id)) view.pinned = true;
    });
    deduped.sort((a, b) => {
      const ra = rank.get(a.id);
      const rb = rank.get(b.id);
      if (ra === undefined && rb === undefined) return 0;
      if (ra === undefined) return 1;
      if (rb === undefined) return -1;
      return ra - rb;
    });
    warnings.push(
      `Pinned ordering restored for ${rank.size} favourite view${rank.size === 1 ? "" : "s"}.`,
    );
  }

  views.length = 0;
  views.push(...deduped);

  if (views.length === 0) {
    const detail = problems.map((p) => `${p.entry} — ${p.detail}`).join("; ");
    throw new Error(`No valid saved views were found. ${detail}`);
  }

  return { views, problems, rekeyed, schemaVersion, warnings };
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
