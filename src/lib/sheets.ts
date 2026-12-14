import "server-only";

import { google } from "googleapis";
import type {
  ItemWithStock,
  SheetCommentThread,
  Transaction,
} from "@/lib/types";
import { assertWriteAllowed } from "@/lib/write-policy";
import { unitRules } from "@/lib/units";
import {
  decodeSheetTransaction,
  encodeSheetTransaction,
} from "@/lib/transaction-codec";

const CACHE_TTL = 60_000;
const COMMENT_CACHE_TTL = 5 * 60_000;
const RECENT_COMMENT_DAYS = 7;

let client: ReturnType<typeof google.sheets> | null = null;
let transactionCache: { at: number; rows: Transaction[] } | null = null;
let itemCache: { at: number; items: ItemWithStock[] } | null = null;
let stockItemCache: { at: number; items: ItemWithStock[] } | null = null;
let commentCache: {
  at: number;
  byTransaction: Record<string, SheetCommentThread[]>;
} | null = null;
let commentRequest: Promise<
  Record<string, SheetCommentThread[]>
> | null = null;
let transactionRequest: Promise<Transaction[]> | null = null;
let transactionSheetId: number | null = null;

export function isSheetsMode() {
  return process.env.DATA_SOURCE === "sheets";
}

function sheetId() {
  const id = process.env.GOOGLE_SHEET_ID;
  if (!id) throw new Error("GOOGLE_SHEET_ID belum diisi.");
  return id;
}

function serviceAccountCredentials() {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (!raw?.trim()) return null;

  const text = raw.trim().startsWith("{")
    ? raw
    : Buffer.from(raw, "base64").toString("utf8");

  return JSON.parse(text) as {
    client_email: string;
    private_key: string;
  };
}

