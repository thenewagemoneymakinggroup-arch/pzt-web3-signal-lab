import type { PositionRow } from "@/lib/positions.functions";

const HEADERS = [
  "market",
  "chain",
  "side",
  "size",
  "entry_price",
  "current_price",
  "unrealised_pnl",
  "status",
  "opened_at",
  "notes",
] as const;

function unrealised(row: PositionRow) {
  if (row.current_price == null) return null;
  const delta = (row.current_price - row.entry_price) * row.size;
  return row.side === "short" ? -delta : delta;
}

function cell(value: string | number | null) {
  if (value == null) return "";
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function buildPositionsCsv(rows: PositionRow[]) {
  const lines = [HEADERS.join(",")];
  for (const row of rows) {
    lines.push(
      [
        cell(row.market),
        cell(row.chain),
        cell(row.side),
        cell(row.size),
        cell(row.entry_price),
        cell(row.current_price),
        cell(unrealised(row)),
        cell(row.status),
        cell(row.created_at),
        cell(row.notes),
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
