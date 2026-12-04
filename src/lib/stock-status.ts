import type { StockRow } from "./types";

export type StockStatusKey = "minus" | "below-min" | "safe" | "zero" | "available";

export interface StockStatus {
  key: StockStatusKey;
  label: string;
}

export function stockStatusOf(row: StockRow): StockStatus {
  if (row.balance < 0) return { key: "minus", label: "Minus" };
  if (row.balance === 0) return { key: "zero", label: "Habis" };

  if (row.kind === "item") {
    if (row.minStock !== null && row.balance < row.minStock) {
      return { key: "below-min", label: "Di bawah minimum" };
    }
    return { key: "safe", label: "Aman" };
  }

  return { key: "available", label: "Ada stok" };
}
