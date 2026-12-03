import { buildStockRows, computeAllPoBalances } from "./po";
import type {
  Item,
  ItemWithStock,
  PoBalance,
  StockRow,
  Transaction,
} from "./types";

export interface CatalogModel {
  products: ItemWithStock[];
  stockRows: StockRow[];
  poByCode: Record<string, PoBalance[]>;
  lastIssuedPoByCode: Record<string, string | null>;
}

function ledgerStockByCode(transactions: Transaction[]) {
  const stock = new Map<string, number>();
  for (const tx of transactions) {
    const delta = tx.status === "MASUK" ? tx.jumlah : -tx.jumlah;
    stock.set(tx.code, (stock.get(tx.code) ?? 0) + delta);
  }
  return stock;
}

function lastIssuedByCode(transactions: Transaction[]) {
  const latest = new Map<string, { tanggal: string; po: string }>();

  // Use the latest KELUAR date, not sheet row order. Rows can be inserted or
  // moved in the middle of the sheet; the newest input row is not necessarily
  // the most recent transaction date.
  for (const tx of transactions) {
    if (tx.status !== "KELUAR" || !tx.code || !tx.po) continue;
    const current = latest.get(tx.code);
    if (!current || tx.tanggal > current.tanggal) {
      latest.set(tx.code, { tanggal: tx.tanggal, po: tx.po });
    }
  }

  return Object.fromEntries(
    Array.from(latest, ([code, value]) => [code, value.po]),
  ) as Record<string, string | null>;
}

/**
 * One stock definition for the whole app: ledger received − issued.
 * The STOCK sheet supplies minimums, not item balances.
 */
export function buildCatalogModel({
  products,
  stockItems,
  transactions,
}: {
  products: Item[];
  stockItems: Item[];
  transactions: Transaction[];
}): CatalogModel {
  const stockByCode = ledgerStockByCode(transactions);
  const poGrouped = computeAllPoBalances(transactions);

  const withStock = (item: Item): ItemWithStock => ({
    ...item,
    stock: stockByCode.get(item.code) ?? 0,
  });

  const productItems = products.map(withStock);
  const stockCatalog = stockItems.map(withStock);
  const poByCode = Object.fromEntries(
    productItems.map((item) => [item.code, poGrouped.get(item.code) ?? []]),
  );

  return {
    products: productItems,
    stockRows: buildStockRows(stockCatalog, transactions),
    poByCode,
    lastIssuedPoByCode: lastIssuedByCode(transactions),
  };
}
