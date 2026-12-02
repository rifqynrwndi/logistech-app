import "server-only";

import { google } from "googleapis";
import type {
  ItemWithStock,
  Status,
  Transaction,
  UnitOption,
} from "@/lib/types";

const CACHE_TTL = 20_000;

let client: ReturnType<typeof google.sheets> | null = null;
let transactionCache: { at: number; rows: Transaction[] } | null = null;
let itemCache: { at: number; items: ItemWithStock[] } | null = null;
let stockItemCache: { at: number; items: ItemWithStock[] } | null = null;
let transactionSheetId: number | null = null;

export function isSheetsMode() {
  return process.env.DATA_SOURCE === "sheets";
}

function sheetId() {
  const id = process.env.GOOGLE_SHEET_ID;
  if (!id) throw new Error("GOOGLE_SHEET_ID belum diisi.");
  return id;
}

function assertSheetWriteEnabled() {
  if (process.env.SHEETS_WRITE !== "true") {
    throw new Error("Mode baca-saja: SHEETS_WRITE belum aktif.");
  }
  if (
    process.env.APP_ENV === "production" &&
    process.env.PRODUCTION_WRITE_APPROVED !== "true"
  ) {
    throw new Error(
      "Production write belum disetujui: PRODUCTION_WRITE_APPROVED belum true.",
    );
  }
}