function sheets() {
  if (client) return client;
  const credentials = serviceAccountCredentials();
  const keyFile = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (!credentials && !keyFile) {
    throw new Error(
      "GOOGLE_SERVICE_ACCOUNT_JSON atau GOOGLE_APPLICATION_CREDENTIALS belum diisi.",
    );
  }
  const auth = new google.auth.GoogleAuth({
    ...(credentials ? { credentials } : { keyFile }),
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
  client = google.sheets({ version: "v4", auth });
  return client;
}

export function invalidateSheetsCache() {
  transactionCache = null;
  itemCache = null;
  stockItemCache = null;
  commentCache = null;
  commentRequest = null;
  transactionRequest = null;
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

function toNumber(value: unknown) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function toText(value: unknown) {
  return String(value ?? "").trim();
}

export async function readSheetTransactionIds(): Promise<string[]> {
  const rows = await readRange("TRANSAKSI!A2:A");
  return rows.map((row) => toText(row[0])).filter(Boolean);
}

async function loadSheetTransactions(): Promise<Transaction[]> {
  const rows = await readRange("TRANSAKSI!A2:K");
  const transactions: Transaction[] = [];

  rows.forEach((row) => {
    const transaction = decodeSheetTransaction(row);
    if (transaction) transactions.push(transaction);
  });

  // The production sheet is not strictly append-only (rows may be sorted,
  // inserted, or moved). Always present the newest transaction date first;
  // stable sort keeps sheet order for ties.
  transactions.sort((a, b) => b.tanggal.localeCompare(a.tanggal));

  transactionCache = { at: Date.now(), rows: transactions };
  return transactions;
}

export async function readSheetTransactions(
  force = false,
): Promise<Transaction[]> {
  if (
    !force &&
    transactionCache &&
    Date.now() - transactionCache.at < CACHE_TTL
  ) {
    return transactionCache.rows;
  }
  if (transactionRequest) return transactionRequest;

  const request = loadSheetTransactions().finally(() => {
    if (transactionRequest === request) transactionRequest = null;
  });
  transactionRequest = request;
  return request;
}

interface CommentAnchor {
  anchorId: string;
  range?: {
    sheetId?: number | null;
    startRowIndex?: number | null;
    endRowIndex?: number | null;
    startColumnIndex?: number | null;
    endColumnIndex?: number | null;
  } | null;
}

interface CommentPost {
  postId?: string | null;
  content?: string | null;
  author?: { displayName?: string | null } | null;
  createTime?: string | null;
  commentAction?: string | null;
}

interface CommentThread {
  commentId: string;
  anchorId: string;
  status?: string | null;
  plainTextQuote?: string | null;
  headPost?: CommentPost | null;
  replies?: CommentPost[] | null;
}

interface CommentsResponse {
  sheets?: Array<{
    properties?: { sheetId?: number | null } | null;
    commentAnchors?: CommentAnchor[] | null;
  }> | null;
  comments?: CommentThread[] | null;
}

interface CommentColorResponse {
  sheets?: Array<{
    data?: Array<{
      rowData?: Array<{
        values?: Array<{
          userEnteredFormat?: {
            backgroundColor?: {
              red?: number | null;
              green?: number | null;
              blue?: number | null;
            } | null;
          } | null;
        }> | null;
      }> | null;
    }> | null;
  }> | null;
}

function columnLabel(index: number) {
  if (index < 0) return null;
  let label = "";
  let value = index + 1;
  while (value > 0) {
    const remainder = (value - 1) % 26;
    label = String.fromCharCode(65 + remainder) + label;
    value = Math.floor((value - 1) / 26);
  }
  return label;
}

async function loadSheetComments(): Promise<
  Record<string, SheetCommentThread[]>
> {
  const targetSheetId = await getTransactionSheetId();
  const [result, idRows] = await Promise.all([
    sheets().spreadsheets.get(
      {
        spreadsheetId: sheetId(),
        commentsViewMode: "COMMENTS_VIEW_MODE_INCLUDED",
        fields: "sheets(properties(sheetId,title),commentAnchors),comments",
      },
      { retryConfig: { retry: 0 } },
    ),
    readRange("TRANSAKSI!A2:A"),
  ]);

  const data = result.data as unknown as CommentsResponse;
  const ids = idRows.map((row) => toText(row[0]));
  const transactionSheet = data.sheets?.find(
    (sheet) => sheet.properties?.sheetId === targetSheetId,
  );

  const anchors = new Map<string, { row: number; column: number }>();
  for (const anchor of transactionSheet?.commentAnchors ?? []) {
    if (!anchor.range) continue;
    anchors.set(anchor.anchorId, {
      row: anchor.range.startRowIndex ?? -1,
      column: anchor.range.startColumnIndex ?? -1,
    });
  }

  const candidates: Array<{
    transactionId: string;
    thread: SheetCommentThread;
    range: string;
    recent: boolean;
  }> = [];
  const recentCutoff =
    Date.now() - RECENT_COMMENT_DAYS * 24 * 60 * 60 * 1000;

  for (const comment of data.comments ?? []) {
    if (comment.status !== "OPEN") continue;
    const anchor = anchors.get(comment.anchorId);
    if (!anchor || anchor.row < 1) continue;

    const transactionId = ids[anchor.row - 1];
    if (!transactionId) continue;

    const head = comment.headPost;
    if (!head?.content) continue;

    const column = columnLabel(anchor.column);
    if (!column) continue;

    candidates.push({
      transactionId,
      range: `TRANSAKSI!${column}${anchor.row + 1}`,
      recent: head.createTime
        ? new Date(head.createTime).getTime() >= recentCutoff
        : false,
      thread: {
        id: comment.commentId,
        content: head.content,
        author: head.author?.displayName ?? "—",
        createdTime: head.createTime ?? "",
        status: "OPEN",
        quote: comment.plainTextQuote ?? null,
        column,
        replies: (comment.replies ?? [])
          .filter(
            (reply) => reply.content || reply.commentAction === "RESOLVE",
          )
          .map((reply, index) => ({
            id: reply.postId ?? `${comment.commentId}-${index}`,
            author: reply.author?.displayName ?? "—",
            content: reply.content ?? "",
            createdTime: reply.createTime ?? "",
            action: reply.commentAction ?? undefined,
          })),
      },
    });
  }

  const byTransaction: Record<string, SheetCommentThread[]> = {};

  if (candidates.length > 0) {
    const ranges = Array.from(
      new Set(candidates.map((candidate) => candidate.range)),
    );
    const colorResult = await sheets().spreadsheets.get(
      {
        spreadsheetId: sheetId(),
        ranges,
        includeGridData: true,
        fields:
          "sheets.data.rowData.values.userEnteredFormat.backgroundColor",
      },
      { retryConfig: { retry: 0 } },
    );
    const colorData =
      (colorResult.data as unknown as CommentColorResponse).sheets?.[0]
        ?.data ?? [];
    const colorByRange = new Map<
      string,
      { red?: number | null; green?: number | null; blue?: number | null } | undefined
    >();
    ranges.forEach((range, index) => {
      colorByRange.set(
        range,
        colorData[index]?.rowData?.[0]?.values?.[0]?.userEnteredFormat
          ?.backgroundColor ?? undefined,
      );
    });

    candidates.forEach((candidate) => {
      const background = colorByRange.get(candidate.range);
      const yellow =
        background &&
        (background.red ?? 0) >= 0.9 &&
        (background.green ?? 0) >= 0.9 &&
        (background.blue ?? 0) <= 0.2;

      if (!yellow && !candidate.recent) return;
      (byTransaction[candidate.transactionId] ??= []).push(candidate.thread);
    });
  }

  for (const threads of Object.values(byTransaction)) {
    threads.sort((a, b) => a.createdTime.localeCompare(b.createdTime));
  }

  commentCache = { at: Date.now(), byTransaction };
  return byTransaction;
}

export async function readSheetComments(
  force = false,
): Promise<Record<string, SheetCommentThread[]>> {
  if (
    !force &&
    commentCache &&
    Date.now() - commentCache.at < COMMENT_CACHE_TTL
  ) {
    return commentCache.byTransaction;
  }
  if (commentRequest) return commentRequest;

  const request = loadSheetComments()
    .catch((error) => {
      console.error(
        "Gagal membaca komentar Sheets:",
        error instanceof Error ? error.message : error,
      );
      const stale = commentCache?.byTransaction ?? {};
      // Back off after a quota error instead of retrying on every request.
      commentCache = { at: Date.now(), byTransaction: stale };
      return stale;
    })
    .finally(() => {
      if (commentRequest === request) commentRequest = null;
    });

  commentRequest = request;
  return request;
}

export async function resolveSheetComment(commentId: string) {
  assertWriteAllowed();

  const result = await sheets().spreadsheets.get({
    spreadsheetId: sheetId(),
    commentsViewMode: "COMMENTS_VIEW_MODE_INCLUDED",
    fields: "sheets(commentAnchors),comments",
  });
  const data = result.data as unknown as CommentsResponse;
  const comment = data.comments?.find(
    (candidate) => candidate.commentId === commentId,
  );
  if (!comment) throw new Error("Komentar tidak ditemukan.");

  let range: CommentAnchor["range"] = null;
  for (const sheet of data.sheets ?? []) {
    for (const anchor of sheet.commentAnchors ?? []) {
      if (anchor.anchorId === comment.anchorId) {
        range = anchor.range ?? null;
      }
    }
  }

  await sheets().spreadsheets.batchUpdate({
    spreadsheetId: sheetId(),
    requestBody: {
      requests: [
        {
          addCommentReply: {
            commentId,
            post: { commentAction: "RESOLVE" },
          },
        },
      ],
    },
  });

  if (
    range?.sheetId !== undefined &&
    range.sheetId !== null &&
    range.startRowIndex !== undefined &&
    range.startRowIndex !== null &&
    range.startColumnIndex !== undefined &&
    range.startColumnIndex !== null
  ) {
    const startRow = range.startRowIndex;
    const endRow = range.endRowIndex ?? startRow + 1;
    const startColumn = range.startColumnIndex;
    const endColumn = range.endColumnIndex ?? startColumn + 1;
    const rows = Array.from({ length: endRow - startRow }, () => ({
      values: Array.from({ length: endColumn - startColumn }, () => ({
        userEnteredFormat: {
          backgroundColor: { red: 1, green: 1, blue: 1 },
        },
      })),
    }));

    await sheets().spreadsheets.batchUpdate({
      spreadsheetId: sheetId(),
      requestBody: {
        requests: [
          {
            updateCells: {
              start: {
                sheetId: range.sheetId,
                rowIndex: startRow,
                columnIndex: startColumn,
              },
              rows,
              fields: "userEnteredFormat.backgroundColor",
            },
          },
        ],
      },
    });
  }

  invalidateSheetsCache();
  return true;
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

async function formatDateColumn(startRow: number, endRow: number) {
  const targetSheetId = await getTransactionSheetId();
  const rows = Array.from({ length: endRow - startRow + 1 }, () => ({
    values: [
      {
        userEnteredFormat: {
          numberFormat: { type: "DATE", pattern: "d-mmm-yyyy" },
        },
      },
    ],
  }));

  // updateCells is used instead of repeatCell: repeatCell is ignored for some
  // cells inside filtered/table ranges in the production sheet.
  await sheets().spreadsheets.batchUpdate({
    spreadsheetId: sheetId(),
    requestBody: {
      requests: [
        {
          updateCells: {
            start: {
              sheetId: targetSheetId,
              rowIndex: startRow - 1,
              columnIndex: 1,
            },
            rows,
            fields: "userEnteredFormat.numberFormat",
          },
        },
      ],
    },
  });
}

async function ensureTransactionRows(targetRow: number) {
  const targetSheetId = await getTransactionSheetId();
  const meta = await sheets().spreadsheets.get({
    spreadsheetId: sheetId(),
    fields: "sheets.properties",
  });
  const sheet = meta.data.sheets?.find(
    (candidate) => candidate.properties?.sheetId === targetSheetId,
  );
  const currentRows = sheet?.properties?.gridProperties?.rowCount ?? 0;
  if (targetRow <= currentRows) return;

  const extra = targetRow - currentRows;
  await sheets().spreadsheets.batchUpdate({
    spreadsheetId: sheetId(),
    requestBody: {
      requests: [
        {
          insertDimension: {
            range: {
              sheetId: targetSheetId,
              dimension: "ROWS",
              startIndex: currentRows,
              endIndex: currentRows + extra,
            },
            inheritFromBefore: true,
          },
        },
      ],
    },
  });
}

export async function appendSheetTransactions(rows: Transaction[]) {
  assertWriteAllowed();
  if (rows.length === 0) return;

  const values = rows.map(encodeSheetTransaction);
  const existing = await readRange("TRANSAKSI!A2:A");
  let lastRow = 1;
  existing.forEach((row, index) => {
    if (toText(row[0])) lastRow = index + 2;
  });

  // Do not use values.append here: with filter views/tables Google may append
  // after the last row of a detected table, which can be in the middle of the
  // sheet. Write immediately after the last populated ID instead.
  const startRow = lastRow + 1;
  const endRow = startRow + values.length - 1;
  await ensureTransactionRows(endRow);
  await sheets().spreadsheets.values.update({
    spreadsheetId: sheetId(),
    range: `TRANSAKSI!A${startRow}:K${endRow}`,
    valueInputOption: "RAW",
    requestBody: { values },
  });
  await formatDateColumn(startRow, endRow);

  invalidateSheetsCache();
}

export async function updateSheetTransaction(
  id: string,
  transaction: Transaction,
) {
  assertWriteAllowed();
  const rows = await readRange("TRANSAKSI!A2:A");
  const index = rows.findIndex((row) => toText(row[0]) === id);
  if (index === -1) return false;
  const rowNumber = index + 2;

  await sheets().spreadsheets.values.update({
    spreadsheetId: sheetId(),
    range: `TRANSAKSI!A${rowNumber}:K${rowNumber}`,
    valueInputOption: "RAW",
    requestBody: { values: [encodeSheetTransaction(transaction)] },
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
  assertWriteAllowed();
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
