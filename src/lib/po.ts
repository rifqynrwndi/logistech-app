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

const OVER_PO_PATTERN = /OVER\s+DARI(?:\s+PO)?\s*(\d{6,9})/i;

/**
 * A MASUK row can physically belong to an older PO even when it was entered
 * under a newer PO number. The note "OVER DARI PO ..." says where that stock
 * really belongs, so stock-by-PO must count it there.
 */
export function stockPoOf(transaction: Transaction) {
  if (transaction.status === "MASUK") {
    const match = transaction.keterangan.match(OVER_PO_PATTERN);
    if (match) return match[1];
  }
  return transaction.po;
}

function addToPoBalance(
  byPo: Map<string, PoBalance>,
  transaction: Transaction,
) {
  const po = stockPoOf(transaction) ?? "";

  const reassigned = po !== (transaction.po ?? "");
  const current = byPo.get(po) ?? {
    itemCode: transaction.code,
    po,
    supplier: transaction.supplier ?? "—",
    received: 0,
    issued: 0,
    balance: 0,
    firstReceived: transaction.tanggal,
    lastReceived: transaction.tanggal,
  };

  if (transaction.status === "MASUK") {
    current.received += transaction.jumlah;
    if (transaction.tanggal < current.firstReceived) {
      current.firstReceived = transaction.tanggal;
    }
    if (transaction.tanggal > current.lastReceived) {
      current.lastReceived = transaction.tanggal;
    }
  } else {
    current.issued += transaction.jumlah;
  }

  if (
    transaction.supplier &&
    (!reassigned || current.supplier === "—")
  ) {
    current.supplier = transaction.supplier;
  }

  current.balance = current.received - current.issued;
  byPo.set(po, current);
}

export function computePoBalancesFromRows(
  rows: Transaction[],
  code: string,
): PoBalance[] {
  return computeNettedBuckets(rows, code).filter(
    (balance) => balance.po !== "",
  );
}

export function computeRawPoBalancesFromRows(
  rows: Transaction[],
  code: string,
): PoBalance[] {
  const byPo = new Map<string, PoBalance>();
  for (const tx of rows) {
    if (tx.code !== code) continue;
    addToPoBalance(byPo, tx);
  }
  return sortBalances(Array.from(byPo.values())).filter(
    (balance) => balance.po !== "",
  );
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
    if (!tx.code) continue;
    let byPo = byCode.get(tx.code);
    if (!byPo) {
      byPo = new Map();
      byCode.set(tx.code, byPo);
    }
    addToPoBalance(byPo, tx);
  }

  const result = new Map<string, PoBalance[]>();
  for (const [code, byPo] of byCode) {
    result.set(
      code,
      netPoBalances(Array.from(byPo.values())).filter(
        (balance) => balance.po !== "",
      ),
    );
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
 * Cover negative PO balances with positive stock from the oldest POs first.
 * This is only a read model: no transaction rows are changed. It is skipped
 * when the item itself is short, because then the minus is real.
 */
function netPoBalances(balances: PoBalance[]) {
  const total = balances.reduce((sum, balance) => sum + balance.balance, 0);
  if (total < 0) return sortBalances(balances);

  const positives = balances
    .filter((balance) => balance.balance > 0)
    .sort(compareOldestFirst);
  const negatives = balances.filter((balance) => balance.balance < 0);

  let positiveIndex = 0;
  for (const negative of negatives) {
    let need = -negative.balance;

    while (need > 0 && positiveIndex < positives.length) {
      const positive = positives[positiveIndex];
      const taken = Math.min(need, positive.balance);
      if (taken <= 0) {
        positiveIndex += 1;
        continue;
      }

      positive.balance -= taken;
      positive.issued += taken;
      negative.balance += taken;
      negative.issued -= taken;
      need -= taken;

      if (positive.balance <= 0) positiveIndex += 1;
    }
  }

  return sortBalances(balances);
}

function computeNettedBuckets(rows: Transaction[], code: string) {
  const byPo = new Map<string, PoBalance>();
  for (const tx of rows) {
    if (tx.code !== code) continue;
    addToPoBalance(byPo, tx);
  }
  return netPoBalances(Array.from(byPo.values()));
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

    for (const tx of itemTxs) {
      if (tx.status === "MASUK") {
        received += tx.jumlah;
      } else {
        issued += tx.jumlah;
      }
    }

    const receiptDates = new Map<
      string,
      { first: string; last: string }
    >();
    for (const tx of itemTxs) {
      if (tx.status !== "MASUK") continue;
      const po = stockPoOf(tx) ?? "";
      const current = receiptDates.get(po);
      if (!current) {
        receiptDates.set(po, { first: tx.tanggal, last: tx.tanggal });
        continue;
      }
      if (tx.tanggal < current.first) current.first = tx.tanggal;
      if (tx.tanggal > current.last) current.last = tx.tanggal;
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
      firstReceived: null,
      lastReceived: null,
    });

    const balances = computeNettedBuckets(itemTxs, item.code);
    for (const balance of balances) {
      const receipt = receiptDates.get(balance.po);

      if (!balance.po) {
        rows.push({
          key: `no-po:${item.code}`,
          itemCode: item.code,
          itemName: item.name,
          po: null,
          supplier: null,
          received: balance.received,
          issued: balance.issued,
          balance: balance.balance,
          minStock: item.minStock,
          unit: item.unit,
          kind: "no-po",
          firstReceived: receipt?.first ?? null,
          lastReceived: receipt?.last ?? null,
        });
        continue;
      }

      rows.push({
        key: `po:${item.code}:${balance.po}`,
        itemCode: item.code,
        itemName: item.name,
        po: balance.po,
        supplier: balance.supplier,
        received: balance.received,
        issued: balance.issued,
        balance: balance.balance,
        minStock: item.minStock,
        unit: item.unit,
        kind: "po",
        firstReceived: receipt?.first ?? null,
        lastReceived: receipt?.last ?? null,
      });
    }
  }

  return rows;
}
