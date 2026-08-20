import { parseSavedViews, type SavedView } from "@/lib/positions-view-prefs";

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

/**
 * Reads an exported views document (or a bare array of views) and returns the valid views.
 * Throws a user-readable error when the file cannot be understood.
 */
export function parseViewsFile(text: string): SavedView[] {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error("That file is not valid JSON.");
  }
  const raw = Array.isArray(value)
    ? value
    : typeof value === "object" && value !== null
      ? (value as Record<string, unknown>)["views"]
      : null;
  const views = parseSavedViews(raw);
  if (views.length === 0) throw new Error("No saved views were found in that file.");
  return views;
}

/** Merges imported views into existing ones, renaming clashes and re-issuing ids. */
export function mergeViews(
  existing: SavedView[],
  imported: SavedView[],
): { views: SavedView[]; added: number } {
  const result = [...existing];
  let added = 0;
  imported.forEach((view, index) => {
    let name = view.name;
    let n = 2;
    while (result.some((v) => v.name === name)) name = `${view.name} (${n++})`.slice(0, 60);
    result.push({ ...view, id: `view-${Date.now().toString(36)}-${index}`, name });
    added += 1;
  });
  return { views: result.slice(-25), added };
}
