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
  const map: Record<string, string | null> = {};
  // Transactions arrive newest-input first: the first PO-bearing KELUAR wins.
  for (const tx of transactions) {
    if (tx.status === "KELUAR" && tx.code && tx.po && map[tx.code] === undefined) {
      map[tx.code] = tx.po;
    }
  }
  return map;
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
