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

/** Normalises a stored column order: keeps known ids, drops dupes, appends any missing. */
export function orderColumns(order: ColumnId[]): ColumnId[] {
  const seen = new Set<ColumnId>();
  const result: ColumnId[] = [];
  for (const id of order) {
    if (isColumnId(id) && !seen.has(id)) {
      seen.add(id);
      result.push(id);
    }
  }
  for (const id of COLUMN_IDS) if (!seen.has(id)) result.push(id);
  return result;
}

/** Moves a column one slot earlier/later in the given order. */
export function moveColumn(order: ColumnId[], id: ColumnId, delta: -1 | 1): ColumnId[] {
  const list = orderColumns(order);
  const index = list.indexOf(id);
  const target = index + delta;
  if (index < 0 || target < 0 || target >= list.length) return list;
  const next = [...list];
  next[index] = next[target]!;
  next[target] = id;
  return next;
}

