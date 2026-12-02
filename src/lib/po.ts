import type {
  Allocation,
  Item,
  PoBalance,
  StockRow,
  Transaction,
} from "./types";

function sortBalances(balances: PoBalance[]) {
  return balances.sort((a, b) => {
    if (a.firstReceived !== b.firstReceived) {
      return a.firstReceived.localeCompare(b.firstReceived);
    }
    return a.po.localeCompare(b.po);
  });
}

export function computePoBalancesFromRows(
  rows: Transaction[],
  code: string,
): PoBalance[] {
  const byPo = new Map<string, PoBalance>();

  for (const tx of rows) {
    if (tx.code !== code || !tx.po) continue;

    const current = byPo.get(tx.po) ?? {
      itemCode: code,
      po: tx.po,
      supplier: tx.supplier ?? "—",
      received: 0,
      issued: 0,
      balance: 0,
      firstReceived: tx.tanggal,
      lastReceived: tx.tanggal,
    };

    if (tx.status === "MASUK") {
      current.received += tx.jumlah;
      if (tx.tanggal < current.firstReceived) current.firstReceived = tx.tanggal;
      if (tx.tanggal > current.lastReceived) current.lastReceived = tx.tanggal;
    } else {
      current.issued += tx.jumlah;
    }

    if (tx.supplier) current.supplier = tx.supplier;
    current.balance = current.received - current.issued;
    byPo.set(tx.po, current);
  }

  return sortBalances(Array.from(byPo.values()));
}

export function computePoBalances(
  transactions: Transaction[],
  code: string,
): PoBalance[] {
  return computePoBalancesFromRows(
    transactions.filter((tx) => tx.code === code),
    code,
  );
}

export function computeAllPoBalances(
  transactions: Transaction[],
): Map<string, PoBalance[]> {
  const byCode = new Map<string, Map<string, PoBalance>>();

  for (const tx of transactions) {
    if (!tx.code || !tx.po) continue;
    let byPo = byCode.get(tx.code);
    if (!byPo) {
      byPo = new Map();
      byCode.set(tx.code, byPo);
    }

    const current = byPo.get(tx.po) ?? {
      itemCode: tx.code,
      po: tx.po,
      supplier: tx.supplier ?? "—",
      received: 0,
      issued: 0,
      balance: 0,
      firstReceived: tx.tanggal,
      lastReceived: tx.tanggal,
    };

    if (tx.status === "MASUK") {
      current.received += tx.jumlah;
      if (tx.tanggal < current.firstReceived) current.firstReceived = tx.tanggal;
      if (tx.tanggal > current.lastReceived) current.lastReceived = tx.tanggal;
    } else {
      current.issued += tx.jumlah;
    }
    if (tx.supplier) current.supplier = tx.supplier;
    current.balance = current.received - current.issued;
    byPo.set(tx.po, current);
  }

  const result = new Map<string, PoBalance[]>();
  for (const [code, byPo] of byCode) {
    result.set(code, sortBalances(Array.from(byPo.values())));
  }
  return result;
}

function compareOldestFirst(a: PoBalance, b: PoBalance) {
  if (a.firstReceived !== b.firstReceived) {
    return a.firstReceived.localeCompare(b.firstReceived);
  }
  return a.po.localeCompare(b.po);
}

/**
 * Continue the PO that was used in the last KELUAR for this item.
 * When it runs out, move to the next newer PO (not the newest overall).
 * Without history, fall back to the oldest PO with stock.
 *
 * The returned array is also the sheet write order: newer POs first,
 * anchor PO last, then the no-PO shortfall row.
 */
export function allocateForKeluar(
  qty: number,
  balances: PoBalance[],
  lastIssuedPo: string | null,
): Allocation[] {
  if (qty <= 0) return [];

  const anchor = lastIssuedPo
    ? balances.find((balance) => balance.po === lastIssuedPo)
    : undefined;

  const candidates = anchor
    ? [
        ...(anchor.balance > 0 ? [anchor] : []),
        ...balances
          .filter(
            (balance) =>
              balance.po !== anchor.po &&
              balance.balance > 0 &&
              balance.firstReceived >= anchor.firstReceived,
          )
          .sort(compareOldestFirst),
      ]
    : balances
        .filter((balance) => balance.balance > 0)
        .sort(compareOldestFirst);

  const taken: Allocation[] = [];
  let remaining = qty;

  for (const po of candidates) {
    if (remaining <= 0) break;
    const take = Math.min(remaining, po.balance);
    taken.push({
      po: po.po,
      supplier: po.supplier,
      qty: take,
      balance: po.balance,
    });
    remaining -= take;
  }

  // Sheet/UI order: newest non-anchor first, anchor last.
  const allocations = taken.reverse();

  if (remaining > 0) {
    // The shortfall row goes last and intentionally has no PO.
    allocations.push({
      po: "",
      supplier: "",
      qty: remaining,
      balance: 0,
      shortfall: true,
    });
  }

  return allocations;
}

export function getUnitFactor(item: Item, unit: string) {
  return item.units.find((option) => option.unit === unit)?.factor ?? 1;
}

export function convertToBase(item: Item, qty: number, unit: string) {
  return qty * getUnitFactor(item, unit);
}

export function getUnitOptions(item: Item) {
  return item.units.length > 0 ? item.units : [{ unit: item.unit, factor: 1 }];
}

export function itemStock(transactions: Transaction[], code: string) {
  let stock = 0;
  for (const tx of transactions) {
    if (tx.code !== code) continue;
    stock += tx.status === "MASUK" ? tx.jumlah : -tx.jumlah;
  }
  return stock;
}

export function buildStockRows(
  items: Item[],
  transactions: Transaction[],
): StockRow[] {
  const rows: StockRow[] = [];
  const byCode = new Map<string, Transaction[]>();

  for (const tx of transactions) {
    const list = byCode.get(tx.code);
    if (list) list.push(tx);
    else byCode.set(tx.code, [tx]);
  }

  for (const item of items) {
    const itemTxs = byCode.get(item.code);
    if (!itemTxs || itemTxs.length === 0) continue;

    let received = 0;
    let issued = 0;
    let noPoReceived = 0;
    let noPoIssued = 0;

    for (const tx of itemTxs) {
      if (tx.status === "MASUK") {
        received += tx.jumlah;
        if (!tx.po) noPoReceived += tx.jumlah;
      } else {
        issued += tx.jumlah;
        if (!tx.po) noPoIssued += tx.jumlah;
      }
    }

    rows.push({
      key: `item:${item.code}`,
      itemCode: item.code,
      itemName: item.name,
      po: null,
      supplier: null,
      received,
      issued,
      balance: received - issued,
      minStock: item.minStock,
      unit: item.unit,
      kind: "item",
    });

    const balances = computePoBalancesFromRows(itemTxs, item.code);
    for (const po of balances) {
      rows.push({
        key: `po:${item.code}:${po.po}`,
        itemCode: item.code,
        itemName: item.name,
        po: po.po,
        supplier: po.supplier,
        received: po.received,
        issued: po.issued,
        balance: po.balance,
        minStock: item.minStock,
        unit: item.unit,
        kind: "po",
      });
    }

    if (noPoReceived > 0 || noPoIssued > 0) {
      rows.push({
        key: `no-po:${item.code}`,
        itemCode: item.code,
        itemName: item.name,
        po: null,
        supplier: null,
        received: noPoReceived,
        issued: noPoIssued,
        balance: noPoReceived - noPoIssued,
        minStock: item.minStock,
        unit: item.unit,
        kind: "no-po",
      });
    }
  }

  return rows;
}
