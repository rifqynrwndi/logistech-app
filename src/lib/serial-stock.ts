import { isSerialItem, serialNumbersFromNote, serialPoMap } from "./serial";
import type { Transaction } from "./types";

export interface SerialStockRow {
  serial: number;
  po: string | null;
  supplier: string | null;
  startDate: string | null;
  incoming: number;
  outgoing: number;
  balance: number;
  available: boolean;
}

export interface SerialStockBreakdown {
  itemCode: string;
  itemName: string;
  maxSerial: number;
  rows: SerialStockRow[];
  availableSerials: number[];
  emptySerials: number[];
  totalIncoming: number;
  totalOutgoing: number;
  totalBalance: number;
}

/**
 * Per-nomor-urut balance for the serialized item.
 *
 * Each serial starts from its latest MASUK PO (the same mapping used by the
 * KELUAR form). All MASUK rows for that serial in that PO are added together;
 * every KELUAR row for that serial after the earliest MASUK date in the PO is
 * subtracted, regardless of the PO written on the KELUAR row. Rows that list
 * several nomor urut are split equally among the listed numbers.
 */
export function buildSerialStockBreakdowns(
  transactions: Transaction[],
): SerialStockBreakdown[] {
  const groups = new Map<
    string,
    {
      itemName: string;
      entries: { tx: Transaction; numbers: number[] }[];
    }
  >();

  for (const tx of transactions) {
    if (!tx.code) continue;
    if (!isSerialItem({ code: tx.code, name: tx.namaItem })) continue;

    let group = groups.get(tx.code);
    if (!group) {
      group = { itemName: tx.namaItem, entries: [] };
      groups.set(tx.code, group);
    }
    const numbers = serialNumbersFromNote(tx.keterangan).filter(
      (number) => number > 0,
    );
    group.entries.push({ tx, numbers });
  }

  const breakdowns: SerialStockBreakdown[] = [];

  for (const [itemCode, group] of groups) {
    const itemTransactions = group.entries.map((entry) => entry.tx);
    const poMap = serialPoMap(itemTransactions, itemCode);

    let maxSerial = 0;
    for (const { numbers } of group.entries) {
      for (const number of numbers) {
        if (number > maxSerial) maxSerial = number;
      }
    }
    for (const key of Object.keys(poMap)) {
      const number = Number(key);
      if (Number.isFinite(number) && number > maxSerial) {
        maxSerial = number;
      }
    }
    if (maxSerial <= 0) continue;

    const rows: SerialStockRow[] = [];

    for (let serial = 1; serial <= maxSerial; serial += 1) {
      const info = poMap[String(serial)];
      if (!info) {
        rows.push({
          serial,
          po: null,
          supplier: null,
          startDate: null,
          incoming: 0,
          outgoing: 0,
          balance: 0,
          available: false,
        });
        continue;
      }

      const po = info.po;
      const masukEntries = group.entries.filter(
        ({ tx, numbers }) =>
          tx.status === "MASUK" &&
          tx.po === po &&
          numbers.includes(serial),
      );

      const startDate =
        masukEntries.length > 0
          ? masukEntries
              .map(({ tx }) => tx.tanggal)
              .sort()
              .at(0) ?? info.tanggal
          : info.tanggal;

      const incoming = Math.round(
        masukEntries.reduce(
          (total, { tx, numbers }) => total + tx.jumlah / numbers.length,
          0,
        ),
      );

      let outgoingRaw = 0;
      for (const { tx, numbers } of group.entries) {
        if (tx.status !== "KELUAR") continue;
        if (tx.tanggal < startDate) continue;
        if (!numbers.includes(serial)) continue;
        outgoingRaw += tx.jumlah / numbers.length;
      }
      const outgoing = Math.round(outgoingRaw);
      const balance = Math.max(0, incoming - outgoing);

      rows.push({
        serial,
        po,
        supplier: info.supplier ?? null,
        startDate,
        incoming,
        outgoing,
        balance,
        available: balance > 0,
      });
    }

    if (rows.every((row) => !row.po)) continue;

    breakdowns.push({
      itemCode,
      itemName: group.itemName,
      maxSerial,
      rows,
      availableSerials: rows
        .filter((row) => row.available)
        .map((row) => row.serial),
      emptySerials: rows
        .filter((row) => !row.available)
        .map((row) => row.serial),
      totalIncoming: rows.reduce((total, row) => total + row.incoming, 0),
      totalOutgoing: rows.reduce((total, row) => total + row.outgoing, 0),
      totalBalance: rows.reduce((total, row) => total + row.balance, 0),
    });
  }

  return breakdowns.sort((a, b) => a.itemCode.localeCompare(b.itemCode));
}
