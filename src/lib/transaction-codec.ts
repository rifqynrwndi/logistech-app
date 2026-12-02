import type { Status, Transaction } from "./types";

type TransactionField = keyof Transaction;

interface FieldCodec {
  toSheet: (row: Transaction) => unknown;
  fromSheet: (value: unknown) => unknown;
  toCompact: (row: Transaction) => unknown;
  fromCompact: (value: unknown) => unknown;
}

function text(value: unknown) {
  return String(value ?? "").trim();
}

function nullableText(value: unknown) {
  const result = text(value);
  return result || null;
}

function number(value: unknown) {
  const result = Number(value);
  return Number.isFinite(result) ? result : 0;
}

function status(value: unknown): Status | null {
  const result = text(value).toUpperCase();
  return result === "KELUAR" || result === "MASUK" ? result : null;
}

function dateToSerial(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  return Math.round(
    (Date.UTC(year, month - 1, day) - Date.UTC(1899, 11, 30)) / 86_400_000,
  );
}

function serialToISO(value: unknown): string {
  if (typeof value === "number" && Number.isFinite(value)) {
    const ms = Date.UTC(1899, 11, 30) + Math.round(value * 86_400_000);
    return new Date(ms).toISOString().slice(0, 10);
  }
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  const raw = text(value);
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
  return raw;
}

function poFromSheet(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(Math.trunc(value));
  }
  return text(value).replace(/\.0$/, "") || null;
}

const fieldCodecs: Record<TransactionField, FieldCodec> = {
  id: {
    toSheet: (row) => row.id,
    fromSheet: text,
    toCompact: (row) => row.id,
    fromCompact: text,
  },
  tanggal: {
    toSheet: (row) => dateToSerial(row.tanggal),
    fromSheet: serialToISO,
    toCompact: (row) => row.tanggal,
    fromCompact: text,
  },
  namaItem: {
    toSheet: (row) => row.namaItem,
    fromSheet: text,
    toCompact: (row) => row.namaItem,
    fromCompact: text,
  },
  code: {
    toSheet: (row) => row.code,
    fromSheet: text,
    toCompact: (row) => row.code,
    fromCompact: text,
  },
  jumlah: {
    toSheet: (row) => row.jumlah,
    fromSheet: number,
    toCompact: (row) => row.jumlah,
    fromCompact: number,
  },
  po: {
    toSheet: (row) => (row.po ? Number(row.po) : ""),
    fromSheet: poFromSheet,
    toCompact: (row) => row.po,
    fromCompact: nullableText,
  },
  supplier: {
    toSheet: (row) => row.supplier ?? "",
    fromSheet: nullableText,
    toCompact: (row) => row.supplier,
    fromCompact: nullableText,
  },
  status: {
    toSheet: (row) => row.status,
    fromSheet: status,
    toCompact: (row) => row.status,
    fromCompact: status,
  },
  tujuan: {
    toSheet: (row) => row.tujuan,
    fromSheet: text,
    toCompact: (row) => row.tujuan,
    fromCompact: text,
  },
  keterangan: {
    toSheet: (row) => row.keterangan,
    fromSheet: text,
    toCompact: (row) => row.keterangan,
    fromCompact: text,
  },
};

const TRANSACTION_FIELDS: TransactionField[] = [
  "id",
  "tanggal",
  "namaItem",
  "code",
  "jumlah",
  "po",
  "supplier",
  "status",
  "tujuan",
  "keterangan",
];

/** Sheet columns A..K. Column J is intentionally blank. */
const SHEET_FIELDS: (TransactionField | null)[] = [
  "id",
  "tanggal",
  "namaItem",
  "code",
  "jumlah",
  "po",
  "supplier",
  "status",
  "tujuan",
  null,
  "keterangan",
];

export function encodeSheetTransaction(row: Transaction) {
  return SHEET_FIELDS.map((field) =>
    field ? fieldCodecs[field].toSheet(row) : "",
  );
}

export function decodeSheetTransaction(row: unknown[]): Transaction | null {
  const candidate: Partial<Transaction> = {};
  SHEET_FIELDS.forEach((field, index) => {
    if (!field) return;
    (candidate as Record<string, unknown>)[field] =
      fieldCodecs[field].fromSheet(row[index]);
  });

  if (!candidate.id || !candidate.status) return null;
  return candidate as Transaction;
}

export function encodeTransactions(rows: Transaction[]) {
  return JSON.stringify(
    rows.map((row) =>
      TRANSACTION_FIELDS.map((field) => fieldCodecs[field].toCompact(row)),
    ),
  );
}

export function decodeTransactions(payload: string): Transaction[] {
  try {
    const rows = JSON.parse(payload) as unknown[][];
    if (!Array.isArray(rows)) return [];

    return rows.flatMap((row) => {
      const candidate: Partial<Transaction> = {};
      TRANSACTION_FIELDS.forEach((field, index) => {
        (candidate as Record<string, unknown>)[field] =
          fieldCodecs[field].fromCompact(row[index]);
      });
      if (!candidate.id || !candidate.status) return [];
      return [candidate as Transaction];
    });
  } catch {
    return [];
  }
}
