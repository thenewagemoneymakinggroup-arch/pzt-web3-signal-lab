import type { PositionRow } from "@/lib/positions.functions";

/** Human-readable column headers, in export order. */
const HEADERS = [
  "Status",
  "Symbol",
  "Chain",
  "Side",
  "Size",
  "Entry Price (USD)",
  "Current Price (USD)",
  "Unrealised P/L (USD)",
  "Open Date",
  "Notes",
] as const;

function unrealised(row: PositionRow) {
  if (row.current_price == null) return null;
  const delta = (row.current_price - row.entry_price) * row.size;
  return row.side === "short" ? -delta : delta;
}

/** Fixed 2-decimal plain numbers (no thousands separators) so spreadsheets parse them. */
function num(value: number | null | undefined, digits = 2) {
  if (value == null || Number.isNaN(value)) return "";
  return value.toFixed(digits);
}

/** ISO calendar date (YYYY-MM-DD) — sortable and locale-independent. */
function date(value: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toISOString().slice(0, 10);
}

function title(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function cell(value: string) {
  if (value === "") return "";
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export function buildPositionsCsv(rows: PositionRow[]) {
  const lines = [HEADERS.join(",")];
  for (const row of rows) {
    lines.push(
      [
        cell(title(row.status)),
        cell(row.market),
        cell(row.chain),
        cell(title(row.side)),
        cell(num(row.size, 4)),
        cell(num(row.entry_price)),
        cell(num(row.current_price)),
        cell(num(unrealised(row))),
        cell(date(row.created_at)),
        cell(row.notes ?? ""),
      ].join(","),
    );
  }
  return `${lines.join("\n")}\n`;
}

export function downloadCsv(filename: string, contents: string) {
  const blob = new Blob([contents], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
