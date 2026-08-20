/** Optional columns/fields in the positions ledger. "Symbol" is always shown. */
export const POSITION_COLUMNS = [
  { id: "chain", label: "Chain" },
  { id: "side", label: "Side" },
  { id: "size", label: "Size" },
  { id: "entry_price", label: "Entry" },
  { id: "current_price", label: "Current" },
  { id: "pnl", label: "P/L" },
  { id: "created_at", label: "Opened" },
  { id: "status", label: "Status" },
  { id: "notes", label: "Notes" },
] as const;

export type ColumnId = (typeof POSITION_COLUMNS)[number]["id"];

export const COLUMN_IDS = POSITION_COLUMNS.map((column) => column.id) as ColumnId[];

/** Fields hidden by default to keep the first view compact. */
export const DEFAULT_HIDDEN_COLUMNS: ColumnId[] = ["notes"];

export function isColumnId(value: unknown): value is ColumnId {
  return typeof value === "string" && (COLUMN_IDS as string[]).includes(value);
}
