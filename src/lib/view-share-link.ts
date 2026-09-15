import { parseSavedViews, type SavedView } from "@/lib/positions-view-prefs";

/**
 * Share links carry a whole saved view inside the URL, so a link can be pasted
 * into anyone's browser and opened straight away — no file to export or import.
 */
export const SHARE_PARAM = "v";
const SHARE_PATH = "/view";

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(token: string): string {
  const padded = token.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(padded + "=".repeat((4 - (padded.length % 4)) % 4));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/** Packs the view's layout, filters and report settings into a URL-safe token. */
export function encodeSharedView(view: SavedView): string {
  return toBase64Url(
    JSON.stringify({
      id: view.id,
      name: view.name,
      description: view.description,
      sortKey: view.sortKey,
      sortDir: view.sortDir,
      statusFilter: view.statusFilter,
      search: view.search,
      hiddenColumns: view.hiddenColumns,
      columnOrder: view.columnOrder,
      pinned: view.pinned,
      report: view.report,
      defi: view.defi,
    }),
  );
}

/** Reads a share token back into a saved view, or null when it is not readable. */
export function decodeSharedView(token: string): SavedView | null {
  try {
    const raw = JSON.parse(fromBase64Url(token));
    return parseSavedViews([raw])[0] ?? null;
  } catch {
    return null;
  }
}

/** Full link to open a view directly, e.g. https://example.com/view?v=… */
export function buildShareLink(view: SavedView, origin: string): string {
  return `${origin.replace(/\/$/, "")}${SHARE_PATH}?${SHARE_PARAM}=${encodeSharedView(view)}`;
}
