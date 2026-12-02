import type { Status, Transaction } from "./types";

type TransactionTuple = [
  string,
  string,
  string,
  string,
  number,
  string | null,
  string | null,
  Status,
  string,
  string,
];

export function encodeTransactions(rows: Transaction[]) {
  const tuples: TransactionTuple[] = rows.map((row) => [
    row.id,
    row.tanggal,
    row.namaItem,
    row.code,
    row.jumlah,
    row.po,
    row.supplier,
    row.status,
    row.tujuan,
    row.keterangan,
  ]);
  return JSON.stringify(tuples);
}

export function decodeTransactions(payload: string): Transaction[] {
  try {
    const rows = JSON.parse(payload) as TransactionTuple[];
    if (!Array.isArray(rows)) return [];
    return rows.map((row) => ({
      id: String(row[0] ?? ""),
      tanggal: String(row[1] ?? ""),
      namaItem: String(row[2] ?? ""),
      code: String(row[3] ?? ""),
      jumlah: Number(row[4] ?? 0),
      po: row[5] === null || row[5] === undefined ? null : String(row[5]),
      supplier:
        row[6] === null || row[6] === undefined ? null : String(row[6]),
      status: row[7] === "MASUK" ? "MASUK" : "KELUAR",
      tujuan: String(row[8] ?? ""),
      keterangan: String(row[9] ?? ""),
    }));
  } catch {
    return [];
  }
}
