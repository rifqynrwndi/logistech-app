import type { StockRow } from "./types";

export type StockStatusFilter =
  | "all"
  | "safe"
  | "below-min"
  | "minus"
  | "zero";

export function zeroLast(a: number, b: number) {
  if (a === 0 && b !== 0) return 1;
  if (a !== 0 && b === 0) return -1;
  return 0;
}

export function groupTotal(rows: StockRow[]) {
  return rows.reduce(
    (acc, row) => ({
      received: acc.received + row.received,
      issued: acc.issued + row.issued,
      balance: acc.balance + row.balance,
    }),
    { received: 0, issued: 0, balance: 0 },
  );
}

export function itemMatchesStatus(
  item: StockRow,
  children: StockRow[],
  filter: StockStatusFilter,
) {
  if (filter === "all") return true;
  const negative =
    item.balance < 0 || children.some((child) => child.balance < 0);
  const belowMin = item.minStock !== null && item.balance < item.minStock;

  if (filter === "minus") return negative;
  if (filter === "below-min") {
    return !negative && item.balance > 0 && belowMin;
  }
  if (filter === "zero") return item.balance === 0;
  return !negative && item.balance > 0 && !belowMin;
}

export function poMatchesStatus(
  total: { balance: number },
  rows: StockRow[],
  filter: StockStatusFilter,
) {
  if (filter === "all") return true;
  const belowMin = rows.some(
    (row) => row.minStock !== null && row.balance < row.minStock,
  );
  if (filter === "minus") return total.balance < 0;
  if (filter === "below-min") return total.balance > 0 && belowMin;
  if (filter === "zero") return total.balance === 0;
  return total.balance > 0 && !belowMin;
}