function sheets() {
  if (client) return client;
  const keyFile = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (!keyFile) {
    throw new Error("GOOGLE_APPLICATION_CREDENTIALS belum diisi.");
  }
  const auth = new google.auth.GoogleAuth({
    keyFile,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
  client = google.sheets({ version: "v4", auth });
  return client;
}

export function invalidateSheetsCache() {
  transactionCache = null;
  itemCache = null;
  stockItemCache = null;
}

async function readRange(range: string) {
  const result = await sheets().spreadsheets.values.get({
    spreadsheetId: sheetId(),
    range,
    valueRenderOption: "UNFORMATTED_VALUE",
    dateTimeRenderOption: "SERIAL_NUMBER",
  });
  return result.data.values ?? [];
}

function serialToISO(value: unknown): string {
  if (typeof value === "number" && Number.isFinite(value)) {
    const ms = Date.UTC(1899, 11, 30) + Math.round(value * 86_400_000);
    return new Date(ms).toISOString().slice(0, 10);
  }
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  const text = String(value ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10);
  const parsed = new Date(text);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
  return text;
}

function poToString(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(Math.trunc(value));
  }
  const text = String(value).trim().replace(/\.0$/, "");
  return text || null;
}

function toNumber(value: unknown) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function toText(value: unknown) {
  return String(value ?? "").trim();
}

function dateToSerial(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  return Math.round(
    (Date.UTC(year, month - 1, day) - Date.UTC(1899, 11, 30)) / 86_400_000,
  );
}

export async function readSheetTransactions(force = false): Promise<Transaction[]> {
  if (!force && transactionCache && Date.now() - transactionCache.at < CACHE_TTL) {
    return transactionCache.rows;
  }

  const rows = await readRange("TRANSAKSI!A2:K");
  const transactions: Transaction[] = [];

  rows.forEach((row) => {
    const id = toText(row[0]);
    if (!id) return;
    const status = toText(row[7]).toUpperCase() as Status;
    if (status !== "KELUAR" && status !== "MASUK") return;

    transactions.push({
      id,
      tanggal: serialToISO(row[1]),
      namaItem: toText(row[2]),
      code: toText(row[3]),
      jumlah: toNumber(row[4]),
      po: poToString(row[5]),
      supplier: toText(row[6]) || null,
      status,
      tujuan: toText(row[8]),
      keterangan: toText(row[10]),
    });
  });

  // Sheet rows are append-only, so the last row is the newest input.
  // Reverse instead of sorting by transaction date: backdated input must
  // still appear above older rows.
  transactions.reverse();

  transactionCache = { at: Date.now(), rows: transactions };
  return transactions;
}

interface ProductRow {
  code: string;
  name: string;
}

interface StockRow {
  code: string;
  name: string;
  stock: number;
  minStock: number | null;
}

async function readProducts(): Promise<ProductRow[]> {
  const rows = await readRange("PRODUCT LIST!A2:B");
  const map = new Map<string, ProductRow>();
  for (const row of rows) {
    const name = toText(row[0]);
    const code = toText(row[1]);
    if (!code || map.has(code)) continue;
    map.set(code, { code, name: name || code });
  }
  return Array.from(map.values());
}

async function readStocks(): Promise<Map<string, StockRow>> {
  const rows = await readRange("STOCK!A2:F");
  const map = new Map<string, StockRow>();
  for (const row of rows) {
    const code = toText(row[0]);
    if (!code) continue;
    const minValue = row[5];
    map.set(code, {
      code,
      name: toText(row[1]) || code,
      stock: toNumber(row[4]),
      minStock:
        minValue === null || minValue === undefined || toText(minValue) === ""
          ? null
          : toNumber(minValue),
    });
  }
  return map;
}

const PCS: UnitOption = { unit: "pcs", factor: 1 };
const ROLL = (factor: number): UnitOption => ({ unit: "roll", factor });
const DOS: UnitOption = { unit: "dos", factor: 500 };
const PASANG: UnitOption = { unit: "pasang", factor: 1 };

function unitRules(code: string, name: string): { unit: string; units: UnitOption[] } {
  const upper = name.toUpperCase();

  if (["B040120001", "B040120003", "B040120005"].includes(code)) {
    return { unit: "pcs", units: [PCS, ROLL(600)] };
  }
  if (code === "B040090002") {
    return { unit: "pcs", units: [PCS, ROLL(5000)] };
  }
  if (code === "B040090008") {
    return { unit: "pcs", units: [PCS, ROLL(500)] };
  }
  if (code === "B040030051") {
    return { unit: "pcs", units: [PCS, ROLL(1332)] };
  }
  if (code === "B040110001") {
    return { unit: "roll", units: [ROLL(1)] };
  }
  if (code === "B010070017" || upper.includes("SARUNG TANGAN NITRIL")) {
    return { unit: "pcs", units: [PCS, PASANG, DOS] };
  }
  if (code === "B090230020") {
    return {
      unit: "liter",
      units: [
        { unit: "liter", factor: 1 },
        { unit: "drum", factor: 208 },
      ],
    };
  }
  if (
    ["B090030001", "B090030002", "B090030004", "B090320015", "B090320016"].includes(
      code,
    ) ||
    upper.includes("ALCOHOL") ||
    upper.includes("SABUN")
  ) {
    return { unit: "liter", units: [{ unit: "liter", factor: 1 }] };
  }
  if (
    ["B090340004", "B090340005", "B090340006", "B090460004", "B090460005", "B090100001"].includes(
      code,
    ) ||
    upper.includes("STPP") ||
    upper.includes("GARAM")
  ) {
    return { unit: "kg", units: [{ unit: "kg", factor: 1 }] };
  }
  if (code === "B090170001" || upper.includes("KAPORIT")) {
    return { unit: "pail", units: [{ unit: "pail", factor: 1 }] };
  }
  if (code === "B030570034" || upper.includes("TINTA")) {
    return { unit: "botol", units: [{ unit: "botol", factor: 1 }] };
  }
  if (code === "B090120001" || upper.includes("FREON")) {
    return { unit: "tabung", units: [{ unit: "tabung", factor: 1 }] };
  }
  if (upper.includes("STRAPPING")) {
    return { unit: "pcs", units: [PCS, ROLL(600)] };
  }
  if (upper.includes("BARCODE")) {
    return { unit: "pcs", units: [PCS, ROLL(5000)] };
  }
  if (upper.includes("SHRINK")) {
    return { unit: "pcs", units: [PCS, ROLL(1332)] };
  }
  return { unit: "pcs", units: [PCS] };
}

export async function readSheetItemList(): Promise<ItemWithStock[]> {
  if (itemCache && Date.now() - itemCache.at < CACHE_TTL) {
    return itemCache.items;
  }

  const [products, stocks] = await Promise.all([readProducts(), readStocks()]);
  const items = products.map((product) => {
    const stock = stocks.get(product.code);
    const rule = unitRules(product.code, product.name);
    return {
      code: product.code,
      name: product.name,
      unit: rule.unit,
      units: rule.units,
      stock: stock?.stock ?? 0,
      minStock: stock?.minStock ?? null,
    };
  });

  items.sort((a, b) => a.name.localeCompare(b.name));
  itemCache = { at: Date.now(), items };
  return items;
}

export async function readSheetStockItems(): Promise<ItemWithStock[]> {
  if (stockItemCache && Date.now() - stockItemCache.at < CACHE_TTL) {
    return stockItemCache.items;
  }

  const [products, stocks] = await Promise.all([readProducts(), readStocks()]);
  const productMap = new Map(products.map((product) => [product.code, product]));
  const codes = new Set<string>([
    ...products.map((product) => product.code),
    ...stocks.keys(),
  ]);

  const items: ItemWithStock[] = Array.from(codes).map((code) => {
    const product = productMap.get(code);
    const stock = stocks.get(code);
    const name = product?.name ?? stock?.name ?? code;
    const rule = unitRules(code, name);
    return {
      code,
      name,
      unit: rule.unit,
      units: rule.units,
      stock: stock?.stock ?? 0,
      minStock: stock?.minStock ?? null,
    };
  });

  items.sort((a, b) => a.name.localeCompare(b.name));
  stockItemCache = { at: Date.now(), items };
  return items;
}

function transactionValues(row: Transaction) {
  return [
    row.id,
    dateToSerial(row.tanggal),
    row.namaItem,
    row.code,
    row.jumlah,
    row.po ? Number(row.po) : "",
    row.supplier ?? "",
    row.status,
    row.tujuan,
    "",
    row.keterangan,
  ];
}

async function formatDateColumn(startRow: number, endRow: number) {
  const targetSheetId = await getTransactionSheetId();
  await sheets().spreadsheets.batchUpdate({
    spreadsheetId: sheetId(),
    requestBody: {
      requests: [
        {
          repeatCell: {
            range: {
              sheetId: targetSheetId,
              startRowIndex: startRow - 1,
              endRowIndex: endRow,
              startColumnIndex: 1,
              endColumnIndex: 2,
            },
            cell: {
              userEnteredFormat: {
                numberFormat: { type: "DATE", pattern: "dd-mmm-yyyy" },
              },
            },
            fields: "userEnteredFormat.numberFormat",
          },
        },
      ],
    },
  });
}

export async function appendSheetTransactions(rows: Transaction[]) {
  assertSheetWriteEnabled();
  const values = rows.map(transactionValues);

  const response = await sheets().spreadsheets.values.append({
    spreadsheetId: sheetId(),
    range: "TRANSAKSI!A:K",
    valueInputOption: "RAW",
    insertDataOption: "INSERT_ROWS",
    requestBody: { values },
  });

  const updatedRange = response.data.updates?.updatedRange ?? "";
  const rangeMatch = updatedRange.match(/![A-Z]+(\d+):[A-Z]+(\d+)/);
  if (rangeMatch) {
    await formatDateColumn(Number(rangeMatch[1]), Number(rangeMatch[2]));
  }

  invalidateSheetsCache();
}

export async function updateSheetTransaction(
  id: string,
  transaction: Transaction,
) {
  assertSheetWriteEnabled();
  const rows = await readRange("TRANSAKSI!A2:A");
  const index = rows.findIndex((row) => toText(row[0]) === id);
  if (index === -1) return false;
  const rowNumber = index + 2;

  await sheets().spreadsheets.values.update({
    spreadsheetId: sheetId(),
    range: `TRANSAKSI!A${rowNumber}:K${rowNumber}`,
    valueInputOption: "RAW",
    requestBody: { values: [transactionValues(transaction)] },
  });
  await formatDateColumn(rowNumber, rowNumber);

  invalidateSheetsCache();
  return true;
}

async function getTransactionSheetId() {
  if (transactionSheetId !== null) return transactionSheetId;
  const result = await sheets().spreadsheets.get({
    spreadsheetId: sheetId(),
    fields: "sheets.properties",
  });
  const found = result.data.sheets?.find(
    (sheet) => sheet.properties?.title === "TRANSAKSI",
  );
  const id = found?.properties?.sheetId;
  if (id === null || id === undefined) {
    throw new Error("Sheet TRANSAKSI tidak ditemukan.");
  }
  transactionSheetId = id;
  return id;
}

export async function deleteSheetTransaction(id: string) {
  assertSheetWriteEnabled();
  const rows = await readRange("TRANSAKSI!A2:A");
  const index = rows.findIndex((row) => toText(row[0]) === id);
  if (index === -1) return false;

  const targetSheetId = await getTransactionSheetId();
  await sheets().spreadsheets.batchUpdate({
    spreadsheetId: sheetId(),
    requestBody: {
      requests: [
        {
          deleteDimension: {
            range: {
              sheetId: targetSheetId,
              dimension: "ROWS",
              startIndex: index + 1,
              endIndex: index + 2,
            },
          },
        },
      ],
    },
  });

  invalidateSheetsCache();
  return true;
}
